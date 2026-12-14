/**
 * Employee area redesign, step 2 (13 Dec 2026) — the extra visuals from the approved
 * Day / Night mock-ups. Every component reads data the page already has (or one GET
 * the employee may already make) and writes only through the existing routes.
 *
 * PURE helpers exported for tests: `heatmapWeeks`, `heatLevel`, `boardColumns`,
 * `monthGrid`, `longWeekend`, `radarPoints`, `scorePath`.
 */
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, Award, CalendarCheck2, CheckCircle2, Clock, Flame, Gift, MessageCircle, PlayCircle, Rocket,
  Sparkles, Target, Upload, UserCheck, Users,
} from "lucide-react";
import { crmGet, crmPut } from "../../api";
import { crmNavigate } from "../../router";
import type { Activity, Task } from "../../components/bench/BenchParts";
import type { Assignment, StepStatus } from "../../components/training/LearningParts";
import { fmtDateShort } from "../../../lib/datetime";
import { BAND_HEX, Panel, Ring, scoreBand } from "./parts";

const DAY = 86400000;
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dateOf = (iso: string) => new Date(`${iso}T00:00:00`);
const addDays = (iso: string, n: number) => isoOf(new Date(dateOf(iso).getTime() + n * DAY));

/* ================================================================ My work — heatmap */

/** 0 (nothing) … 4 (8 h or more) for one day's hours. PURE. */
export function heatLevel(hours: number | null | undefined, logged: boolean): 0 | 1 | 2 | 3 | 4 {
  if (!logged) return 0;
  const h = Number(hours) || 0;
  if (h >= 8) return 4;
  if (h >= 6) return 3;
  if (h >= 3) return 2;
  return 1;
}

export type HeatDay = { date: string; level: 0 | 1 | 2 | 3 | 4; hours: number | null; logged: boolean; weekend: boolean; future: boolean };

/** `weeks` columns of Monday → Sunday ending with the week holding `today`. PURE. */
export function heatmapWeeks(activity: Pick<Activity, "date" | "hours">[], today: string, weeks = 14): HeatDay[][] {
  const by = new Map(activity.map((a) => [a.date, a]));
  const t = dateOf(today);
  const monday = addDays(today, -((t.getDay() + 6) % 7));
  const start = addDays(monday, -7 * (weeks - 1));
  const out: HeatDay[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatDay[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const a = by.get(date);
      col.push({ date, level: heatLevel(a?.hours, !!a), hours: a?.hours ?? null, logged: !!a, weekend: d >= 5, future: date > today });
    }
    out.push(col);
  }
  return out;
}

const HEAT_BG = ["", "#c7d2fe", "#a5b4fc", "#818cf8", "#6366f1"];

export function ActivityHeatmap({ activity, today }: { activity: Activity[]; today: string }) {
  const weeks = useMemo(() => heatmapWeeks(activity, today, 14), [activity, today]);
  const days = weeks.flat().filter((d) => d.logged);
  const hours = days.reduce((s, d) => s + (Number(d.hours) || 0), 0);
  let streak = 0;
  for (let i = 0; ; i++) {
    const d = addDays(today, -i);
    const wd = dateOf(d).getDay();
    if (wd === 0 || wd === 6) { if (i > 30) break; continue; }
    if (activity.some((a) => a.date === d)) streak++;
    else if (i === 0) continue;
    else break;
    if (i > 120) break;
  }
  const weekHours = weeks.slice(-8).map((w) => ({ label: fmtDateShort(w[0]!.date).replace(/\s\d{4}$/, ""), h: w.reduce((s, d) => s + (Number(d.hours) || 0), 0) }));
  const maxH = Math.max(40, ...weekHours.map((w) => w.h));
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <Panel title="Your last 14 weeks" subtitle="Each square is a day — darker means more hours logged">
        <div className="flex gap-4 overflow-x-auto pb-1">
          <div className="flex flex-col justify-between py-0.5 text-[10px] font-semibold text-muted">
            {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((l, i) => <span key={i} className="h-[18px] leading-[18px]">{l}</span>)}
          </div>
          <div className="flex gap-[5px]">
            {weeks.map((w, wi) => (
              <div key={wi} className="flex flex-col gap-[5px]">
                {w.map((d) => (
                  <span key={d.date} title={`${fmtDateShort(d.date)} · ${d.logged ? `${d.hours ?? "?"} h logged` : d.weekend ? "weekend" : d.future ? "" : "not logged"}`}
                    className={`h-[18px] w-[18px] rounded-[5px] ${d.future ? "opacity-0" : d.level === 0 ? "bg-surface-2" : ""} ${d.date === today ? "ring-2 ring-indigo-500 ring-offset-1 ring-offset-[var(--surface-1)]" : ""}`}
                    style={d.level ? { background: HEAT_BG[d.level] } : undefined} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-5 text-sm">
          <span><b className="text-xl font-extrabold text-primary">{days.length}</b> <span className="text-muted">days logged</span></span>
          <span><b className="text-xl font-extrabold text-primary">{Math.round(hours)}</b> <span className="text-muted">hours</span></span>
          <span className="inline-flex items-center gap-1"><Flame size={16} className="text-orange-500" /><b className="text-xl font-extrabold text-primary">{streak}</b> <span className="text-muted">day streak</span></span>
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] text-muted">Less
            {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`h-3 w-3 rounded-[3px] ${l ? "" : "bg-surface-2"}`} style={l ? { background: HEAT_BG[l] } : undefined} />)} More</span>
        </div>
      </Panel>
      <Panel title="Hours per week" subtitle="The last 8 weeks">
        <div className="flex h-44 items-end gap-2">
          {weekHours.map((w, i) => (
            <div key={i} className="flex flex-1 flex-col items-center justify-end">
              <span className="mb-1 text-[11px] font-bold text-secondary">{w.h ? Math.round(w.h) : ""}</span>
              <span className="w-full rounded-t-lg" style={{ height: `${Math.max(4, (w.h / maxH) * 130)}px`,
                background: i === weekHours.length - 1 ? "linear-gradient(180deg,#a78bfa,#6366f1)" : "linear-gradient(180deg,#c7d2fe,#818cf8)" }} />
              <span className="mt-1.5 text-[10px] text-muted">{w.label}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

/* ================================================================ My work — task board */

export type BoardKey = "todo" | "doing" | "done";
/** To do (Open) · Doing (In progress) · Done; cancelled tasks are left out. PURE. */
export function boardColumns(tasks: Task[]): Record<BoardKey, Task[]> {
  const order = (a: Task, b: Task) => String(a.due_date || "9999").localeCompare(String(b.due_date || "9999"));
  return {
    todo: tasks.filter((t) => t.status === "Open").sort(order),
    doing: tasks.filter((t) => t.status === "In_Progress").sort(order),
    done: tasks.filter((t) => t.status === "Done").sort((a, b) => String(b.done_at || "").localeCompare(String(a.done_at || ""))),
  };
}

const COLS: { key: BoardKey; label: string; dot: string }[] = [
  { key: "todo", label: "To do", dot: "#94a3b8" },
  { key: "doing", label: "Doing", dot: "#6366f1" },
  { key: "done", label: "Done", dot: "#10b981" },
];

export function TaskBoard({ tasks, today, toast, reload }: {
  tasks: Task[]; today: string; toast: (m: string, k?: "ok" | "err") => void; reload: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const cols = boardColumns(tasks);
  const move = async (t: Task, status: Task["status"]) => {
    setBusy(t.id);
    try {
      // Same call as the list's Start / Mark done / Reopen (`TasksSection`).
      const r = await crmPut(`/api/my-workspace/tasks/${t.id}`, { status, progress_note: t.progress_note ?? null });
      toast(r.message || "Updated");
      await reload();
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {COLS.map((c) => (
        <div key={c.key} className="rounded-2xl border border-subtle bg-surface-2/60 p-3">
          <div className="mb-3 flex items-center gap-2 px-1">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.dot }} />
            <span className="text-sm font-extrabold text-primary">{c.label}</span>
            <span className="ml-auto rounded-full bg-surface-1 px-2 py-0.5 text-xs font-bold text-secondary">{cols[c.key].length}</span>
          </div>
          <div className="space-y-2.5">
            {cols[c.key].map((t) => {
              const late = c.key !== "done" && !!t.due_date && t.due_date < today;
              return (
                <div key={t.id} className={`rounded-xl border bg-surface-1 p-3 shadow-raised ${late ? "border-rose-300 dark:border-rose-800" : "border-subtle"} ${c.key === "done" ? "opacity-75" : ""}`}>
                  <div className={`text-sm font-bold text-primary ${c.key === "done" ? "line-through decoration-1" : ""}`}>{t.title}</div>
                  {t.details && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{t.details}</div>}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${t.priority === "High" ? "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" : t.priority === "Low" ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"}`}>{t.priority}</span>
                    {t.due_date && <span className={`inline-flex items-center gap-1 font-semibold ${late ? "text-rose-600" : "text-muted"}`}><Clock size={11} />{late ? "Late · " : "Due "}{fmtDateShort(t.due_date)}</span>}
                    {t.assigned_by_name && <span className="text-muted">· {t.assigned_by_name}</span>}
                  </div>
                  <div className="mt-2.5 flex gap-1.5">
                    {c.key === "todo" && (
                      <button type="button" disabled={busy === t.id} onClick={() => void move(t, "In_Progress")}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold text-indigo-700 ring-1 ring-inset ring-indigo-200 hover:bg-indigo-50 dark:text-indigo-300 dark:ring-indigo-800 dark:hover:bg-indigo-900/30">
                        <PlayCircle size={12} /> Start
                      </button>
                    )}
                    {c.key !== "done" && (
                      <button type="button" disabled={busy === t.id} onClick={() => void move(t, "Done")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-[#fff] hover:bg-emerald-700">
                        <CheckCircle2 size={12} /> Done
                      </button>
                    )}
                    {c.key === "done" && (
                      <button type="button" disabled={busy === t.id} onClick={() => void move(t, "In_Progress")}
                        className="rounded-lg px-2.5 py-1 text-xs font-bold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">Reopen</button>
                    )}
                  </div>
                </div>
              );
            })}
            {!cols[c.key].length && <div className="rounded-xl border border-dashed border-subtle p-4 text-center text-xs text-muted">Nothing here</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================================================================ Leave — month + long weekend */

export type CalCell = { date: string; day: number; inMonth: boolean; weekend: boolean; holiday: string | null; leave: boolean; today: boolean };

/** A Monday-first month grid (5–6 rows) with holidays and leave days marked. PURE. */
export function monthGrid(year: number, month0: number, today: string,
  holidays: { date: string; name: string; optional?: boolean }[], leaveDays: Set<string>): CalCell[] {
  const first = new Date(year, month0, 1);
  const start = new Date(year, month0, 1 - ((first.getDay() + 6) % 7));
  const hol = new Map(holidays.filter((h) => !h.optional).map((h) => [h.date, h.name]));
  const cells: CalCell[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    if (i >= 35 && d.getMonth() !== month0) break;
    const iso = isoOf(d);
    cells.push({ date: iso, day: d.getDate(), inMonth: d.getMonth() === month0, weekend: d.getDay() === 0 || d.getDay() === 6,
      holiday: hol.get(iso) || null, leave: leaveDays.has(iso), today: iso === today });
  }
  return cells;
}

/** The first holiday (within `days`) that one day of leave turns into a 4-day weekend. PURE. */
export function longWeekend(holidays: { date: string; name: string; optional?: boolean }[], today: string, days = 90):
  { holiday: string; holidayDate: string; take: string; from: string; to: string } | null {
  const limit = addDays(today, days);
  const hols = new Set(holidays.filter((h) => !h.optional).map((h) => h.date));
  const off = (iso: string) => { const g = dateOf(iso).getDay(); return g === 0 || g === 6 || hols.has(iso); };
  for (const h of [...holidays].filter((x) => !x.optional && x.date > today && x.date <= limit).sort((a, b) => a.date.localeCompare(b.date))) {
    const g = dateOf(h.date).getDay();
    const take = g === 2 ? addDays(h.date, -1) : g === 4 ? addDays(h.date, 1) : g === 5 ? addDays(h.date, -1) : g === 1 ? addDays(h.date, 1) : null;
    if (!take || off(take) || take <= today) continue;
    const lo = take < h.date ? take : h.date;
    let from = lo; while (off(addDays(from, -1))) from = addDays(from, -1);
    const hi = take > h.date ? take : h.date;
    let to = hi; while (off(addDays(to, 1))) to = addDays(to, 1);
    return { holiday: h.name, holidayDate: h.date, take, from, to };
  }
  return null;
}

const weekdayName = (iso: string) => dateOf(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const spanDays = (a: string, b: string) => Math.round((dateOf(b).getTime() - dateOf(a).getTime()) / DAY) + 1;

export function LongWeekendTip({ holidays, today, onPlan }: {
  holidays: { date: string; name: string; optional?: boolean }[]; today: string; onPlan: () => void;
}) {
  const tip = longWeekend(holidays, today);
  if (!tip) return null;
  return (
    <section className="emp-card flex flex-wrap items-center gap-4 rounded-2xl border border-subtle p-4 shadow-raised"
      style={{ background: "linear-gradient(110deg,rgba(249,115,22,.10),rgba(236,72,153,.06) 50%,transparent),var(--surface-1)" }}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-md" style={{ background: "linear-gradient(135deg,#f97316,#ec4899)" }}>
        <Sparkles size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-base font-extrabold text-primary">Make a long weekend</div>
        <div className="text-sm text-secondary">
          {tip.holiday} is on {weekdayName(tip.holidayDate)}. Take <b className="text-primary">{weekdayName(tip.take)}</b> and you get{" "}
          <b className="text-primary">{spanDays(tip.from, tip.to)} days off</b> ({fmtDateShort(tip.from)} – {fmtDateShort(tip.to)}) for 1 day of leave.
        </div>
      </div>
      <button type="button" onClick={onPlan}
        className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 text-sm font-bold text-[#fff] shadow-md hover:brightness-110">
        Plan it <ArrowRight size={15} />
      </button>
    </section>
  );
}

export function MonthCalendarCard({ holidays, leaveDays, today }: {
  holidays: { date: string; name: string; optional?: boolean }[]; leaveDays: Set<string>; today: string;
}) {
  const t = dateOf(today);
  const [ym, setYm] = useState<{ y: number; m: number }>({ y: t.getFullYear(), m: t.getMonth() });
  const cells = monthGrid(ym.y, ym.m, today, holidays, leaveDays);
  const shift = (n: number) => setYm((p) => { const d = new Date(p.y, p.m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const title = new Date(ym.y, ym.m, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  return (
    <Panel title={title} action={(
      <span className="flex gap-1">
        <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="h-8 w-8 rounded-lg text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">‹</button>
        <button type="button" aria-label="Next month" onClick={() => shift(1)} className="h-8 w-8 rounded-lg text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">›</button>
      </span>
    )}>
      <div className="grid grid-cols-7 gap-1 text-center">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="pb-1 text-[11px] font-bold text-muted">{d}</span>)}
        {cells.map((c) => (
          <span key={c.date} title={c.holiday || (c.leave ? "Your leave" : undefined)}
            className={`flex h-9 items-center justify-center rounded-lg text-sm font-semibold ${
              !c.inMonth ? "text-transparent" : c.holiday ? "bg-rose-500 text-[#fff]" : c.leave ? "bg-amber-400 text-[#fff]"
                : c.weekend ? "bg-surface-2 text-muted" : "text-primary"} ${c.today && c.inMonth ? "ring-2 ring-indigo-500" : ""}`}>
            {c.inMonth ? c.day : "·"}
          </span>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-amber-400" />Your leave</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded bg-rose-500" />Holiday</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded ring-2 ring-indigo-500" />Today</span>
      </div>
    </Panel>
  );
}

/* ================================================================ Learning — continue card */

const STEP_LOOK: Record<StepStatus, string> = {
  done: "bg-emerald-500 text-[#fff]",
  open: "bg-gradient-to-br from-indigo-500 to-purple-600 text-[#fff] shadow-[0_0_0_4px_rgba(99,102,241,.18)]",
  locked: "bg-surface-2 text-muted ring-1 ring-inset ring-subtle",
};

/** "Continue learning": the first active course, its modules as steps. */
export function ContinueLearningCard() {
  const [rows, setRows] = useState<Assignment[] | null>(null);
  useEffect(() => {
    let live = true;
    crmGet<Assignment[]>("/api/my-workspace/learning").then((r) => { if (live) setRows(r.data); }).catch(() => { if (live) setRows([]); });
    return () => { live = false; };
  }, []);
  const active = (rows || []).filter((r) => r.status === "Active");
  const a = active[0];
  if (!a) return null;
  const cur = a.current;
  const finished = (rows || []).filter((r) => r.status === "Completed").length;
  const scores = active.map((x) => x.average_score).filter((v): v is number => v != null);
  const avg = scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null;
  const go = () => document.getElementById(`learn-course-${a.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <section className="emp-card grid overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <button type="button" onClick={go} className="emp-hero group relative flex min-h-[230px] flex-col justify-end overflow-hidden p-6 text-left text-[#fff]"
          style={{ background: "linear-gradient(135deg,#1e1b4b,#4c1d95 45%,#7c3aed 70%,#0e7490)" }}>
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#fff] text-indigo-600 shadow-[0_0_0_12px_rgba(255,255,255,.16)] transition-transform group-hover:scale-110">
            <PlayCircle size={30} />
          </span>
          <span className="relative mb-2 w-fit rounded-full bg-[#000]/30 px-2.5 py-1 text-[11px] font-bold">{cur ? `Module ${cur.position} · ${cur.label}` : "All modules done"}</span>
          <span className="relative text-xl font-extrabold leading-tight">{cur?.current_file || cur?.title || a.title}</span>
          <span className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-[#fff]/25"><span className="block h-full rounded-full bg-[#fff]" style={{ width: `${a.percent}%` }} /></span>
        </button>
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-muted">Continue learning</div>
              <div className="mt-1 truncate text-lg font-extrabold text-primary">{a.title}</div>
              <div className="text-xs text-muted">{a.assigned_by_name ? `Given by ${a.assigned_by_name}` : "Given to you"}{a.due_date ? ` · due ${fmtDateShort(a.due_date)}` : ""}{a.overdue ? " · overdue" : ""}</div>
            </div>
            <Ring pct={a.percent} size={60} stroke={6} color="#6366f1" labelClass="text-xs text-primary" />
          </div>
          <ol className="mt-4 space-y-2.5">
            {a.modules.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-center gap-3">
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${STEP_LOOK[m.status]}`}>
                  {m.status === "done" ? <CheckCircle2 size={14} /> : m.position}
                </span>
                <span className="min-w-0">
                  <span className={`block truncate text-sm font-bold ${m.status === "locked" ? "text-muted" : m.status === "open" ? "text-indigo-700 dark:text-indigo-300" : "text-primary"}`}>{m.title}</span>
                  <span className="block truncate text-[11px] text-muted">{m.status === "done" ? (m.best_score != null ? `Done · best ${Math.round(m.best_score)}%` : "Done") : m.status === "open" ? (m.files_total ? `${m.files_done || 0} of ${m.files_total} files done` : m.label) : "Opens after the step before"}</span>
                </span>
              </li>
            ))}
            {a.modules.length > 5 && <li className="pl-10 text-xs text-muted">+ {a.modules.length - 5} more modules</li>}
          </ol>
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-2">
        {[
          { icon: Rocket, label: "Courses on now", value: active.length, bg: "linear-gradient(135deg,#6366f1,#8b5cf6)" },
          { icon: Award, label: "Finished", value: finished, bg: "linear-gradient(135deg,#10b981,#22d3ee)" },
          { icon: CheckCircle2, label: "Files done", value: active.reduce((s, x) => s + (x.files_done || 0), 0), bg: "linear-gradient(135deg,#0ea5e9,#22d3ee)" },
          { icon: Target, label: "Average test", value: avg != null ? `${avg}%` : "—", bg: "linear-gradient(135deg,#f59e0b,#f43f5e)" },
        ].map((s) => (
          <div key={s.label} className="emp-card rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl text-[#fff]" style={{ background: s.bg }}><s.icon size={17} /></span>
            <div className="mt-3 text-[11px] font-bold uppercase tracking-wider text-muted">{s.label}</div>
            <div className="text-2xl font-extrabold text-primary">{s.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ================================================================ Reports — topic radar */

/** Polygon points for `values` (0–100) around a circle. PURE. */
export function radarPoints(values: number[], cx: number, cy: number, r: number): { x: number; y: number }[] {
  const n = values.length;
  return values.map((v, i) => {
    const a = (i * 2 * Math.PI) / n;
    const k = Math.max(0, Math.min(100, v)) / 100;
    return { x: Math.round((cx + r * k * Math.sin(a)) * 10) / 10, y: Math.round((cy - r * k * Math.cos(a)) * 10) / 10 };
  });
}

export function TopicRadar({ topics }: { topics: { topic: string; avg: number }[] }) {
  const t = topics.slice(0, 8);
  if (t.length < 3) return null;
  const cx = 150, cy = 130, R = 92;
  const ring = (k: number) => radarPoints(t.map(() => 100 * k), cx, cy, R).map((p) => `${p.x},${p.y}`).join(" ");
  const pts = radarPoints(t.map((x) => x.avg), cx, cy, R);
  const lbl = radarPoints(t.map(() => 100), cx, cy, R + 22);
  const axis = radarPoints(t.map(() => 100), cx, cy, R);
  return (
    <svg viewBox="0 0 300 260" className="mx-auto block w-full max-w-[340px]" role="img" aria-label="Average score per topic">
      <defs><linearGradient id="empRadar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={ring(k)} fill="none" stroke="currentColor" className="text-[var(--kx-border,#e2e8f0)]" strokeOpacity=".5" />)}
      {axis.map((p, i) => <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="currentColor" strokeOpacity=".15" />)}
      <polygon points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="rgba(139,92,246,.22)" stroke="url(#empRadar)" strokeWidth={2.5} />
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={4} fill={BAND_HEX[scoreBand(t[i]!.avg)]} stroke="#fff" strokeWidth={1.5} />)}
      {lbl.map((p, i) => (
        <text key={i} x={p.x} y={p.y + 4} textAnchor="middle" fontSize="10.5" fontWeight={700} fill="currentColor" className="text-secondary">
          {t[i]!.topic.length > 14 ? `${t[i]!.topic.slice(0, 13)}…` : t[i]!.topic} {Math.round(t[i]!.avg)}
        </text>
      ))}
    </svg>
  );
}

/* ================================================================ Home — score area chart */

/** The SVG path of an area chart through `values` (0–100). PURE. */
export function scorePath(values: number[], w: number, h: number, pad = 8): { line: string; area: string; pts: { x: number; y: number }[] } {
  const n = values.length;
  const pts = values.map((v, i) => ({
    x: Math.round((n === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (n - 1)) * 10) / 10,
    y: Math.round((h - pad - (Math.max(0, Math.min(100, v)) / 100) * (h - 2 * pad)) * 10) / 10,
  }));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" ");
  const area = n ? `${line} L${pts[n - 1]!.x},${h} L${pts[0]!.x},${h} Z` : "";
  return { line, area, pts };
}

export function ScoreAreaChart({ values, labels }: { values: number[]; labels: string[] }) {
  const W = 560, H = 150;
  const { line, area, pts } = scorePath(values, W, H, 12);
  const y75 = Math.round((H - 12 - 0.75 * (H - 24)) * 10) / 10;
  return (
    <div className="mt-4">
      <svg viewBox={`0 0 ${W} ${H + 18}`} className="block h-auto w-full" role="img" aria-label="AI interview scores over time">
        <defs>
          <linearGradient id="empArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8b5cf6" stopOpacity=".35" /><stop offset="1" stopColor="#8b5cf6" stopOpacity="0" /></linearGradient>
          <linearGradient id="empLine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#6366f1" /><stop offset=".6" stopColor="#8b5cf6" /><stop offset="1" stopColor="#22d3ee" /></linearGradient>
        </defs>
        <line x1={0} x2={W} y1={y75} y2={y75} stroke="#10b981" strokeDasharray="5 5" strokeOpacity=".7" />
        <text x={4} y={y75 - 5} fontSize="10" fontWeight={700} fill="#10b981">Strong · 75+</text>
        {values.length > 1 && <path d={area} fill="url(#empArea)" />}
        {values.length > 1 && <path d={line} fill="none" stroke="url(#empLine)" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={i === pts.length - 1 ? 6 : 4} fill={BAND_HEX[scoreBand(values[i])]} stroke="#fff" strokeWidth={2} />
            <text x={p.x} y={H + 14} textAnchor="middle" fontSize="10" fill="currentColor" className="text-muted">{labels[i]}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ================================================================ Refer a friend — steps */

export function ReferSteps() {
  const steps = [
    { icon: Upload, bg: "linear-gradient(135deg,#ec4899,#f43f5e)", t: "Share their resume", s: "Name, email, phone and the CV" },
    { icon: Target, bg: "linear-gradient(135deg,#8b5cf6,#6366f1)", t: "Pick a position", s: "Or leave it for the Talent Pool" },
    { icon: MessageCircle, bg: "linear-gradient(135deg,#0ea5e9,#22d3ee)", t: "TA takes it from there", s: "You see every step on this page" },
    { icon: Gift, bg: "linear-gradient(135deg,#10b981,#84cc16)", t: "They join", s: "The referral policy explains the bonus" },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map((x, i) => (
        <div key={x.t} className="emp-card relative overflow-hidden rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised">
          <span aria-hidden className="absolute right-3 top-0 text-6xl font-black text-primary opacity-[0.06]">{i + 1}</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl text-[#fff] shadow-sm" style={{ background: x.bg }}><x.icon size={18} /></span>
          <div className="mt-3 text-sm font-extrabold text-primary">{x.t}</div>
          <div className="text-xs text-muted">{x.s}</div>
        </div>
      ))}
    </div>
  );
}

/* ================================================================ My team — needs you today */

type TeamRowLite = { id: number; name: string; logged_today: boolean; tasks_overdue: number };

export function TeamAttention({ rows, onFlag }: { rows: TeamRowLite[]; onFlag: (f: "not_logged_today" | "tasks_overdue") => void }) {
  const [leave, setLeave] = useState<{ employee_name: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    crmGet<{ employee_name: string }[]>("/api/leave/team?status=pending").then((r) => { if (live) setLeave(r.data || []); }).catch(() => { if (live) setLeave([]); });
    return () => { live = false; };
  }, []);
  const noLog = rows.filter((r) => !r.logged_today);
  const late = rows.filter((r) => r.tasks_overdue > 0);
  const items: { key: string; text: string; tone: string; go: () => void; icon: typeof Users }[] = [];
  if (leave?.length) items.push({ key: "leave", icon: CalendarCheck2, tone: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-900/30 dark:text-amber-200 dark:ring-amber-800",
    text: `${leave.length} leave request${leave.length > 1 ? "s" : ""} waiting · ${leave.slice(0, 2).map((l) => l.employee_name.split(" ")[0]).join(", ")}${leave.length > 2 ? "…" : ""}`, go: () => crmNavigate("my-leave?tab=team") });
  if (late.length) items.push({ key: "late", icon: Clock, tone: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-900/30 dark:text-rose-200 dark:ring-rose-800",
    text: `${late.length} with an overdue task · ${late.slice(0, 2).map((r) => r.name.split(" ")[0]).join(", ")}${late.length > 2 ? "…" : ""}`, go: () => onFlag("tasks_overdue") });
  if (noLog.length) items.push({ key: "log", icon: UserCheck, tone: "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-900/30 dark:text-sky-200 dark:ring-sky-800",
    text: `${noLog.length} not logged today · ${noLog.slice(0, 2).map((r) => r.name.split(" ")[0]).join(", ")}${noLog.length > 2 ? "…" : ""}`, go: () => onFlag("not_logged_today") });
  if (leave === null) return null;
  const n = items.length;
  return (
    <section className={`emp-card flex flex-wrap items-center gap-4 rounded-2xl border p-4 shadow-raised ${n ? "border-amber-200 dark:border-amber-900" : "border-subtle"}`}
      style={{ background: n ? "linear-gradient(90deg,rgba(245,158,11,.10),transparent 60%),var(--surface-1)" : "linear-gradient(90deg,rgba(16,185,129,.10),transparent 60%),var(--surface-1)" }}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-md"
        style={{ background: n ? "linear-gradient(135deg,#f59e0b,#f43f5e)" : "linear-gradient(135deg,#10b981,#22d3ee)" }}>
        {n ? <Users size={20} /> : <CheckCircle2 size={20} />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-base font-extrabold text-primary">{n ? `${n} thing${n > 1 ? "s" : ""} need${n > 1 ? "" : "s"} you today` : "Nothing needs you today"}</div>
        {n ? (
          <div className="mt-1.5 flex flex-wrap gap-2">
            {items.map((it) => (
              <button key={it.key} type="button" onClick={it.go}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset hover:brightness-95 ${it.tone}`}>
                <it.icon size={12} /> {it.text}
              </button>
            ))}
          </div>
        ) : <div className="text-sm text-muted">Everyone logged today, no overdue tasks and no leave waiting.</div>}
      </div>
    </section>
  );
}

