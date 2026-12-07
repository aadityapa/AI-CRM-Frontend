/**
 * Bench & Deployed ▸ Courses — the training library RMG / GM keep (3 Dec 2026).
 * Server: `/api/training-library/*` (services/training_library.py, training_assessments.py).
 *
 *  - OneDrive card: is the app connected (server env), which folder, Sync now.
 *  - Courses: one per OneDrive course folder (or a hand-made one with uploaded files),
 *    modules in their numbered order, each with its test state.
 *  - Module dialog: the files in the order employees go through them, each with its
 *    own key points and test ("Draft with AI", edit, Approve — only approved tests reach
 *    employees), plus an optional module test after the last file (4 Dec 2026).
 */
import { useCallback, useEffect, useState } from "react";
import {
  BookOpen, CheckCircle2, ChevronDown, Cloud, CloudOff, FileText, FolderSync, Plus, RefreshCw, Sparkles,
  Trash2, Upload, Wand2,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut, crmUpload } from "../api";
import { DialogFailure, DialogHero, DialogSection } from "../components/dialogKit";
import { ConfirmModal, ErrorBox, Modal, inputCls } from "../components/ui";
import { FileViewer, type TrainingFile } from "../components/training/LearningParts";
import { fmtDateTime12 } from "../../lib/datetime";

type Toast = (m: string, k?: "ok" | "err") => void;

type Status = {
  configured: boolean; missing_env: string[]; ready: boolean; last_synced_at: string | null;
  settings: { owner: string; folder: string; link: string };
};
type Brief = { id: number; status: "draft" | "approved"; questions: number; pass_mark: number; drafted_by: string; approved_by_name: string | null; has_key_points?: boolean };
type LibFile = TrainingFile & { test?: Brief | null };
type ModuleRow = {
  id: number; course_id: number; position: number; title: string; folder_name: string | null; description: string | null;
  key_points: string | null; minutes: number | null; active: boolean; files: LibFile[]; file_count: number;
  /** the module's final test (after every file) */
  assessment: Brief | null;
  file_tests_approved?: number; tests_total?: number; tests_approved?: number; tests_to_approve?: number;
  /** 2+ files → the module ends with a test over every file (6 Dec 2026) */
  module_test_required?: boolean; module_test_missing?: boolean;
};
type Course = {
  id: number; title: string; description: string | null; source: "onedrive" | "upload"; folder_path: string | null;
  active: boolean; last_synced_at: string | null; modules: ModuleRow[]; module_count: number; tests_approved: number;
  tests_to_approve?: number; file_count?: number; learners: number; module_tests_missing?: number;
};
/** `src` = the file a module-test question comes from */
type Q = { id?: string; q: string; options: string[]; correct: number; why?: string | null; src?: string | null; src_key?: string | null };
type Test = {
  id: number; status: "draft" | "approved"; questions: Q[]; pass_mark: number; drafted_by: string; model: string | null;
  approved_by_name: string | null; approved_at: string | null; file_key?: string | null; key_points?: string | null;
};
type ModuleFull = ModuleRow & {
  test: Test | null; file_tests?: Record<string, Test>; course: { id: number; title: string; source: string };
  module_test_per_file?: number; module_test_sources?: { name: string; key: string | null; count: number }[];
};

const btn = "inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-sm font-semibold";
const pill = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold";

/* ------------------------------------------------------------------ pure */

/** One line about a module's test. */
export function testWords(a: Brief | null): { text: string; tone: string } {
  if (!a) return { text: "No test yet", tone: "bg-surface-2 text-muted" };
  if (a.status === "approved") return { text: `Test ready · ${a.questions} Qs`, tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" };
  return { text: `Draft · ${a.questions} Qs — approve`, tone: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" };
}

/** A module's tests in one line: files with an approved test, and the final test. */
export function moduleTestWords(m: Pick<ModuleRow, "file_count" | "file_tests_approved" | "assessment" | "tests_to_approve" | "module_test_required">): { text: string; tone: string } {
  const ok = m.file_tests_approved || 0;
  const amber = "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";
  const green = "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200";
  if (!m.file_count) return testWords(m.assessment);
  const fin = m.assessment?.status === "approved" ? " + module test" : "";
  if (ok >= m.file_count && m.module_test_required && m.assessment?.status !== "approved") {
    return { text: m.assessment?.questions ? `File tests ready · module test to approve` : `File tests ready · module test to write`, tone: amber };
  }
  if (ok >= m.file_count) return { text: `Tests ready · ${ok}/${m.file_count} files${fin}`, tone: green };
  if (m.tests_to_approve) return { text: `${ok}/${m.file_count} file tests · ${m.tests_to_approve} to approve`, tone: amber };
  return { text: ok ? `${ok}/${m.file_count} file tests ready` : "No file tests yet", tone: ok ? amber : "bg-surface-2 text-muted" };
}

/** Module-test questions grouped by the file they come from, in order. */
export function groupBySource(qs: Q[]): { name: string; count: number }[] {
  const out: { name: string; count: number }[] = [];
  for (const q of qs) {
    const name = q.src || "";
    if (!name) continue;
    const last = out[out.length - 1];
    if (last && last.name === name) last.count += 1;
    else if (!out.some((g) => g.name === name)) out.push({ name, count: 1 });
    else out.find((g) => g.name === name)!.count += 1;
  }
  return out;
}

/** What is wrong with a question RMG is editing (the server's rule). */
export function questionProblem(q: Q, i: number): string | null {
  const opts = q.options.map((o) => o.trim()).filter(Boolean);
  if (q.q.trim().length < 5) return `Question ${i + 1} needs its text.`;
  if (opts.length < 2) return `Question ${i + 1} needs at least 2 options.`;
  if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return `Question ${i + 1} has the same option twice.`;
  if (q.correct < 0 || q.correct >= opts.length || !q.options[q.correct]?.trim()) return `Question ${i + 1}: pick the right answer.`;
  return null;
}

/* ------------------------------------------------------------------ OneDrive card */

function OneDriveCard({ status, onChanged, toast }: { status: Status; onChanged: () => void; toast: Toast }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState(status.settings);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => setF(status.settings), [status.settings]);
  const save = async () => {
    setBusy(true); setErr("");
    try { const r = await crmPut("/api/training-library/settings", f); toast(r.message || "Saved"); setEdit(false); onChanged(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const sync = async () => {
    setBusy(true); setErr("");
    try { const r = await crmPost("/api/training-library/sync", {}); toast(r.message || "Synced"); onChanged(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const where = status.settings.link ? "Share link" : status.settings.owner ? `${status.settings.owner} ▸ ${status.settings.folder || "(root)"}` : "Not set";
  return (
    <section className={`rounded-card border p-4 shadow-raised ${status.ready ? "border-sky-200 bg-sky-50/50 dark:border-sky-900 dark:bg-sky-950/20" : "border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/20"}`}>
      <div className="flex flex-wrap items-start gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-card ${status.configured ? "bg-sky-600 text-white" : "bg-amber-500 text-white"}`}>
          {status.configured ? <Cloud size={20} /> : <CloudOff size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-primary">OneDrive training folder</h3>
          {!status.configured ? (
            <p className="text-sm text-secondary">Not connected yet. The server needs {status.missing_env.join(", ")} in its env file (from the Azure app registration). Until then you can still make courses here and upload their files.</p>
          ) : (
            <p className="text-sm text-secondary">Folder: <b>{where}</b>{status.last_synced_at ? ` · last read ${fmtDateTime12(status.last_synced_at)}` : " · never read yet"}</p>
          )}
          <p className="mt-1 text-xs text-muted">One folder per course, one numbered sub-folder per module ("01 - Basics", "02 - Pointers"). Employees open the files inside Orbit — they need no OneDrive access.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setEdit((v) => !v)} className={`${btn} ring-1 ring-subtle text-secondary hover:bg-surface-2`}>Folder settings</button>
          <button type="button" disabled={!status.ready || busy} onClick={() => void sync()} className={`${btn} bg-sky-600 text-white disabled:opacity-50`}
            title={status.ready ? "Read the folder now" : "Connect the app and set the folder first"}>
            <FolderSync size={15} className={busy ? "animate-spin" : ""} /> {busy ? "Reading…" : "Sync from OneDrive"}
          </button>
        </div>
      </div>
      {err && <div className="mt-3"><DialogFailure message={err} /></div>}
      {edit && (
        <div className="mt-3 grid gap-2 rounded-card bg-surface-1 p-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-secondary">OneDrive owner's email
            <input className={`${inputCls} mt-1`} value={f.owner} placeholder="pavan.sanap@karnex.in" onChange={(e) => setF({ ...f, owner: e.target.value })} /></label>
          <label className="text-xs font-semibold text-secondary">Folder path in their OneDrive
            <input className={`${inputCls} mt-1`} value={f.folder} placeholder="Karnex Orbit – Training" onChange={(e) => setF({ ...f, folder: e.target.value })} /></label>
          <label className="text-xs font-semibold text-secondary">…or a share link to the folder
            <input className={`${inputCls} mt-1`} value={f.link} placeholder="https://…sharepoint.com/…" onChange={(e) => setF({ ...f, link: e.target.value })} /></label>
          <div className="flex justify-end gap-2 sm:col-span-3">
            <button type="button" onClick={() => setEdit(false)} className={`${btn} text-secondary`}>Cancel</button>
            <button type="button" disabled={busy} onClick={() => void save()} className={`${btn} bg-brand-600 text-white`}>Save</button>
          </div>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ the test editor */

function TestEditor({ moduleId, test, fileKey, keyPoints, moduleTest, onSaved, toast }: {
  moduleId: number; test: Test | null;
  /** the module test over several files: the AI writes `perFile` new questions per file */
  moduleTest?: { perFile: number; files: number } | null;
  /** a file's test; omit for the module's final test */ fileKey?: string | null;
  /** the file's key points, sent with "Draft with AI" (a video has no text to read) */ keyPoints?: string;
  onSaved: (m: ModuleFull) => void; toast: Toast;
}) {
  const [qs, setQs] = useState<Q[]>(test?.questions || []);
  const [pass, setPass] = useState(test?.pass_mark ?? 60);
  const [count, setCount] = useState(fileKey ? 5 : 10);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => { setQs(test?.questions || []); setPass(test?.pass_mark ?? 60); setDirty(false); setErr(""); }, [test]);
  const qp = fileKey ? `?file_key=${encodeURIComponent(fileKey)}` : "";
  const base = `/api/training-library/modules/${moduleId}/test`;

  const call = async (what: string, fn: () => Promise<{ data: ModuleFull; message?: string }>) => {
    setBusy(what); setErr("");
    try { const r = await fn(); onSaved(r.data); toast(r.message || "Saved"); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const change = (i: number, patch: Partial<Q>) => { setQs((list) => list.map((q, j) => (j === i ? { ...q, ...patch } : q))); setDirty(true); };
  const problem = qs.map(questionProblem).find(Boolean) || null;
  const t = test && test.questions?.length ? test : test?.status === "approved" ? test : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {t ? <span className={`${pill} ${t.status === "approved" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
          {t.status === "approved" ? `Approved by ${t.approved_by_name || "RMG"}` : `Draft${t.drafted_by === "ai" ? " · written by AI" : ""} — not given to employees yet`}</span>
          : <span className="text-sm text-muted">No test yet.</span>}
        {moduleTest
          ? <span className="ml-auto text-xs text-secondary">{moduleTest.perFile} new questions × {moduleTest.files} files = {moduleTest.perFile * moduleTest.files}</span>
          : <span className="ml-auto flex items-center gap-1 text-xs text-secondary">Questions
            <input type="number" min={3} max={30} value={count} onChange={(e) => setCount(Number(e.target.value) || 10)} className={`${inputCls} !w-16 !min-h-[32px] !py-1`} /></span>}
        <button type="button" disabled={!!busy || t?.status === "approved"} onClick={() => void call("draft", () => crmPost(`${base}/draft${qp}`, fileKey ? { count, key_points: keyPoints ?? null } : { count }))}
          className={`${btn} bg-purple-600 text-white disabled:opacity-50`} title={t?.status === "approved" ? "Send it back to draft first" : fileKey ? "The AI reads this file (and your key points for it)" : moduleTest ? "The AI reads every file and writes new questions — never the ones in the file tests" : "The AI reads the module's files and key points"}>
          <Wand2 size={15} /> {busy === "draft" ? (moduleTest ? `The AI is writing ${moduleTest.perFile * moduleTest.files} questions…` : "The AI is writing…") : t ? "Draft again with AI" : moduleTest ? `Draft module test with AI` : "Draft with AI"}
        </button>
      </div>
      <DialogFailure message={err} />
      {moduleTest && qs.length > 0 && groupBySource(qs).length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {groupBySource(qs).map((g) => (
            <span key={g.name} className={`${pill} bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200`}>{g.name} · {g.count}</span>
          ))}
        </div>
      )}
      {qs.map((q, i) => (
        <div key={q.id || i} className="rounded-card border border-subtle p-3">
          {q.src && (i === 0 || qs[i - 1].src !== q.src) && (
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">From {q.src}</p>
          )}
          <div className="flex items-start gap-2">
            <span className="mt-2 text-xs font-bold text-muted">{i + 1}.</span>
            <textarea className={`${inputCls} !min-h-[44px]`} value={q.q} onChange={(e) => change(i, { q: e.target.value })} />
            <button type="button" aria-label="Remove question" onClick={() => { setQs((l) => l.filter((_, j) => j !== i)); setDirty(true); }} className="mt-2 text-rose-600"><Trash2 size={15} /></button>
          </div>
          <div className="ml-5 mt-2 grid gap-1.5 sm:grid-cols-2">
            {q.options.map((o, oi) => (
              <label key={oi} className={`flex items-center gap-2 rounded-control px-2 py-1 ring-1 ring-inset ${q.correct === oi ? "bg-emerald-50 ring-emerald-400 dark:bg-emerald-950/40" : "ring-subtle"}`}>
                <input type="radio" name={`c${i}`} checked={q.correct === oi} onChange={() => change(i, { correct: oi })} title="The right answer" />
                <input className="min-w-0 flex-1 bg-transparent text-sm text-primary outline-none" value={o}
                  onChange={(e) => change(i, { options: q.options.map((x, k) => (k === oi ? e.target.value : x)) })} />
              </label>
            ))}
          </div>
          <input className={`${inputCls} ml-5 mt-2 !w-[calc(100%-1.25rem)] !min-h-[32px] !py-1 text-xs`} placeholder="Why this is the right answer (shown after the test)"
            value={q.why || ""} onChange={(e) => change(i, { why: e.target.value })} />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { setQs((l) => [...l, { q: "", options: ["", "", "", ""], correct: 0 }]); setDirty(true); }} className={`${btn} ring-1 ring-subtle text-secondary`}><Plus size={14} /> Add a question</button>
        <span className="ml-auto flex items-center gap-1 text-xs text-secondary">Pass mark
          <input type="number" min={0} max={100} value={pass} onChange={(e) => { setPass(Number(e.target.value)); setDirty(true); }} className={`${inputCls} !w-16 !min-h-[32px] !py-1`} />%</span>
        <button type="button" disabled={!dirty || !!problem || !!busy} onClick={() => void call("save", () => crmPut(`${base}${qp}`, fileKey ? { questions: qs, pass_mark: pass, key_points: keyPoints ?? null } : { questions: qs, pass_mark: pass }))}
          className={`${btn} bg-brand-600 text-white disabled:opacity-50`}>{busy === "save" ? "Saving…" : "Save changes"}</button>
        {t?.status === "draft" && !dirty && (
          <button type="button" disabled={!!busy} onClick={() => void call("approve", () => crmPost(`${base}/approve${qp}`, {}))} className={`${btn} bg-emerald-600 text-white`}>
            <CheckCircle2 size={15} /> Approve test</button>
        )}
        {t?.status === "approved" && (
          <button type="button" disabled={!!busy} onClick={() => void call("unapprove", () => crmPost(`${base}/unapprove${qp}`, {}))} className={`${btn} ring-1 ring-subtle text-secondary`}>Back to draft</button>
        )}
      </div>
      {problem && dirty && <p className="text-xs font-semibold text-rose-600">{problem}</p>}
      {t?.status === "approved" && <p className="text-xs text-muted">Changing a question sends the test back to draft — approve it again after.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ module dialog */

function ModuleDialog({ moduleId, onClose, onChanged, toast }: { moduleId: number; onClose: () => void; onChanged: () => void; toast: Toast }) {
  const [mod, setMod] = useState<ModuleFull | null>(null);
  const [err, setErr] = useState("");
  const [kp, setKp] = useState("");
  const [desc, setDesc] = useState("");
  const [pick, setPick] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await crmGet<ModuleFull>(`/api/training-library/modules/${moduleId}`); setMod(r.data); setKp(r.data.key_points || ""); setDesc(r.data.description || ""); }
    catch (e) { setErr((e as Error).message); }
  }, [moduleId]);
  useEffect(() => { void load(); }, [load]);
  const saved = (m: ModuleFull) => { setMod(m); onChanged(); };
  const saveText = async () => {
    setBusy(true);
    try { const r = await crmPut<ModuleFull>(`/api/training-library/modules/${moduleId}`, { key_points: kp, description: desc }); saved(r.data); toast(r.message || "Saved"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try { for (const f of Array.from(files)) { const r = await crmUpload<ModuleFull>(`/api/training-library/modules/${moduleId}/files`, f); saved(r.data); } toast("Files added"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const file = mod?.files.find((f) => f.key === pick) || null;
  const fileTest = (file && mod?.file_tests?.[file.key]) || null;
  const filesReady = mod ? mod.files.filter((f) => f.test?.status === "approved").length : 0;
  const required = !!mod?.module_test_required;
  const perFile = mod?.module_test_per_file || 5;
  const finalOk = mod?.test?.status === "approved";

  return (
    <Modal title={mod ? `${mod.course.title} — ${mod.title}` : "Module"} onClose={onClose} xl
      hero={mod ? <DialogHero tone="indigo" icon={BookOpen} eyebrow={`${mod.course.title} · module ${mod.position}`} title={mod.title}
        subtitle={`${mod.file_count} file(s)${mod.course.source === "onedrive" ? " from OneDrive" : ""} · ${filesReady} of ${mod.file_count} file tests approved`}
        flow={required
          ? { steps: ["File tests approved", "Module test drafted", "Module test approved", "Employees go file by file, then the module test"],
            current: finalOk ? 3 : mod.test?.questions?.length ? 2 : filesReady >= mod.file_count ? 1 : 0 }
          : { steps: ["Each file: key points", "Test drafted", "Test approved", "Employees go file by file"],
            current: mod.file_count && filesReady >= mod.file_count ? 3 : filesReady ? 2 : 0 }} /> : undefined}>
      {err && <ErrorBox error={err} />}
      {mod && (
        <div className="space-y-4">
          <DialogSection n={1} title="Files — the employee goes through them in this order, one test after each" done={mod.file_count > 0 && filesReady >= mod.file_count}
            hint="A file opens for the employee only after they submit the test of the file before. A file with no approved test is finished with “Mark as done”."
            action={mod.course.source === "upload" ? (
              <label className={`${btn} cursor-pointer bg-brand-600 text-white`}><Upload size={14} /> Add files
                <input type="file" multiple className="hidden" onChange={(e) => void upload(e.target.files)} /></label>) : undefined}>
            {!mod.files.length && <p className="text-sm text-muted">{mod.course.source === "onedrive" ? "No files in this folder in OneDrive." : "No files yet — add PDFs, slides, videos."}</p>}
            <ol className="space-y-1.5">
              {mod.files.map((f, i) => {
                const tw = testWords(f.test || null);
                return (
                  <li key={f.key} className={`flex items-center gap-2 rounded-control px-2 py-1.5 ring-1 ring-inset ${pick === f.key ? "bg-indigo-50 ring-indigo-300 dark:bg-indigo-950/30" : "ring-subtle"}`}>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-bold text-secondary">{i + 1}</span>
                    <FileText size={14} className="shrink-0 text-muted" />
                    <button type="button" onClick={() => setPick(pick === f.key ? null : f.key)} className="min-w-0 flex-1 truncate text-left text-sm font-semibold text-brand-700 hover:underline">{f.name}</button>
                    <span className="text-[11px] text-muted">{f.kind}</span>
                    <span className={`${pill} ${tw.tone}`}>{tw.text}</span>
                    {f.source === "local" && <button type="button" aria-label="Remove file" className="text-rose-600" onClick={async () => {
                      try { const r = await crmDelete<ModuleFull>(`/api/training-library/modules/${moduleId}/files/${f.key}`); saved(r.data); } catch (e) { toast((e as Error).message, "err"); }
                    }}><Trash2 size={13} /></button>}
                  </li>
                );
              })}
            </ol>
            {file && (
              <FilePanel key={file.key} moduleId={moduleId} file={file} test={fileTest} onSaved={saved} toast={toast} />
            )}
          </DialogSection>
          <DialogSection n={2} title="What the employee should learn" optional hint="Shown to the employee. The module test is written from the files and these points.">
            <textarea className={`${inputCls} !min-h-[60px]`} placeholder="Short description shown to the employee" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <textarea className={`${inputCls} mt-2 !min-h-[90px]`} placeholder="Key points of the whole module — one per line" value={kp} onChange={(e) => setKp(e.target.value)} />
            <div className="mt-2 flex justify-end"><button type="button" disabled={busy || (kp === (mod.key_points || "") && desc === (mod.description || ""))} onClick={() => void saveText()} className={`${btn} bg-brand-600 text-white disabled:opacity-50`}>Save</button></div>
          </DialogSection>
          {required ? (
            <DialogSection n={3} title={`Module test — ${perFile} new questions from every file`} done={finalOk}
              hint={`After the last file the employee takes this test over all ${mod.file_count} files; the next module opens only after it. The AI writes it by itself once every file test is approved (or press “Draft module test with AI”). It never repeats the file tests' questions.`}>
              {!finalOk && (
                <p className="mb-2 rounded-control bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                  {mod.test?.questions?.length ? "Check the questions and approve — employees who finished every file are waiting for it."
                    : filesReady < mod.file_count ? `Approve every file's test first (${filesReady} of ${mod.file_count} done) — the AI then writes the module test from them.`
                      : "Every file test is approved — the AI is writing the module test, or press “Draft module test with AI”."}
                </p>
              )}
              <TestEditor moduleId={moduleId} test={mod.test} moduleTest={{ perFile, files: mod.file_count }} onSaved={saved} toast={toast} />
            </DialogSection>
          ) : (
            <DialogSection n={3} title="Module test — after every file (optional)" optional done={mod.test?.status === "approved"}
              hint="If approved, the employee takes it after the last file; the next module opens only after it.">
              <TestEditor moduleId={moduleId} test={mod.test} onSaved={saved} toast={toast} />
            </DialogSection>
          )}
        </div>
      )}
    </Modal>
  );
}

/** One file in the module dialog: watch / read it, its key points, and its test. */
function FilePanel({ moduleId, file, test, onSaved, toast }: {
  moduleId: number; file: LibFile; test: Test | null; onSaved: (m: ModuleFull) => void; toast: Toast;
}) {
  const [kp, setKp] = useState(test?.key_points || "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setKp(test?.key_points || ""); }, [test?.key_points]);
  const saveKp = async () => {
    setBusy(true);
    try {
      const r = await crmPut<ModuleFull>(`/api/training-library/modules/${moduleId}/key-points?file_key=${encodeURIComponent(file.key)}`, { key_points: kp });
      onSaved(r.data); toast(r.message || "Key points saved");
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3 space-y-3 rounded-card border border-indigo-200 bg-indigo-50/40 p-3 dark:border-indigo-900 dark:bg-indigo-950/20">
      <p className="text-sm font-bold text-primary">{file.name}</p>
      <FileViewer file={file} />
      <div>
        <p className="mb-1 text-xs font-semibold text-secondary">Key points of this file {file.kind === "video" ? "— a video cannot be read, so the AI writes its test from these" : "(optional — the AI also reads the file)"}</p>
        <textarea className={`${inputCls} !min-h-[80px]`} placeholder="What this file teaches — one point per line" value={kp} onChange={(e) => setKp(e.target.value)} />
        <div className="mt-1 flex justify-end"><button type="button" disabled={busy || kp === (test?.key_points || "")} onClick={() => void saveKp()} className={`${btn} bg-brand-600 text-white disabled:opacity-50`}>Save key points</button></div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-secondary">Test after this file</p>
        <TestEditor moduleId={moduleId} test={test} fileKey={file.key} keyPoints={kp} onSaved={onSaved} toast={toast} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ the page view */

export function CourseLibraryView({ canEdit, toast }: { canEdit: boolean; toast: Toast }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [err, setErr] = useState("");
  const [openCourse, setOpenCourse] = useState<number | null>(null);
  const [mod, setMod] = useState<number | null>(null);
  const [newCourse, setNewCourse] = useState(false);
  const [title, setTitle] = useState("");
  const [moduleTitle, setModuleTitle] = useState("");
  const [deleting, setDeleting] = useState<Course | null>(null);
  const load = useCallback(async () => {
    setErr("");
    try {
      const [s, c] = await Promise.all([crmGet<Status>("/api/training-library/status"), crmGet<Course[]>("/api/training-library/courses")]);
      setStatus(s.data); setCourses(c.data);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const create = async () => {
    try { const r = await crmPost<{ id: number }>("/api/training-library/courses", { title }); toast(r.message || "Created"); setNewCourse(false); setTitle(""); await load(); setOpenCourse(r.data.id); }
    catch (e) { toast((e as Error).message, "err"); }
  };
  const addModule = async (courseId: number) => {
    try { await crmPost(`/api/training-library/courses/${courseId}/modules`, { title: moduleTitle }); setModuleTitle(""); void load(); }
    catch (e) { toast((e as Error).message, "err"); }
  };

  if (err) return <ErrorBox error={err} onRetry={load} />;
  if (!status || !courses) return <p className="p-4 text-sm text-muted">Loading the training library…</p>;
  const totalModules = courses.reduce((n, c) => n + c.module_count, 0);
  const approved = courses.reduce((n, c) => n + c.tests_approved, 0);

  return (
    <div className="space-y-4">
      <OneDriveCard status={status} onChanged={() => void load()} toast={toast} />
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-secondary"><b className="text-primary">{courses.length}</b> courses · <b className="text-primary">{totalModules}</b> modules · <b className="text-primary">{approved}</b> tests approved</p>
        {canEdit && <button type="button" onClick={() => setNewCourse((v) => !v)} className={`${btn} ml-auto ring-1 ring-subtle text-secondary hover:bg-surface-2`}><Plus size={14} /> Course without OneDrive</button>}
        <button type="button" onClick={() => void load()} className={`${btn} text-secondary`}><RefreshCw size={14} /></button>
      </div>
      {newCourse && (
        <div className="flex gap-2 rounded-card border border-subtle bg-surface-1 p-3">
          <input className={inputCls} placeholder="Course name, e.g. Embedded C basics" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="button" disabled={title.trim().length < 2} onClick={() => void create()} className={`${btn} bg-brand-600 text-white disabled:opacity-50`}>Create</button>
        </div>
      )}
      {!courses.length && (
        <div className="rounded-card border border-dashed border-subtle p-8 text-center text-sm text-muted">
          <Sparkles className="mx-auto mb-2" /> No courses yet. {status.ready ? "Press Sync from OneDrive." : "Connect OneDrive, or make a course and upload its files."}
        </div>
      )}
      <ul className="space-y-3">
        {courses.map((c) => (
          <li key={c.id} className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
            <button type="button" onClick={() => setOpenCourse(openCourse === c.id ? null : c.id)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left">
              <span className="flex h-10 w-10 items-center justify-center rounded-card bg-gradient-to-br from-indigo-500 to-sky-500 text-white"><BookOpen size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-bold text-primary">{c.title}</span>
                <span className="text-xs text-muted">{c.source === "onedrive" ? `OneDrive · ${c.folder_path || ""}` : "Made in Orbit"} · {c.module_count} modules · {c.tests_approved} tests approved · {c.learners} learning now</span>
              </span>
              {(c.tests_to_approve ?? 0) > 0 && <span className={`${pill} bg-amber-100 text-amber-800`}>{c.tests_to_approve} test(s) to approve</span>}
              {(c.module_tests_missing ?? 0) > 0 && <span className={`${pill} bg-indigo-100 text-indigo-800`} title="Modules with several files end with a module test — until it is approved, employees wait after the last file">{c.module_tests_missing} module test(s) not approved</span>}
              {(() => {
                const without = c.modules.reduce((n, m) => n + Math.max(0, m.file_count - (m.file_tests_approved || 0)), 0);
                return without > 0 ? <span className={`${pill} bg-surface-2 text-secondary`} title="These files are finished with “Mark as done” until a test is approved">{without} file(s) without a test</span> : null;
              })()}
              <ChevronDown size={16} className={`text-muted transition-transform ${openCourse === c.id ? "rotate-180" : ""}`} />
            </button>
            {openCourse === c.id && (
              <div className="border-t border-subtle p-3">
                <ol className="space-y-1.5">
                  {c.modules.map((m) => {
                    const t = moduleTestWords(m);
                    return (
                      <li key={m.id}>
                        <button type="button" onClick={() => setMod(m.id)} className="flex w-full items-center gap-3 rounded-control px-2 py-2 text-left hover:bg-surface-2">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-xs font-bold text-secondary">{m.position}</span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{m.title}</span>
                          <span className="text-xs text-muted">{m.file_count} file(s)</span>
                          <span className={`${pill} ${t.tone}`}>{t.text}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
                {c.source === "upload" && canEdit && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input className={`${inputCls} !w-72`} placeholder="New module name" value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} />
                    <button type="button" disabled={moduleTitle.trim().length < 2} onClick={() => void addModule(c.id)} className={`${btn} bg-brand-600 text-white disabled:opacity-50`}><Plus size={14} /> Add module</button>
                    <button type="button" onClick={() => setDeleting(c)} className={`${btn} ml-auto text-rose-600`}><Trash2 size={14} /> Delete course</button>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {mod != null && <ModuleDialog moduleId={mod} toast={toast} onClose={() => setMod(null)} onChanged={() => void load()} />}
      {deleting && (
        <ConfirmModal title={`Delete ${deleting.title}?`} message="The course, its modules, files and tests are removed." confirmLabel="Delete" danger
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            try { await crmDelete(`/api/training-library/courses/${deleting.id}`); toast("Course deleted"); setDeleting(null); void load(); }
            catch (e) { toast((e as Error).message, "err"); }
          }} />
      )}
    </div>
  );
}
