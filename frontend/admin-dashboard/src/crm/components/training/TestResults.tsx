/**
 * Test results (6 Dec 2026) — every training test one employee took, question by
 * question: what they picked, the right answer, why, and the score. Shown as its own
 * tab after "Training courses" on Bench & Deployed (RMG / GM / Admin / CEO —
 * `/api/training-library/results?employee_id=`) and on My Team (the Reporting
 * Manager — `/api/my-workspace/learning/team/{id}/results`). The server decides who may
 * read it; this page only draws what comes back.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award, CheckCircle2, ChevronDown, ClipboardCheck, FileText, Layers, Search, Target, Trophy, XCircle,
} from "lucide-react";
import { crmGet } from "../../api";
import { ErrorBox } from "../ui";
import { fmtDateTime12 } from "../../../lib/datetime";

export type ResultRow = {
  id: string; q: string; options: string[]; picked: number | null; correct: number; ok: boolean;
  why?: string | null; src?: string | null;
};
export type TestResult = {
  id: number; assignment_id: number; course: string; module: string; module_position: number;
  kind: "file" | "module"; test_name: string; file_key: string | null;
  submitted_at: string | null; started_at: string | null; attempt: number; attempts: number;
  correct: number; total: number; score: number; passed: boolean | null; pass_mark: number;
  questions: ResultRow[];
};
export type ResultsSummary = {
  tests: number; passed: number; not_passed: number; average: number | null; best: number | null;
  questions: number; correct: number;
};
export type ResultFilter = { q: string; course: string; outcome: "all" | "passed" | "failed"; latest: boolean };

export const EMPTY_RESULT_FILTER: ResultFilter = { q: "", course: "", outcome: "all", latest: false };

/** PURE. The tests the filters keep. "Latest only" keeps the newest attempt of each test. */
export function filterResults(rows: TestResult[], f: ResultFilter): TestResult[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((t) => {
    if (f.course && t.course !== f.course) return false;
    if (f.outcome === "passed" && !t.passed) return false;
    if (f.outcome === "failed" && t.passed !== false) return false;
    if (f.latest && t.attempt !== t.attempts) return false;
    if (!words.length) return true;
    const hay = [t.course, t.module, t.test_name, ...t.questions.map((r) => r.q)].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** PURE. Tests grouped course → module, keeping the server's order (newest first) inside. */
export function groupResults(rows: TestResult[]): { course: string; modules: { key: string; title: string; position: number; tests: TestResult[] }[] }[] {
  const courses = new Map<string, Map<string, { key: string; title: string; position: number; tests: TestResult[] }>>();
  for (const t of rows) {
    const c = courses.get(t.course) ?? new Map();
    courses.set(t.course, c);
    const k = `${t.module_position}·${t.module}`;
    const m = c.get(k) ?? { key: k, title: t.module, position: t.module_position, tests: [] };
    c.set(k, m);
    m.tests.push(t);
  }
  return [...courses.entries()].map(([course, mods]) => ({
    course, modules: [...mods.values()].sort((a, b) => a.position - b.position),
  }));
}

const pill = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold";
const CONTROL = "rounded-control border border-subtle bg-surface-1 px-3 py-1.5 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-brand-500";

function scoreTone(t: TestResult): string {
  if (t.passed) return "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200";
  if (t.passed === false) return "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200";
  return "bg-surface-2 text-secondary";
}

function Stat({ icon: Icon, label, value, sub, tone }: { icon: typeof Trophy; label: string; value: string; sub?: string; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-subtle bg-surface-1 p-3">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-control ${tone}`}><Icon size={17} /></span>
      <span className="min-w-0">
        <span className="block text-lg font-bold leading-tight text-primary">{value}</span>
        <span className="block text-xs text-muted">{label}{sub ? ` · ${sub}` : ""}</span>
      </span>
    </div>
  );
}

function QuestionCard({ r, n, mine }: { r: ResultRow; n: number; mine?: boolean }) {
  return (
    <div className={`rounded-card border p-3 ${r.ok ? "border-emerald-200 dark:border-emerald-900" : "border-rose-200 dark:border-rose-900"}`}>
      <p className="flex items-start gap-2 text-sm font-semibold text-primary">
        {r.ok ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> : <XCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />}
        <span className="min-w-0 flex-1">{n}. {r.q}</span>
        {r.src && <span className={`${pill} shrink-0 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-200`} title="The file this question comes from">{r.src}</span>}
      </p>
      <ul className="ml-6 mt-2 grid gap-1.5 sm:grid-cols-2">
        {r.options.map((o, i) => {
          const right = i === r.correct;
          const picked = i === r.picked;
          const look = right
            ? "bg-emerald-50 ring-emerald-300 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-800"
            : picked ? "bg-rose-50 ring-rose-300 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100 dark:ring-rose-800"
              : "ring-subtle text-secondary";
          return (
            <li key={i} className={`flex items-start gap-2 rounded-control px-2.5 py-1.5 text-sm ring-1 ring-inset ${look}`}>
              <b className="text-muted">{String.fromCharCode(65 + i)}.</b>
              <span className="min-w-0 flex-1">{o}</span>
              {right && <span className={`${pill} shrink-0 bg-emerald-600 text-white`}>Right answer</span>}
              {picked && <span className={`${pill} shrink-0 ${right ? "bg-emerald-700 text-white" : "bg-rose-600 text-white"}`}>{mine ? "Your answer" : "Their answer"}</span>}
            </li>
          );
        })}
      </ul>
      {r.picked == null && <p className="ml-6 mt-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">Not answered — counted as wrong</p>}
      {r.why && <p className="ml-6 mt-1.5 text-xs text-muted"><b>Why:</b> {r.why}</p>}
    </div>
  );
}

function TestCard({ t, open, onToggle, wrongOnly, mine }: { t: TestResult; open: boolean; onToggle: () => void; wrongOnly: boolean; mine?: boolean }) {
  const shown = wrongOnly ? t.questions.map((r, i) => ({ r, n: i + 1 })).filter((x) => !x.r.ok) : t.questions.map((r, i) => ({ r, n: i + 1 }));
  const Icon = t.kind === "module" ? Layers : FileText;
  return (
    <li className="rounded-card border border-subtle bg-surface-1">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 p-3 text-left hover:bg-surface-2">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control ${t.kind === "module" ? "bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-200" : "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-200"}`}><Icon size={15} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-primary">{t.test_name}</span>
          <span className="text-xs text-muted">
            {t.submitted_at ? fmtDateTime12(t.submitted_at) : "—"} · attempt {t.attempt} of {t.attempts} · {t.correct} of {t.total} right · pass mark {t.pass_mark}%
          </span>
        </span>
        {t.attempt === t.attempts && t.attempts > 1 && <span className={`${pill} bg-surface-2 text-secondary`}>Latest</span>}
        <span className={`${pill} ${scoreTone(t)} text-xs`}>{t.score.toFixed(0)}% · {t.passed ? "Passed" : t.passed === false ? "Not passed" : "—"}</span>
        <ChevronDown size={15} className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-2 border-t border-subtle p-3">
          {!shown.length && <p className="text-sm text-muted">{wrongOnly ? "Every question right." : "No questions on record."}</p>}
          {shown.map(({ r, n }) => <QuestionCard mine={mine} key={r.id} r={r} n={n} />)}
        </div>
      )}
    </li>
  );
}

/** `mine` = the employee's own view (My Workspace ▸ Training): "you", "your answer". */
export function TestResultsPanel({ url, employeeName, mine }: { url: string; employeeName: string; mine?: boolean }) {
  const [rows, setRows] = useState<TestResult[] | null>(null);
  const [summary, setSummary] = useState<ResultsSummary | null>(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState<ResultFilter>(EMPTY_RESULT_FILTER);
  const [open, setOpen] = useState<Set<number>>(new Set());
  const [wrongOnly, setWrongOnly] = useState(false);

  const load = useCallback(async () => {
    setErr("");
    try {
      const r = await crmGet<TestResult[]>(url);
      setRows(r.data);
      setSummary((r.meta as { summary?: ResultsSummary } | undefined)?.summary ?? null);
    } catch (e) { setErr((e as Error).message); }
  }, [url]);
  useEffect(() => { void load(); }, [load]);

  const courses = useMemo(() => [...new Set((rows || []).map((t) => t.course))], [rows]);
  const shown = useMemo(() => filterResults(rows || [], f), [rows, f]);
  const groups = useMemo(() => groupResults(shown), [shown]);
  const allOpen = shown.length > 0 && shown.every((t) => open.has(t.id));
  const toggle = (id: number) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const filtersOn = f.q || f.course || f.outcome !== "all" || f.latest;

  return (
    <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-control bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200"><ClipboardCheck size={15} /></span>
        <h3 className="text-sm font-bold text-primary">Test results</h3>
        <span className="text-xs text-muted">{mine ? "Every test you took — each question, your answer, the right answer and why" : <>Every test {employeeName} took — each question, their answer and the score</>}</span>
      </header>
      {err && <ErrorBox error={err} onRetry={load} />}
      {!rows && !err && <p className="text-sm text-muted">Loading…</p>}
      {rows && !rows.length && <p className="text-sm text-muted">{mine ? "You have not taken a test yet." : `${employeeName} has not taken a test yet.`} Results show here as soon as a file or module test is submitted.</p>}

      {rows && rows.length > 0 && summary && (
        <>
          <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={ClipboardCheck} label="Tests taken" value={String(summary.tests)} sub={`${summary.questions} questions`}
              tone="bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-200" />
            <Stat icon={Award} label="Passed" value={String(summary.passed)} sub={`${summary.not_passed} not passed`}
              tone="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200" />
            <Stat icon={Target} label="Average score" value={summary.average != null ? `${summary.average.toFixed(0)}%` : "—"}
              sub={`${summary.correct} of ${summary.questions} right`} tone="bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-200" />
            <Stat icon={Trophy} label="Best score" value={summary.best != null ? `${summary.best.toFixed(0)}%` : "—"}
              tone="bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200" />
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <label className="relative">
              <span className="sr-only">Search the tests</span>
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input type="text" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Search module, file or question"
                className={`${CONTROL} w-64 pl-8`} />
            </label>
            {courses.length > 1 && (
              <select aria-label="Course" value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} className={CONTROL}>
                <option value="">All courses</option>
                {courses.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
            <span role="radiogroup" aria-label="Result" className="inline-flex overflow-hidden rounded-control ring-1 ring-subtle">
              {([["all", "All"], ["passed", "Passed"], ["failed", "Not passed"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={f.outcome === k} onClick={() => setF({ ...f, outcome: k })}
                  className={`px-3 py-1.5 text-xs font-semibold ${f.outcome === k ? "bg-indigo-600 text-white" : "text-secondary hover:bg-surface-2"}`}>{l}</button>
              ))}
            </span>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
              <input type="checkbox" checked={f.latest} onChange={(e) => setF({ ...f, latest: e.target.checked })} /> Latest attempt only
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
              <input type="checkbox" checked={wrongOnly} onChange={(e) => setWrongOnly(e.target.checked)} /> Wrong answers only
            </label>
            <span className="ml-auto flex items-center gap-2 text-xs text-muted">
              {shown.length} of {rows.length} tests
              {filtersOn && <button type="button" onClick={() => setF(EMPTY_RESULT_FILTER)} className="font-semibold text-indigo-600">Clear</button>}
              <button type="button" onClick={() => setOpen(allOpen ? new Set() : new Set(shown.map((t) => t.id)))}
                className="rounded-control px-2 py-1 font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2">{allOpen ? "Close all" : "Open all"}</button>
            </span>
          </div>

          {!shown.length && <p className="text-sm text-muted">No test matches these filters.</p>}
          <div className="space-y-4">
            {groups.map((g) => (
              <div key={g.course}>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{g.course}</h4>
                <div className="space-y-3">
                  {g.modules.map((m) => (
                    <div key={m.key}>
                      <p className="mb-1.5 text-sm font-semibold text-primary"><span className="mr-1.5 text-muted">{m.position}.</span>{m.title}
                        <span className="ml-2 text-xs font-normal text-muted">{m.tests.length} test{m.tests.length === 1 ? "" : "s"}</span></p>
                      <ul className="space-y-2">
                        {m.tests.map((t) => <TestCard mine={mine} key={t.id} t={t} open={open.has(t.id)} onToggle={() => toggle(t.id)} wrongOnly={wrongOnly} />)}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
