/**
 * Training modules — what the employee learns, and what RMG / the Report Manager see
 * (3 Dec 2026). Server: `/api/my-workspace/learning` (the employee, and a manager's
 * team) and `/api/training-library` (RMG / GM). services/training_learning.py.
 *
 *  - `MyLearning`             — the employee's courses, module by module: open the
 *                               material inside Orbit, take the test, the next opens.
 *  - `ModuleViewer`           — the files of one module (PDF, slides, video …) + test.
 *  - `TakeTestDialog`         — the multiple-choice test and its result.
 *  - `LearningProgressPanel`  — one employee's training for RMG / their manager.
 *  - `AssignTrainingDialog`   — give a course (or some modules) with a due date.
 *  - `FileViewer`             — one training file, by kind.
 */
import { useCallback, useEffect, useRef, useMemo, useState } from "react";
import {
  BookOpen, CheckCircle2, ChevronDown, ClipboardCheck, Clock, Download, FileText, GraduationCap, Image as ImageIcon,
  Lock, Music, PlayCircle, Presentation, RotateCcw, Send, Sheet, Trophy, Video, XCircle,
} from "lucide-react";
import { crmDelete, crmGet, crmPost } from "../../api";
import { DialogActions, DialogFailure, DialogHero, DialogSection } from "../dialogKit";
import { ConfirmModal, ErrorBox, Modal, inputCls } from "../ui";
import { FilePreviewPane } from "../FileUpload";
import { fmtDateShort } from "../../../lib/datetime";

type Toast = (m: string, k?: "ok" | "err") => void;

/* ------------------------------------------------------------------ types */

export type StepStatus = "locked" | "open" | "done";
export type TrainingFile = {
  key: string; name: string; size: number | null; mime: string | null; kind: string; source: string;
  url?: string; preview_url?: string; pdf_url?: string; modified?: string | null;
  /** The employee's progress on this file (learning payloads only). */
  status?: StepStatus; label?: string; has_test?: boolean; questions?: number; pass_mark?: number | null;
  attempts?: number; best_score?: number | null; last_score?: number | null; passed?: boolean | null;
  opened_at?: string | null; done_at?: string | null;
  /** open, but RMG has not approved its test yet (7 Dec 2026 — every file ends with a test) */
  test_waiting?: boolean;
};
export type ProgressRow = {
  id: number; module_id: number; position: number; title: string; description: string | null;
  minutes: number | null; status: StepStatus; due_date: string | null; overdue: boolean;
  opened_at: string | null; done_at: string | null; attempts: number; best_score: number | null;
  last_score: number | null; passed: boolean | null;
  /** Any test in the module (a file's or the final one). */
  has_test: boolean;
  /** The module's own final test, taken after every file; `questions` / `pass_mark` are its. */
  final_test?: boolean; final_ready?: boolean; questions: number; pass_mark: number | null;
  /** 2+ files → the module ends with a module test (6 Dec 2026); `final_waiting` = every file done, RMG has not approved it yet */
  final_required?: boolean; final_waiting?: boolean;
  file_count: number; files_total?: number; files_done?: number; current_file?: string | null; tests?: number;
  label: string; files?: TrainingFile[];
  history?: { id: number; score: number; correct: number; total: number; passed: boolean; submitted_at: string; file_key?: string | null }[];
};
export type Assignment = {
  id: number; course_id: number; title: string; status: "Active" | "Completed" | "Cancelled";
  due_date: string | null; overdue: boolean; note: string | null; require_pass: boolean;
  assigned_by_name: string | null; assigned_as: string; created_at: string | null; completed_at: string | null;
  modules: ProgressRow[]; done: number; total: number; percent: number; average_score: number | null;
  current: ProgressRow | null; files_done?: number; files_total?: number;
};
export type CatalogueCourse = {
  id: number; title: string; description: string | null; source: string;
  modules: { id: number; position: number; title: string; has_test: boolean; file_count: number }[];
};
type Question = { id: string; q: string; options: string[] };
type Started = { attempt_id: number; module: string; title?: string; file_key?: string | null; pass_mark: number; questions: Question[] };
type ResultRow = { id: string; q: string; options: string[]; picked: number | null; correct: number; ok: boolean; why: string | null };
type Result = {
  correct: number; total: number; score: number; passed: boolean; pass_mark: number; rows: ResultRow[];
  next_module: string | null; course_done: boolean;
  next_file?: string | null; module_test_next?: boolean; module_done?: boolean; module_test_waiting?: boolean;
};

/* ------------------------------------------------------------------ pure helpers */

/** How far through, in words. */
export function courseLine(a: Pick<Assignment, "done" | "total" | "status"> & { files_done?: number; files_total?: number }): string {
  if (a.status === "Completed") return `All ${a.total} modules done`;
  const files = a.files_total ? ` · ${a.files_done || 0} of ${a.files_total} files` : "";
  return `${a.done} of ${a.total} module${a.total === 1 ? "" : "s"} done${files}`;
}

/** What opens after a test, in words. */
export function nextWords(r: Pick<Result, "course_done" | "next_module"> & { next_file?: string | null; module_test_next?: boolean; module_test_waiting?: boolean }): string {
  if (r.course_done) return "You finished the whole course.";
  if (r.next_file) return `Next up: ${r.next_file} — it is open now.`;
  if (r.module_test_next) return "Every file is done — the module test is open now.";
  if (r.module_test_waiting) return "Every file is done — your module test is being prepared; you will be told when it opens.";
  if (r.next_module) return `Module done — ${r.next_module} is open now.`;
  return "";
}

/** The file the viewer should show first: the one to work on now, else the last one reached. */
export function startIndex(files: TrainingFile[]): number {
  const now = files.findIndex((f) => f.status === "open");
  if (now >= 0) return now;
  let last = 0;
  files.forEach((f, i) => { if (f.status && f.status !== "locked") last = i; });
  return last;
}

/** The answers that are still empty. */
export function unanswered(questions: Question[], answers: Record<string, number>): number {
  return questions.filter((q) => answers[q.id] == null).length;
}

const KIND_ICON: Record<string, typeof FileText> = {
  pdf: FileText, video: Video, audio: Music, image: ImageIcon, slides: Presentation, word: FileText,
  sheet: Sheet, text: FileText, other: FileText,
};

function sizeText(n: number | null): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const pill = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold";
const STATUS_LOOK: Record<ProgressRow["status"], string> = {
  locked: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  open: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
};

/* ------------------------------------------------------------------ one file */

export function FileViewer({ file }: { file: TrainingFile }) {
  if (!file.url) return <p className="p-4 text-sm text-muted">Open the module to see this file.</p>;
  if (file.kind === "video") {
    // Training videos come from OneDrive without caption files.
    // eslint-disable-next-line jsx-a11y/media-has-caption
    return <video key={file.url} src={file.url} controls controlsList="nodownload" preload="metadata"
                  className="max-h-[70vh] w-full rounded-card bg-black" onContextMenu={(e) => e.preventDefault()} />;
  }
  // eslint-disable-next-line jsx-a11y/media-has-caption
  if (file.kind === "audio") return <audio key={file.url} src={file.url} controls className="w-full" />;
  if (file.pdf_url) {
    // 9 Dec 2026: PowerPoint / Word / Excel from OneDrive are shown as the PDF OneDrive
    // makes of them — readable and zoomable on a phone as on a laptop.
    return <OfficeAsPdf file={file} />;
  }
  if (file.preview_url) {
    return <iframe key={file.preview_url} title={file.name} src={file.preview_url}
                   className="h-[72vh] w-full rounded-card border border-subtle bg-white" />;
  }
  if (["pdf", "image", "word", "text"].includes(file.kind)) {
    return <div className="h-[72vh] overflow-hidden rounded-card border border-subtle"><FilePreviewPane key={file.url} url={file.url} title={file.name} /></div>;
  }
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-subtle p-8 text-center">
      <FileText size={28} className="text-muted" />
      <p className="text-sm text-secondary">This file type opens in its own app.</p>
      <a className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white"
         href={`${file.url}&download=1`}><Download size={14} /> Download {file.name}</a>
    </div>
  );
}

/** PURE — "BLE_session 1.pptx" → "BLE_session 1.pdf". */
export function pdfTitle(name: string): string {
  const base = name.includes(".") ? name.slice(0, name.lastIndexOf(".")) : name;
  return `${base || "file"}.pdf`;
}

function OfficeAsPdf({ file }: { file: TrainingFile }) {
  const [viewer, setViewer] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <div className="h-[60vh] overflow-hidden rounded-card border border-subtle sm:h-[72vh]">
        {viewer && file.preview_url
          ? <iframe key={file.preview_url} title={file.name} src={file.preview_url} className="h-full w-full bg-white" />
          : <FilePreviewPane key={file.pdf_url} url={file.pdf_url!} title={pdfTitle(file.name)} />}
      </div>
      <p className="text-xs text-muted">
        {viewer ? "Showing the Office viewer." : "Shown as a PDF — the first open of a large file can take a few seconds."}
        {file.preview_url && (
          <button type="button" onClick={() => setViewer((v) => !v)}
            className="ml-2 font-semibold text-brand-700 underline-offset-2 hover:underline dark:text-brand-300">
            {viewer ? "Back to the PDF view" : "Try the Office viewer instead"}
          </button>
        )}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ the test */

export function TakeTestDialog({ progressId, fileKey, title, onClose, onDone, toast }: {
  progressId: number; /** a file's test; omit for the module's final test */ fileKey?: string | null;
  title: string; onClose: () => void; onDone: (r: Result) => void; toast?: Toast;
}) {
  const [started, setStarted] = useState<Started | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const start = useCallback(async () => {
    setErr(""); setResult(null); setAnswers({});
    const q = fileKey ? `?file_key=${encodeURIComponent(fileKey)}` : "";
    try { setStarted((await crmPost<Started>(`/api/my-workspace/learning/progress/${progressId}/test${q}`, {})).data); }
    catch (e) { setErr((e as Error).message); }
  }, [progressId, fileKey]);
  useEffect(() => { void start(); }, [start]);

  const left = started ? unanswered(started.questions, answers) : 0;
  const submit = async () => {
    if (!started) return;
    setBusy(true); setErr("");
    try {
      const r = await crmPost<Result>(`/api/my-workspace/learning/attempts/${started.attempt_id}`, { answers });
      setResult(r.data);
      toast?.(r.message || "Test submitted");
      onDone(r.data);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const hero = (
    <DialogHero tone={result ? (result.passed ? "emerald" : "amber") : "indigo"} icon={result ? Trophy : ClipboardCheck}
      eyebrow={fileKey ? "Test on this file" : "Module test"} title={title}
      subtitle={result ? `You scored ${result.score.toFixed(0)}% — ${result.correct} of ${result.total} right`
        : started ? `${started.questions.length} questions · pass mark ${started.pass_mark}%` : "Getting your questions…"}
      flow={{ steps: fileKey ? ["Watch / read the file", "Take the test", "Next file opens"]
                             : ["Every file done", "Module test", "Next module opens"], current: result ? 2 : 1 }} />
  );

  return (
    <Modal title={`Test — ${title}`} onClose={onClose} xl hero={hero} dirty={!result && Object.keys(answers).length > 0}
      footer={result ? (
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{nextWords(result)}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => void start()} className="inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2"><RotateCcw size={14} /> Take it again</button>
            <button type="button" onClick={onClose} className="rounded-control bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white">Close</button>
          </div>
        </div>
      ) : started ? (
        <DialogActions onCancel={onClose} busy={busy} tone="indigo" icon={Send} label="Submit my answers" busyLabel="Marking…"
          onConfirm={() => void submit()} disabled={!started.questions.length}
          hint={left ? `${left} question${left === 1 ? "" : "s"} not answered — they count as wrong` : "All answered"} />
      ) : undefined}>
      <div className="space-y-3">
        <DialogFailure message={err} />
        {!started && !err && <p className="text-sm text-muted">Loading…</p>}
        {started && !result && started.questions.map((q, i) => (
          <fieldset key={q.id} className="rounded-card border border-subtle bg-surface-1 p-4">
            <legend className="sr-only">Question {i + 1}</legend>
            <p className="mb-3 text-sm font-semibold text-primary"><span className="mr-2 text-muted">{i + 1}.</span>{q.q}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((o, oi) => {
                const on = answers[q.id] === oi;
                return (
                  <label key={oi} className={`flex cursor-pointer items-start gap-2 rounded-control px-3 py-2 text-sm ring-1 ring-inset ${on ? "bg-indigo-50 ring-indigo-400 dark:bg-indigo-950/40" : "ring-subtle hover:bg-surface-2"}`}>
                    <input type="radio" name={q.id} checked={on} onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))} className="mt-0.5" />
                    <span><b className="mr-1 text-muted">{String.fromCharCode(65 + oi)}.</b>{o}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ))}
        {result && (
          <>
            <div className={`rounded-card p-4 ${result.passed ? "bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100" : "bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100"}`}>
              <p className="text-lg font-bold">{result.passed ? "Passed" : "Not passed this time"} — {result.score.toFixed(0)}%</p>
              <p className="text-sm">{result.passed ? "Well done." : `The pass mark is ${result.pass_mark}%. Read the answers below and take it again any time.`}
                {nextWords(result) ? ` ${nextWords(result)}` : ""}</p>
            </div>
            {result.rows.map((r, i) => (
              <div key={r.id} className={`rounded-card border p-3 ${r.ok ? "border-emerald-200 dark:border-emerald-900" : "border-rose-200 dark:border-rose-900"}`}>
                <p className="flex items-start gap-2 text-sm font-semibold text-primary">
                  {r.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />}
                  <span>{i + 1}. {r.q}</span>
                </p>
                <p className="ml-6 mt-1 text-sm text-secondary">Right answer: <b>{r.options[r.correct]}</b>
                  {!r.ok && <> · You chose: {r.picked != null ? r.options[r.picked] : "nothing"}</>}</p>
                {r.why && <p className="ml-6 mt-1 text-xs text-muted">{r.why}</p>}
              </div>
            ))}
          </>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ one module */

/** One step in the module's list: a file (number · status) or the final test. */
function StepButton({ n, title, sub, status, active, icon: Icon, onClick }: {
  n: number | string; title: string; sub: string; status: StepStatus; active: boolean;
  icon: typeof FileText; onClick: () => void;
}) {
  const locked = status === "locked";
  return (
    <button type="button" onClick={onClick} disabled={locked} aria-pressed={active}
      title={locked ? "Locked — finish the step before this one first" : title}
      className={`flex w-full items-start gap-2.5 rounded-control px-2.5 py-2 text-left text-sm transition-colors ${
        active ? "bg-brand-600 text-white" : locked ? "cursor-not-allowed text-muted opacity-70" : "text-secondary hover:bg-surface-2"}`}>
      <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
        status === "done" ? "bg-emerald-500 text-white" : locked ? "bg-surface-2 text-muted" : active ? "bg-white text-brand-700" : "bg-sky-600 text-white"}`}>
        {status === "done" ? <CheckCircle2 size={14} /> : locked ? <Lock size={11} /> : n}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-start gap-1.5"><Icon size={13} className="mt-0.5 shrink-0 opacity-70" /><span className="block break-words font-semibold">{title}</span></span>
        <span className={`text-[11px] ${active ? "text-white/85" : "text-muted"}`}>{sub}</span>
      </span>
    </button>
  );
}

export function ModuleViewer({ row, course, onClose, onChanged, toast }: {
  row: ProgressRow; course: string; onClose: () => void; onChanged: () => void; toast?: Toast;
}) {
  const [mod, setMod] = useState<ProgressRow | null>(null);
  const [err, setErr] = useState("");
  /** a file key, or "final" for the module test */
  const [pick, setPick] = useState<string | null>(null);
  const [testing, setTesting] = useState<{ fileKey: string | null; title: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (keepPick: boolean) => {
    try {
      const r = (await crmPost<ProgressRow>(`/api/my-workspace/learning/progress/${row.id}/open`, {})).data;
      setMod(r);
      const fs = r.files || [];
      setPick((p) => {
        if (keepPick && p && (p === "final" || fs.some((f) => f.key === p && f.status !== "locked"))) return p;
        if (fs.length && fs.some((f) => f.status === "open")) return fs[startIndex(fs)].key;
        if ((r.final_test || r.final_waiting) && r.final_ready && r.status !== "done") return "final";
        return fs.length ? fs[startIndex(fs)].key : r.final_test ? "final" : null;
      });
    } catch (e) { setErr((e as Error).message); }
  }, [row.id]);
  useEffect(() => { void load(false); }, [load]);

  const files = mod?.files || [];
  const file = files.find((f) => f.key === pick) || null;
  const total = mod?.files_total ?? files.length;
  const doneCount = mod?.files_done ?? files.filter((f) => f.status === "done").length;
  const finalStatus: StepStatus = mod?.status === "done" ? "done" : mod?.final_ready && mod?.final_test ? "open" : "locked";
  const showFinal = !!(mod?.final_test || mod?.final_required);

  // Tell the server the file was opened (first time only — it never changes the order).
  useEffect(() => {
    if (file && file.status === "open" && (!file.opened_at || !file.has_test)) {
      void crmPost(`/api/my-workspace/learning/progress/${row.id}/files/${encodeURIComponent(file.key)}/open`, {}).catch(() => undefined);
    }
  }, [file, row.id]);

  /** The open file's test is being written (a video is transcribed first) → re-read every 10 s. */
  const waitingKey = file && file.status === "open" && !file.has_test ? file.key : null;
  const hadWaiting = useRef<string | null>(null);
  useEffect(() => {
    if (!waitingKey) {
      if (hadWaiting.current && file?.key === hadWaiting.current && file?.has_test) toast?.(`Your test on ${file.name} is ready`);
      hadWaiting.current = null;
      return;
    }
    hadWaiting.current = waitingKey;
    const t = window.setInterval(() => { if (document.visibilityState === "visible") void load(true); }, 10_000);
    return () => window.clearInterval(t);
  }, [waitingKey, load, file, toast]);
  const completeModule = async () => {
    setBusy(true); setErr("");
    try { const r = await crmPost(`/api/my-workspace/learning/progress/${row.id}/complete`, {}); toast?.(r.message || "Done"); onChanged(); onClose(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  /** The one thing to do now, under the open file. */
  const fileAction = (f: TrainingFile) => {
    if (f.status === "locked") return null;
    if (f.has_test) {
      return (
        <button type="button" onClick={() => setTesting({ fileKey: f.key, title: f.name })}
          className={`inline-flex items-center gap-1.5 rounded-control px-4 py-2 text-sm font-semibold ${f.status === "done" ? "text-secondary ring-1 ring-subtle hover:bg-surface-2" : "bg-indigo-600 text-white"}`}>
          <ClipboardCheck size={15} /> {f.status === "done" ? "Retake the test" : f.attempts ? "Take the test again" : `Take the test (${f.questions || 0} questions)`}
        </button>
      );
    }
    if (f.status === "done") return <span className={`${pill} ${STATUS_LOOK.done}`}><CheckCircle2 size={12} /> Done</span>;
    return (
      <span className="inline-flex items-center gap-1.5 rounded-control bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-amber-600 border-t-transparent" aria-hidden /> Writing your test…
      </span>
    );
  };

  const footerText = !mod ? "" : mod.status === "done"
    ? "Module finished — the next module is open."
    : total && doneCount < total
      ? `${doneCount} of ${total} file${total === 1 ? "" : "s"} done. Files open one by one — finish each and take its test to open the next.`
      : mod.final_test ? "Every file is done — take the module test to finish the module."
        : mod.final_waiting ? "Every file is done — the module test is being prepared. The next module opens after it." : "";

  return (
    <>
      <Modal title={`${course} — ${row.title}`} onClose={onClose} wide
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-secondary">{footerText}</p>
            {mod && !files.length && !mod.final_test && mod.status !== "done" && (
              <button type="button" disabled={busy} onClick={() => void completeModule()} className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><CheckCircle2 size={15} /> Mark complete</button>
            )}
          </div>
        }>
        {err && <ErrorBox error={err} />}
        {!mod && !err && <p className="text-sm text-muted">Opening…</p>}
        {mod && (
          <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
            <aside className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wide text-muted">Module {row.position} · {doneCount} of {total} file{total === 1 ? "" : "s"} done</p>
              {total > 0 && <div className="h-1.5 rounded-full bg-surface-2"><div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${Math.round(100 * doneCount / total)}%` }} /></div>}
              {mod.description && <p className="text-sm text-secondary">{mod.description}</p>}
              <ul className="space-y-1">
                {files.map((f, i) => (
                  <li key={f.key}>
                    <StepButton n={i + 1} title={f.name} status={f.status || "locked"} active={pick === f.key}
                      icon={KIND_ICON[f.kind] || FileText} onClick={() => setPick(f.key)}
                      sub={f.status === "locked" ? "Locked" : `${f.label || f.kind}${f.size ? ` · ${sizeText(f.size)}` : ""}`} />
                  </li>
                ))}
                {showFinal && (
                  <li>
                    <StepButton n="✓" title="Module test — all files" status={finalStatus} active={pick === "final"} icon={ClipboardCheck}
                      onClick={() => setPick("final")}
                      sub={mod.final_waiting ? "Being prepared — you will be told"
                        : finalStatus === "locked" ? "Opens when every file is done"
                          : `${mod.questions} questions${mod.last_score != null ? ` · last ${mod.last_score.toFixed(0)}%` : ""}`} />
                  </li>
                )}
              </ul>
              {!files.length && !mod.final_test && <p className="text-sm text-muted">No files in this module yet.</p>}
            </aside>
            <div className="min-w-0 space-y-3">
              {file && (
                <>
                  <FileViewer file={file} />
                  <div className={`flex flex-wrap items-center justify-between gap-2 rounded-card p-3 ring-1 ring-inset ${file.status === "done" ? "bg-emerald-50 ring-emerald-200 dark:bg-emerald-950/30 dark:ring-emerald-900" : !file.has_test ? "bg-amber-50 ring-amber-200 dark:bg-amber-950/30 dark:ring-amber-900" : "bg-indigo-50 ring-indigo-200 dark:bg-indigo-950/30 dark:ring-indigo-900"}`}>
                    <p className="text-sm text-primary">
                      {file.status === "done"
                        ? <>Done{file.last_score != null ? ` · your last score ${file.last_score.toFixed(0)}%` : ""}.</>
                        : file.has_test ? <>When you have finished <b>{file.name}</b>, take its test — the next file opens after you submit it.</>
                          : <>Your 10-question test on <b>{file.name}</b> is being written now{file.kind === "video" || file.kind === "audio" ? " from what the video says" : ""} — usually a minute or two. Keep watching; <b>Take the test</b> appears here by itself.</>}
                    </p>
                    {fileAction(file)}
                  </div>
                </>
              )}
              {pick === "final" && !mod.final_test && mod.final_required && (
                <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-amber-300 bg-amber-50/60 p-8 text-center dark:border-amber-800 dark:bg-amber-950/20">
                  <ClipboardCheck size={30} className="text-amber-600" />
                  <p className="text-base font-bold text-primary">Module test — {mod.title}</p>
                  <p className="max-w-md text-sm text-secondary">
                    {mod.final_waiting
                      ? "Well done — every file is finished. Your module test (questions from every file of this module) is being prepared by RMG. You will be told when it opens; the next module opens after you take it."
                      : "After the last file you take one test with questions from every file of this module. The next module opens after it."}
                  </p>
                </div>
              )}
              {pick === "final" && mod.final_test && (
                <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-subtle p-8 text-center">
                  <ClipboardCheck size={30} className="text-indigo-600" />
                  <p className="text-base font-bold text-primary">Module test — {mod.title}</p>
                  <p className="text-sm text-secondary">{mod.questions} questions · pass mark {mod.pass_mark}%{mod.last_score != null ? ` · last score ${mod.last_score.toFixed(0)}%` : ""}</p>
                  <button type="button" disabled={finalStatus === "locked"} onClick={() => setTesting({ fileKey: null, title: mod.title })}
                    className="inline-flex items-center gap-1.5 rounded-control bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                    <ClipboardCheck size={15} /> {mod.attempts ? "Take the module test again" : "Take the module test"}
                  </button>
                  {finalStatus === "locked" && <p className="text-xs text-muted">Finish every file first.</p>}
                </div>
              )}
              {!file && pick !== "final" && <p className="p-6 text-sm text-muted">Pick a file on the left.</p>}
            </div>
          </div>
        )}
      </Modal>
      {testing && <TakeTestDialog progressId={row.id} fileKey={testing.fileKey} title={testing.title} toast={toast}
        onClose={() => setTesting(null)} onDone={() => { onChanged(); void load(false); }} />}
    </>
  );
}

/* ------------------------------------------------------------------ the employee's courses */

function ModuleStep({ m, onOpen }: { m: ProgressRow; onOpen: () => void }) {
  const locked = m.status === "locked";
  return (
    <li className={`flex items-center gap-3 rounded-card border p-3 ${m.status === "open" ? "border-sky-300 bg-sky-50/60 dark:border-sky-800 dark:bg-sky-950/30" : "border-subtle bg-surface-1"}`}>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${m.status === "done" ? "bg-emerald-500 text-white" : locked ? "bg-surface-2 text-muted" : "bg-sky-600 text-white"}`}>
        {m.status === "done" ? <CheckCircle2 size={18} /> : locked ? <Lock size={15} /> : m.position}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`truncate text-sm font-semibold ${locked ? "text-muted" : "text-primary"}`}>{m.title}</p>
        <p className="flex flex-wrap gap-x-3 text-xs text-muted">
          <span>{m.files_total && m.status !== "locked" ? `${m.files_done || 0} of ${m.files_total} files done` : `${m.file_count} file${m.file_count === 1 ? "" : "s"}`}</span>
          {m.has_test && <span>{m.tests || 1} test{(m.tests || 1) === 1 ? "" : "s"}</span>}
          {locked && <span>Opens when the module before is finished</span>}
          {m.minutes ? <span>~{m.minutes} min</span> : null}
          {m.due_date && <span className={m.overdue ? "font-semibold text-rose-600" : ""}>Due {fmtDateShort(m.due_date)}</span>}
          {m.last_score != null && <span>Last score {m.last_score.toFixed(0)}%</span>}
        </p>
      </div>
      <span className={`${pill} ${STATUS_LOOK[m.status]}`}>{m.label}</span>
      <button type="button" disabled={locked} onClick={onOpen}
        className="inline-flex items-center gap-1 rounded-control bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted">
        <PlayCircle size={14} /> {m.status === "done" ? "Review" : m.opened_at ? "Continue" : "Start"}
      </button>
    </li>
  );
}

export function MyLearning({ toast }: { toast?: Toast }) {
  const [rows, setRows] = useState<Assignment[] | null>(null);
  const [err, setErr] = useState("");
  const [open, setOpen] = useState<{ row: ProgressRow; course: string } | null>(null);
  const [showDone, setShowDone] = useState(false);
  const load = useCallback(async () => {
    setErr("");
    try { setRows((await crmGet<Assignment[]>("/api/my-workspace/learning")).data); }
    catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (err) return <ErrorBox error={err} onRetry={load} />;
  if (!rows) return <p className="p-4 text-sm text-muted">Loading your training…</p>;
  const active = rows.filter((r) => r.status === "Active");
  const done = rows.filter((r) => r.status === "Completed");
  if (!rows.length) {
    return (
      <section className="rounded-card border border-dashed border-subtle bg-surface-1 p-6 text-center">
        <GraduationCap size={28} className="mx-auto text-muted" />
        <p className="mt-2 text-sm font-semibold text-primary">No courses given to you yet</p>
        <p className="text-sm text-muted">RMG or your Report Manager gives you courses here. Files open one by one — finish a file's test to open the next; a module opens when every file of the one before is done.</p>
      </section>
    );
  }
  return (
    <div className="space-y-4">
      {active.map((a) => (
        <section key={a.id} id={`learn-course-${a.id}`} className="scroll-mt-24 overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
          <header className="flex flex-wrap items-center gap-3 bg-gradient-to-r from-indigo-600 to-sky-600 px-4 py-3 text-white">
            <BookOpen size={20} />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-base font-bold">{a.title}</h3>
              <p className="text-xs text-white/85">{courseLine(a)}{a.assigned_by_name ? ` · given by ${a.assigned_by_name}` : ""}{a.due_date ? ` · due ${fmtDateShort(a.due_date)}` : ""}</p>
            </div>
            <div className="w-40">
              <div className="h-2 rounded-full bg-white/25"><div className="h-2 rounded-full bg-white" style={{ width: `${a.percent}%` }} /></div>
              <p className="mt-1 text-right text-xs font-semibold">{a.percent}%</p>
            </div>
          </header>
          <div className="space-y-2 p-4">
            {a.note && <p className="rounded-control bg-surface-2 px-3 py-2 text-sm text-secondary">{a.note}</p>}
            <ol className="space-y-2">{a.modules.map((m) => <ModuleStep key={m.id} m={m} onOpen={() => setOpen({ row: m, course: a.title })} />)}</ol>
          </div>
        </section>
      ))}
      {!active.length && <p className="rounded-card bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">You have finished every course given to you.</p>}
      {done.length > 0 && (
        <section className="rounded-card border border-subtle bg-surface-1 p-3">
          <button type="button" onClick={() => setShowDone((v) => !v)} className="flex w-full items-center gap-2 text-sm font-semibold text-primary">
            <Trophy size={15} className="text-amber-500" /> Finished courses ({done.length})
            <ChevronDown size={15} className={`ml-auto transition-transform ${showDone ? "rotate-180" : ""}`} />
          </button>
          {showDone && (
            <ul className="mt-2 space-y-1.5">
              {done.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <CheckCircle2 size={14} className="text-emerald-600" /><span className="font-semibold text-primary">{a.title}</span>
                  <span className="text-xs text-muted">{a.completed_at ? `finished ${fmtDateShort(a.completed_at)}` : ""}{a.average_score != null ? ` · average ${a.average_score}%` : ""}</span>
                  <span className="ml-auto flex gap-1">{a.modules.map((m) => <button key={m.id} type="button" onClick={() => setOpen({ row: m, course: a.title })} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-secondary hover:bg-surface-3">{m.position}</button>)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {open && <ModuleViewer row={open.row} course={open.course} toast={toast} onClose={() => setOpen(null)} onChanged={() => void load()} />}
    </div>
  );
}

/* ------------------------------------------------------------------ give training */

export function AssignTrainingDialog({ employeeName, catalogueUrl, postUrl, postBody, onClose, onDone, toast }: {
  employeeName: string; catalogueUrl: string; postUrl: string; postBody?: Record<string, unknown>;
  onClose: () => void; onDone: () => void; toast?: Toast;
}) {
  const [courses, setCourses] = useState<CatalogueCourse[] | null>(null);
  const [courseId, setCourseId] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [requirePass, setRequirePass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    crmGet<CatalogueCourse[]>(catalogueUrl).then((r) => setCourses(r.data)).catch((e) => setErr((e as Error).message));
  }, [catalogueUrl]);
  const course = useMemo(() => courses?.find((c) => c.id === courseId) || null, [courses, courseId]);
  const choose = (id: number) => {
    setCourseId(id);
    setPicked(new Set((courses?.find((c) => c.id === id)?.modules || []).map((m) => m.id)));
  };
  const toggle = (id: number) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const dueISO = (days: number) => { const d = new Date(today); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  const missing = !course ? "Pick a course" : !picked.size ? "Pick at least one module" : "";
  const save = async () => {
    if (!course) return;
    setBusy(true); setErr("");
    try {
      const all = picked.size === course.modules.length;
      const r = await crmPost(postUrl, { ...(postBody || {}), course_id: course.id, module_ids: all ? null : [...picked],
        due_date: due || null, note: note || null, require_pass: requirePass });
      toast?.(r.message || "Training given");
      onDone(); onClose();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Modal title="Give training" onClose={onClose} xl dirty={!!courseId}
      hero={<DialogHero tone="indigo" icon={GraduationCap} eyebrow="Give training" title={`Training for ${employeeName}`}
        subtitle="Pick a course and its modules. Module 1 opens at once; each next module opens when the one before is finished."
        flow={{ steps: ["Pick the course", "Module 1 opens", "Test after each", "Next opens"], current: 0 }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="indigo" icon={Send} label={`Give ${picked.size || ""} module${picked.size === 1 ? "" : "s"}`.replace("  ", " ")}
        disabled={!!missing} hint={missing || `${employeeName} is told and sees it in My Workspace ▸ Training`} onConfirm={() => void save()} />}>
      <div className="space-y-4">
        <DialogFailure message={err} />
        <DialogSection n={1} title="Course" done={!!course}>
          {!courses && !err && <p className="text-sm text-muted">Loading courses…</p>}
          {courses && !courses.length && (
            <div className="rounded-card bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200 dark:bg-amber-950/30 dark:text-amber-100 dark:ring-amber-800">
              <p className="font-semibold">No courses in Orbit yet.</p>
              <p className="mt-1">Courses come in when someone presses <b>Sync from OneDrive</b> on the Courses page (or makes one by hand there).</p>
              <a href="/admin/?view=crm&p=bench&tab=courses" target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold text-indigo-700 underline dark:text-indigo-300">Open Bench & Deployed ▸ Courses ↗</a>
            </div>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {courses?.map((c) => (
              <button key={c.id} type="button" onClick={() => choose(c.id)} aria-pressed={c.id === courseId}
                className={`rounded-card p-3 text-left ring-1 ring-inset ${c.id === courseId ? "bg-indigo-50 ring-indigo-400 dark:bg-indigo-950/40" : "ring-subtle hover:bg-surface-2"}`}>
                <p className="text-sm font-semibold text-primary">{c.title}</p>
                <p className="text-xs text-muted">{c.modules.length} modules · {c.modules.filter((m) => m.has_test).length} with a test</p>
              </button>
            ))}
          </div>
        </DialogSection>
        {course && (
          <DialogSection n={2} title="Modules" done={picked.size > 0}
            action={<button type="button" className="text-xs font-semibold text-brand-600" onClick={() => setPicked(picked.size === course.modules.length ? new Set() : new Set(course.modules.map((m) => m.id)))}>{picked.size === course.modules.length ? "None" : "All"}</button>}>
            <ul className="space-y-1.5">
              {course.modules.map((m) => (
                <li key={m.id}>
                  <label className="flex items-center gap-2 rounded-control px-2 py-1.5 text-sm hover:bg-surface-2">
                    <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggle(m.id)} />
                    <span className="w-6 text-xs font-bold text-muted">{m.position}</span>
                    <span className="flex-1 text-primary">{m.title}</span>
                    <span className={`${pill} ${m.has_test ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200" : "bg-surface-2 text-muted"}`}>{m.has_test ? "Test ready" : "No test yet"}</span>
                  </label>
                </li>
              ))}
            </ul>
          </DialogSection>
        )}
        <DialogSection n={course ? 3 : 2} title="Due date and note" optional>
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className={`${inputCls} !w-44`} value={due} onChange={(e) => setDue(e.target.value)} min={dueISO(0)} />
            {[["2 weeks", 14], ["1 month", 30], ["2 months", 60]].map(([l, d]) => (
              <button key={l as string} type="button" onClick={() => setDue(dueISO(d as number))} className="rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-subtle hover:bg-surface-2">{l as string}</button>
            ))}
          </div>
          <textarea className={`${inputCls} mt-2 !min-h-[70px]`} placeholder="Why this training, what to focus on (optional)" value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} />
          <label className="mt-2 flex items-center gap-2 text-sm text-secondary">
            <input type="checkbox" checked={requirePass} onChange={(e) => setRequirePass(e.target.checked)} />
            Only a pass opens the next module <span className="text-xs text-muted">(off: pass or fail opens it)</span>
          </label>
        </DialogSection>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ RMG / manager view */

export function LearningProgressPanel({ listUrl, catalogueUrl, assignUrl, assignBody, cancelUrl, employeeName, canAssign, toast }: {
  listUrl: string; catalogueUrl: string; assignUrl: string; assignBody?: Record<string, unknown>;
  /** (assignment id) → DELETE url; omit when this viewer may not cancel. */
  cancelUrl?: (id: number) => string; employeeName: string; canAssign: boolean; toast?: Toast;
}) {
  const [rows, setRows] = useState<Assignment[] | null>(null);
  const [err, setErr] = useState("");
  const [giving, setGiving] = useState(false);
  const [cancelling, setCancelling] = useState<Assignment | null>(null);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const load = useCallback(async () => {
    setErr("");
    try { setRows((await crmGet<Assignment[]>(listUrl)).data); } catch (e) { setErr((e as Error).message); }
  }, [listUrl]);
  useEffect(() => { void load(); }, [load]);

  return (
    <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-control bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-200"><GraduationCap size={15} /></span>
        <h3 className="text-sm font-bold text-primary">Training courses</h3>
        {canAssign && <button type="button" onClick={() => setGiving(true)} className="ml-auto inline-flex items-center gap-1.5 rounded-control bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"><GraduationCap size={14} /> Give training</button>}
      </header>
      {err && <ErrorBox error={err} onRetry={load} />}
      {!rows && !err && <p className="text-sm text-muted">Loading…</p>}
      {rows && !rows.length && <p className="text-sm text-muted">No course given yet.{canAssign ? " Use Give training to start one." : ""}</p>}
      <ul className="space-y-2">
        {rows?.map((a) => (
          <li key={a.id} className="rounded-card border border-subtle">
            <button type="button" onClick={() => setOpenRow(openRow === a.id ? null : a.id)} className="flex w-full flex-wrap items-center gap-3 p-3 text-left">
              <BookOpen size={16} className="text-indigo-600" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-primary">{a.title}</span>
                <span className="text-xs text-muted">{courseLine(a)} · given by {a.assigned_by_name || "—"}{a.due_date ? ` · due ${fmtDateShort(a.due_date)}` : ""}{a.average_score != null ? ` · average ${a.average_score}%` : ""}</span>
              </span>
              {a.overdue && <span className={`${pill} bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200`}><Clock size={11} /> Overdue</span>}
              <span className={`${pill} ${a.status === "Completed" ? STATUS_LOOK.done : STATUS_LOOK.open}`}>{a.status === "Completed" ? "Completed" : `${a.percent}%`}</span>
              <ChevronDown size={15} className={`text-muted transition-transform ${openRow === a.id ? "rotate-180" : ""}`} />
            </button>
            {openRow === a.id && (
              <div className="border-t border-subtle p-3">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted"><th className="py-1">#</th><th>Module</th><th>Status</th><th>Tests</th><th>Best</th><th>Done</th></tr></thead>
                  <tbody>
                    {a.modules.map((m) => {
                      const scores = (m.files || []).map((f) => f.best_score).filter((s): s is number => s != null);
                      const best = m.best_score != null ? [...scores, m.best_score] : scores;
                      return (
                        <tr key={m.id} className="border-t border-subtle align-top">
                          <td className="py-1.5 text-muted">{m.position}</td>
                          <td className="text-primary">{m.title}{m.overdue && <span className="ml-1 text-xs font-semibold text-rose-600">overdue</span>}
                            {(m.files || []).length > 0 && (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {(m.files || []).map((f, i) => (
                                  <span key={f.key} title={`${f.name} — ${f.label || f.status}`}
                                    className={`${pill} ${STATUS_LOOK[f.status || "locked"]}`}>
                                    {f.status === "done" ? <CheckCircle2 size={10} /> : f.status === "locked" ? <Lock size={10} /> : null}
                                    {i + 1}{f.last_score != null ? ` · ${f.last_score.toFixed(0)}%` : ""}
                                  </span>
                                ))}
                              </span>
                            )}
                          </td>
                          <td><span className={`${pill} ${STATUS_LOOK[m.status]}`}>{m.label}</span></td>
                          <td className="text-xs text-secondary">{m.history?.length ? `${m.history.length} taken` : m.has_test ? "—" : "no test"}</td>
                          <td className="text-xs font-semibold">{best.length ? `${Math.max(...best).toFixed(0)}%` : "—"}</td>
                          <td className="text-xs text-muted">{m.done_at ? fmtDateShort(m.done_at) : ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {a.note && <p className="mt-2 text-xs text-muted">Note: {a.note}</p>}
                {cancelUrl && a.status === "Active" && (
                  <button type="button" onClick={() => setCancelling(a)} className="mt-2 text-xs font-semibold text-rose-600">Cancel this training</button>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {giving && <AssignTrainingDialog employeeName={employeeName} catalogueUrl={catalogueUrl} postUrl={assignUrl} postBody={assignBody}
        toast={toast} onClose={() => setGiving(false)} onDone={() => void load()} />}
      {cancelling && cancelUrl && (
        <ConfirmModal title="Cancel this training?" message={`${cancelling.title} leaves ${employeeName}'s Training tab. Their scores are kept.`}
          confirmLabel="Cancel training" danger onClose={() => setCancelling(null)}
          onConfirm={async () => {
            try { await crmDelete(cancelUrl(cancelling.id)); toast?.("Training cancelled"); setCancelling(null); void load(); }
            catch (e) { toast?.((e as Error).message, "err"); }
          }} />
      )}
    </section>
  );
}
