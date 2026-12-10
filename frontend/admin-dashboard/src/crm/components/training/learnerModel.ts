/**
 * Training at a glance — the types and PURE helpers shared by the overview list, the course
 * hover card and the course-wise view (10 Dec 2026). No React, no fetching — tested on its own.
 */
import { fmtDateShort } from "../../../lib/datetime";

export type LearnerState = "overdue" | "in_progress" | "not_started" | "completed";

export type LearnerFile = {
  key: string; name: string; kind: string | null; status: "locked" | "open" | "done" | string;
  label: string | null; has_test: boolean; test_waiting: boolean; attempts: number;
  last_score: number | null; best_score: number | null; passed: boolean | null;
  opened_at: string | null; done_at: string | null;
};

export type LearnerModule = {
  module_id: number; position: number; title: string; status: "locked" | "open" | "done" | string;
  label: string | null; minutes: number | null; due_date: string | null; overdue: boolean;
  done_at: string | null; opened_at: string | null; files_done: number; files_total: number;
  final_test: boolean; final_required: boolean; final_waiting: boolean; attempts: number;
  last_score: number | null; best_score: number | null; passed: boolean | null;
  current_file: string | null; last_activity: string | null; files: LearnerFile[];
};

export type LearnerCourse = {
  id: number; course_id: number; title: string; status: string; percent: number;
  done: number; total: number; files_done: number; files_total: number;
  due_date: string | null; overdue: boolean; average_score: number | null;
  current_module: string | null; current_step: string | null; waiting_test: boolean;
  completed_at: string | null; created_at?: string | null; assigned_by_name?: string | null;
  last_activity?: string | null; modules?: LearnerModule[];
};

export type LearnerTest = { score: number | null; passed: boolean | null; at: string | null; test: string; course: string; module: string };

export type LearnerRow = {
  employee_id: number; name: string; employee_code: string | null; designation: string | null;
  state: LearnerState; percent: number; active: number; completed: number; overdue: boolean;
  courses: LearnerCourse[];
  tests: { taken: number; passed: number; not_passed: number; average: number | null; best: number | null; recent: LearnerTest[] };
  last_activity: string | null; has_login?: boolean;
};

export const STATE_LOOK: Record<LearnerState, { label: string; chip: string; bar: string; ring: string }> = {
  overdue: { label: "Overdue", chip: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/15 dark:text-rose-200", bar: "bg-rose-500", ring: "#f43f5e" },
  in_progress: { label: "In progress", chip: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-200", bar: "bg-sky-500", ring: "#0ea5e9" },
  not_started: { label: "Not started", chip: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200", bar: "bg-amber-500", ring: "#f59e0b" },
  completed: { label: "Completed", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200", bar: "bg-emerald-500", ring: "#10b981" },
};

/** PURE. Colour of a test score: green at 70+, amber from 50, red below. */
export function scoreTone(score: number | null | undefined): string {
  if (score == null) return "text-muted";
  if (score >= 70) return "text-emerald-600 dark:text-emerald-300";
  if (score >= 50) return "text-amber-700 dark:text-amber-300";
  return "text-rose-600 dark:text-rose-300";
}

/** PURE. Background for a score bar / chip. */
export function scoreBg(score: number | null | undefined): string {
  if (score == null) return "bg-slate-300 dark:bg-slate-600";
  if (score >= 70) return "bg-emerald-500";
  if (score >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

/** PURE. "Module 2 · CAN DAY3.mp4" — where the person is in a course. */
export function whereText(c: LearnerCourse): string {
  if (c.status === "Completed") return c.completed_at ? `Finished ${fmtDateShort(c.completed_at)}` : "Finished";
  if (!c.current_module) return c.done ? `${c.done} of ${c.total} modules done` : "Not started";
  return [c.current_module, c.current_step].filter(Boolean).join(" · ");
}

/** PURE. Whole days between an ISO stamp and `now` (null when there is no stamp). */
export function daysSince(iso: string | null | undefined, now: Date = new Date()): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}

/** PURE. "today" · "yesterday" · "5 days ago" · "3 weeks ago" · the date. */
export function agoText(iso: string | null | undefined, now: Date = new Date()): string {
  const d = daysSince(iso, now);
  if (d == null) return "never";
  if (d === 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  return fmtDateShort(iso as string);
}

/** PURE. Days to a due date: negative = late. */
export function daysToDue(due: string | null | undefined, now: Date = new Date()): number | null {
  if (!due) return null;
  const d = new Date(`${due.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d.getTime() - today.getTime()) / 86_400_000);
}

/** PURE. "Due in 4 days" · "Due today" · "3 days late". */
export function dueText(due: string | null | undefined, now: Date = new Date()): string | null {
  const d = daysToDue(due, now);
  if (d == null) return null;
  if (d === 0) return "Due today";
  if (d > 0) return `Due in ${d} day${d === 1 ? "" : "s"}`;
  return `${-d} day${d === -1 ? "" : "s"} late`;
}

/** Days without any activity on an active course after which a person reads "idle". */
export const IDLE_DAYS = 7;

export type AttentionFlag = "waiting" | "low_score" | "idle";

export const FLAG_LOOK: Record<AttentionFlag, { label: string; hint: string }> = {
  waiting: { label: "Waiting for a test", hint: "A file or module test is still being prepared" },
  low_score: { label: "Scoring below 50%", hint: "Average test score under 50%" },
  idle: { label: `No activity ${IDLE_DAYS}+ days`, hint: `Has a course in progress but nothing opened or submitted for ${IDLE_DAYS} days or more` },
};

/** PURE. Which "needs attention" flags a person carries. */
export function flagsOf(r: LearnerRow, now: Date = new Date()): AttentionFlag[] {
  const out: AttentionFlag[] = [];
  if (r.courses.some((c) => c.status === "Active" && c.waiting_test)) out.push("waiting");
  if (r.tests.taken > 0 && r.tests.average != null && r.tests.average < 50) out.push("low_score");
  const idle = daysSince(r.last_activity, now);
  if (r.active > 0 && (idle == null || idle >= IDLE_DAYS)) out.push("idle");
  return out;
}

export type LearnerSort = "attention" | "progress_low" | "progress_high" | "score_low" | "score_high" | "recent" | "idle" | "name";

export const SORT_LABELS: Record<LearnerSort, string> = {
  attention: "Needs attention first",
  progress_low: "Least progress first",
  progress_high: "Most progress first",
  score_low: "Lowest test score first",
  score_high: "Highest test score first",
  recent: "Recently active first",
  idle: "Longest without activity first",
  name: "Name A–Z",
};

/** PURE. Sort the rows on screen (the server already sends "needs attention first"). */
export function sortLearners(rows: LearnerRow[], sort: LearnerSort, now: Date = new Date()): LearnerRow[] {
  if (sort === "attention") return rows;
  const list = [...rows];
  const t = (iso: string | null) => (iso ? new Date(iso).getTime() || 0 : 0);
  const score = (r: LearnerRow, nullAs: number) => (r.tests.average == null ? nullAs : r.tests.average);
  const by: Record<Exclude<LearnerSort, "attention">, (a: LearnerRow, b: LearnerRow) => number> = {
    progress_low: (a, b) => a.percent - b.percent,
    progress_high: (a, b) => b.percent - a.percent,
    score_low: (a, b) => score(a, 999) - score(b, 999),
    score_high: (a, b) => score(b, -1) - score(a, -1),
    recent: (a, b) => t(b.last_activity) - t(a.last_activity),
    idle: (a, b) => (daysSince(b.last_activity, now) ?? 9999) - (daysSince(a.last_activity, now) ?? 9999),
    name: () => 0,
  };
  list.sort((a, b) => by[sort](a, b) || a.name.localeCompare(b.name));
  return list;
}

export type ModuleStage = { position: number; title: string; done: number; here: number; ahead: number; here_names: string[] };

export type CourseSummary = {
  course_id: number; title: string; people: number; completed: number; overdue: number; not_started: number;
  average_percent: number; average_score: number | null; waiting: number; modules: ModuleStage[];
};

/** PURE. The course-wise view: for each course, who has it, how far they got and, module by
 *  module, how many finished it, are on it now, or have not reached it. */
export function courseSummaries(rows: LearnerRow[]): CourseSummary[] {
  const map = new Map<number, CourseSummary & { _pct: number[]; _scores: number[] }>();
  for (const r of rows) {
    for (const c of r.courses) {
      let s = map.get(c.course_id);
      if (!s) {
        s = { course_id: c.course_id, title: c.title, people: 0, completed: 0, overdue: 0, not_started: 0,
              average_percent: 0, average_score: null, waiting: 0, modules: [], _pct: [], _scores: [] };
        map.set(c.course_id, s);
      }
      s.people += 1;
      if (c.status === "Completed") s.completed += 1;
      if (c.status === "Active" && c.overdue) s.overdue += 1;
      if (c.status === "Active" && c.percent === 0) s.not_started += 1;
      if (c.status === "Active" && c.waiting_test) s.waiting += 1;
      s._pct.push(c.percent);
      if (c.average_score != null) s._scores.push(c.average_score);
      for (const m of c.modules || []) {
        let st = s.modules.find((x) => x.position === m.position && x.title === m.title);
        if (!st) {
          st = { position: m.position, title: m.title, done: 0, here: 0, ahead: 0, here_names: [] };
          s.modules.push(st);
        }
        if (m.status === "done") st.done += 1;
        else if (m.status === "open") { st.here += 1; st.here_names.push(r.name); }
        else st.ahead += 1;
      }
    }
  }
  return [...map.values()].map(({ _pct, _scores, ...s }) => ({
    ...s,
    average_percent: _pct.length ? Math.round(_pct.reduce((a, b) => a + b, 0) / _pct.length) : 0,
    average_score: _scores.length ? Math.round((_scores.reduce((a, b) => a + b, 0) / _scores.length) * 10) / 10 : null,
    modules: s.modules.sort((a, b) => a.position - b.position),
  })).sort((a, b) => b.people - a.people || a.title.localeCompare(b.title));
}

function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** PURE. The rows on screen as CSV (formula-safe). */
export function learnersCsv(rows: LearnerRow[]): string {
  const head = ["Name", "Emp ID", "Designation", "Status", "Overall %", "Courses", "Tests taken",
    "Tests passed", "Average score %", "Best score %", "Last activity"];
  const lines = rows.map((r) => [
    r.name, r.employee_code, r.designation, STATE_LOOK[r.state].label, r.percent,
    r.courses.map((c) => `${c.title} ${c.percent}% (${whereText(c)})`).join(" | "),
    r.tests.taken, r.tests.passed, r.tests.average ?? "", r.tests.best ?? "",
    r.last_activity ? r.last_activity.slice(0, 10) : "",
  ].map(csvCell).join(","));
  return [head.join(","), ...lines].join("\n");
}
