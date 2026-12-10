/**
 * Training at a glance — every person who was given courses, one row each (10 Dec 2026).
 *
 * User ask: RMG / the Reporting Manager had to open each person and then Training courses or
 * Test results to see where they stand. This list shows, for everyone at once, each course's
 * progress and the module / file they are on, plus their test scores. Redesigned the same day:
 *  - hover (or click / Tab to) a course → `CourseHoverCard`: every module and file inside it with
 *    its status and test score, and where the person is now
 *  - each course bar has one segment per module, so the shape of the progress shows at a glance
 *  - "Needs attention" chips: waiting for a test · scoring below 50% · no activity for 7+ days
 *  - sort, a People | Courses switch (course-wise: module by module, how many finished / are on
 *    it / have not reached it), CSV of what is shown, and **Remind** (a nudge to the person)
 *
 *   Bench & Deployed ▸ Training plans  → url /api/training-library/learners
 *                                        remind POST /api/training-library/learners/{id}/remind
 *   My Team ▸ Training                  → url /api/my-workspace/learning/team-overview
 *                                        remind POST /api/my-workspace/learning/team/{id}/remind
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle, BellRing, BookOpen, CheckCircle2, ClipboardCheck, Download, Eye, Hourglass, LayoutList,
  Library, RefreshCw, Search, TrendingDown, Users, X,
} from "lucide-react";
import { crmGet, crmPost, qs } from "../../api";
import { CrmLink } from "../../router";
import { CONTROL, Tile } from "../controlTower";
import { ErrorBox } from "../ui";
import { DecisionDialog, type DecisionSpec } from "../dialogKit";
import { useSessionState } from "../../lib/pageState";
import { useDataChanged } from "../../lib/useDataChanged";
import { fmtDateShort } from "../../../lib/datetime";
import {
  agoText, courseSummaries, daysSince, dueText, FLAG_LOOK, flagsOf, IDLE_DAYS, learnersCsv, scoreTone,
  SORT_LABELS, sortLearners, STATE_LOOK, whereText,
  type AttentionFlag, type LearnerCourse, type LearnerRow, type LearnerSort, type LearnerState,
} from "./learnerModel";
import { CourseHoverCard, CourseView, ModuleBar, ProgressRing, ScoreSpark, type HoverTarget } from "./LearnerCards";

export { scoreTone, STATE_LOOK, whereText } from "./learnerModel";
export type { LearnerCourse, LearnerRow, LearnerState, LearnerTest } from "./learnerModel";

type Meta = {
  counts: Record<LearnerState | "all", number>;
  summary: { people: number; tests: number; average: number | null };
  courses: { id: number; title: string }[];
};

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

const MAX_COURSES = 3;
const OPEN_DELAY = 140;
const CLOSE_DELAY = 200;

const REMIND_SPEC: DecisionSpec = {
  tone: "amber", icon: BellRing, eyebrow: "Training", title: "Remind to continue",
  intro: "Sends a reminder to the person's bell (and email, when employee emails are switched on) naming each course in progress, where they are and the due date.",
  reason: {
    label: "A note for them (optional)",
    placeholder: "e.g. Please finish the Android module by Friday",
    picks: ["Please finish this module by Friday.", "You have a test waiting — please take it today.",
      "Let me know if you are stuck anywhere.", "Please pick up where you left off this week."],
  },
  happens: [
    { icon: BellRing, text: "They get the reminder at once; pressing it again today sends nothing more." },
    { icon: BookOpen, text: "It links straight to My Workspace ▸ Training." },
  ],
  confirmLabel: "Send reminder", busyLabel: "Sending…",
};

export function LearnersOverview({ url, personHref, storageKey, emptyHint, remindUrl }: {
  url: string;
  /** Path of the person page, opened on a section ("training" | "tests"). */
  personHref: (employeeId: number, sec: "training" | "tests") => string;
  storageKey: string;
  emptyHint?: string;
  /** POST path for "Remind" (leave out to hide the button). */
  remindUrl?: (employeeId: number) => string;
}) {
  const [state, setState] = useSessionState<"" | LearnerState>(`${storageKey}.state`, "");
  const [courseId, setCourseId] = useSessionState<string>(`${storageKey}.course`, "");
  const [sort, setSort] = useSessionState<LearnerSort>(`${storageKey}.sort`, "attention");
  const [flag, setFlag] = useSessionState<"" | AttentionFlag>(`${storageKey}.flag`, "");
  const [view, setView] = useSessionState<"people" | "courses">(`${storageKey}.view`, "people");
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<LearnerRow[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [openAll, setOpenAll] = useState<Record<number, boolean>>({});
  const [remindFor, setRemindFor] = useState<LearnerRow | null>(null);
  const [flash, setFlash] = useState("");

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setBusy(true);
    setError("");
    try {
      const r = await crmGet<LearnerRow[]>(`${url}${qs({ search: q || undefined, state: state || undefined, course_id: courseId || undefined })}`);
      setRows(r.data);
      setMeta((r.meta || null) as unknown as Meta | null);
    } catch (e) { if (!quiet) setError((e as Error).message); }
    finally { if (!quiet) setBusy(false); }
  }, [url, q, state, courseId]);
  useEffect(() => { const t = setTimeout(() => void load(), q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  useDataChanged(() => void load(true), 60_000);
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(""), 5000); return () => clearTimeout(t); }, [flash]);

  /* ---------------- hover card */
  const [hover, setHover] = useState<HoverTarget | null>(null);
  const pinned = useRef(false);
  const openT = useRef<number | undefined>(undefined);
  const closeT = useRef<number | undefined>(undefined);
  const stopTimers = () => { window.clearTimeout(openT.current); window.clearTimeout(closeT.current); };
  const close = useCallback(() => {
    window.clearTimeout(openT.current); window.clearTimeout(closeT.current);
    pinned.current = false; setHover(null);
  }, []);
  const showSoon = (person: LearnerRow, course: LearnerCourse, el: HTMLElement) => {
    if (pinned.current) return;
    stopTimers();
    openT.current = window.setTimeout(() => setHover({ person, course, rect: el.getBoundingClientRect(), pinned: false }), OPEN_DELAY);
  };
  const hideSoon = () => {
    window.clearTimeout(openT.current);
    if (pinned.current) return;
    window.clearTimeout(closeT.current);
    closeT.current = window.setTimeout(() => setHover(null), CLOSE_DELAY);
  };
  const pin = (person: LearnerRow, course: LearnerCourse, el: HTMLElement) => {
    stopTimers();
    if (pinned.current && hover?.course.id === course.id) { close(); return; }
    pinned.current = true;
    setHover({ person, course, rect: el.getBoundingClientRect(), pinned: true });
  };
  useEffect(() => {
    if (!hover) return;
    const inside = (t: EventTarget | null) => t instanceof Element && !!t.closest("[data-course-card],[data-course-anchor]");
    const onDown = (e: MouseEvent) => { if (!inside(e.target)) close(); };
    const onScroll = (e: Event) => { if (!(e.target instanceof Element && e.target.closest("[data-course-card]"))) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [hover, close]);
  useEffect(() => () => { window.clearTimeout(openT.current); window.clearTimeout(closeT.current); }, []);

  /* ---------------- derived */
  const now = useMemo(() => new Date(), [rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const flagged = useMemo(() => {
    const m = new Map<number, AttentionFlag[]>();
    for (const r of rows || []) m.set(r.employee_id, flagsOf(r, now));
    return m;
  }, [rows, now]);
  const flagCounts = useMemo(() => {
    const out: Record<AttentionFlag, number> = { waiting: 0, low_score: 0, idle: 0 };
    for (const fl of flagged.values()) for (const f of fl) out[f] += 1;
    return out;
  }, [flagged]);
  const shown = useMemo(() => {
    const list = (rows || []).filter((r) => !flag || (flagged.get(r.employee_id) || []).includes(flag));
    return sortLearners(list, sort, now);
  }, [rows, flag, flagged, sort, now]);
  const courses = useMemo(() => courseSummaries(shown), [shown]);

  const exportCsv = () => {
    const blob = new Blob([learnersCsv(shown)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `training-overview-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };

  const c = meta?.counts;
  const pick = (s: "" | LearnerState) => setState(state === s ? "" : s);
  const anyFilter = !!(state || courseId || q || flag);
  const clearAll = () => { setState(""); setCourseId(""); setQ(""); setFlag(""); };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Tile label="People in training" value={c?.all ?? "—"} tone="brand" onClick={() => setState("")} active={!state} />
        <Tile label="In progress" value={c?.in_progress ?? "—"} tone="brand" onClick={() => pick("in_progress")} active={state === "in_progress"} />
        <Tile label="Not started" value={c?.not_started ?? "—"} tone="warning" onClick={() => pick("not_started")} active={state === "not_started"} />
        <Tile label="Overdue" value={c?.overdue ?? "—"} tone="danger" onClick={() => pick("overdue")} active={state === "overdue"} />
        <Tile label="Completed" value={c?.completed ?? "—"} tone="success" onClick={() => pick("completed")} active={state === "completed"} />
        <Tile label="Average test score" value={meta?.summary.average == null ? "—" : `${meta.summary.average}%`}
          sub={meta ? `${meta.summary.tests} test${meta.summary.tests === 1 ? "" : "s"} taken` : undefined} tone="success" />
      </div>

      {/* needs attention */}
      {rows && rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-card border border-subtle bg-surface-1 px-3 py-2 shadow-raised">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-muted">
            <AlertTriangle size={12} /> Needs attention
          </span>
          {(Object.keys(FLAG_LOOK) as AttentionFlag[]).map((f) => {
            const on = flag === f;
            const Icon = f === "waiting" ? Hourglass : f === "low_score" ? TrendingDown : AlertTriangle;
            return (
              <button key={f} type="button" title={FLAG_LOOK[f].hint} aria-pressed={on}
                disabled={!flagCounts[f] && !on} onClick={() => setFlag(on ? "" : f)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset transition-colors disabled:cursor-default disabled:opacity-45 ${
                  on ? "bg-amber-500 text-[#fff] ring-amber-500" : "bg-surface-1 text-secondary ring-subtle hover:bg-amber-50 hover:text-amber-800 dark:hover:bg-amber-500/10"}`}>
                <Icon size={12} /> {FLAG_LOOK[f].label}
                <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${on ? "bg-[#fff]/25" : "bg-surface-2"}`}>{flagCounts[f]}</span>
              </button>
            );
          })}
          <span className="ml-auto hidden items-center gap-1 text-[11px] text-muted md:inline-flex"><Eye size={12} /> Hover a course to see inside it</span>
        </div>
      )}

      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[220px] flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="text" className={`${CONTROL} w-full pl-8`} value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Person, Emp ID, designation or course" aria-label="Search people in training" />
        </label>
        <select className={`${CONTROL} min-w-[200px]`} value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Course">
          <option value="">All courses</option>
          {(meta?.courses || []).map((x) => <option key={x.id} value={String(x.id)}>{x.title}</option>)}
        </select>
        {view === "people" && (
          <select className={`${CONTROL} min-w-[200px]`} value={sort} onChange={(e) => setSort(e.target.value as LearnerSort)} aria-label="Sort">
            {(Object.keys(SORT_LABELS) as LearnerSort[]).map((k) => <option key={k} value={k}>{SORT_LABELS[k]}</option>)}
          </select>
        )}
        <div className="inline-flex overflow-hidden rounded-control ring-1 ring-inset ring-subtle" role="radiogroup" aria-label="View">
          {([["people", "People", Users], ["courses", "Courses", Library]] as const).map(([k, l, Icon]) => (
            <button key={k} type="button" role="radio" aria-checked={view === k} onClick={() => setView(k)}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold ${view === k ? "bg-brand-600 text-[#fff]" : "text-secondary hover:bg-surface-2"}`}>
              <Icon size={13} /> {l}
            </button>
          ))}
        </div>
        <button type="button" onClick={exportCsv} disabled={!shown.length} title="Download what is shown as CSV"
          className="inline-flex items-center gap-1 rounded-control px-3 py-1.5 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2 disabled:opacity-45">
          <Download size={13} /> CSV
        </button>
        <button type="button" onClick={() => void load()} aria-label="Refresh" title="Refresh"
          className="inline-flex items-center rounded-control p-2 text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">
          <RefreshCw size={13} className={busy ? "animate-spin" : ""} />
        </button>
        {anyFilter && (
          <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline" onClick={clearAll}>
            <X size={12} /> Clear filters
          </button>
        )}
      </div>

      {flash && (
        <div role="status" className="flex items-center gap-2 rounded-card bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200">
          <CheckCircle2 size={14} /> {flash}
        </div>
      )}

      {error && <ErrorBox error={error} onRetry={() => void load()} />}
      {!rows && !error && <SkeletonRows />}
      {rows && shown.length === 0 && (
        <div className="rounded-card border border-dashed border-subtle p-8 text-center text-sm text-muted">
          {anyFilter ? <>Nobody matches these filters. <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={clearAll}>Clear filters</button></>
            : (emptyHint || "Nobody has been given a course yet.")}
        </div>
      )}

      {rows && shown.length > 0 && view === "courses" && (
        <CourseView courses={courses} onPick={(id) => { setCourseId(String(id)); setView("people"); }} />
      )}

      {rows && shown.length > 0 && view === "people" && (
        <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
          <div className="hidden grid-cols-[minmax(210px,1.1fr)_minmax(300px,2.1fr)_minmax(190px,1fr)_auto] gap-4 border-b border-subtle bg-surface-2 px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-muted lg:grid">
            <div>Person</div>
            <div className="flex items-center gap-1">Courses · where they are <Eye size={11} className="opacity-70" /></div>
            <div>Tests</div><div className="text-right">Actions</div>
          </div>
          <ul className="divide-y divide-subtle">
            {shown.map((r) => {
              const look = STATE_LOOK[r.state];
              const showAll = !!openAll[r.employee_id];
              const list = showAll ? r.courses : r.courses.slice(0, MAX_COURSES);
              const last = r.tests.recent[0];
              const idle = daysSince(r.last_activity, now);
              const flags = flagged.get(r.employee_id) || [];
              return (
                <li key={r.employee_id} className="grid gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2/50 lg:grid-cols-[minmax(210px,1.1fr)_minmax(300px,2.1fr)_minmax(190px,1fr)_auto]">
                  {/* person */}
                  <CrmLink to={personHref(r.employee_id, "training")} className="group flex min-w-0 items-start gap-3">
                    <ProgressRing pct={r.percent} color={look.ring} size={46}>
                      <span className={`grid h-[34px] w-[34px] place-items-center rounded-full text-xs font-bold text-[#fff] ${look.bar}`}>{initials(r.name)}</span>
                    </ProgressRing>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-primary group-hover:underline">{r.name}</span>
                      <span className="block truncate text-xs text-muted">{[r.employee_code, r.designation].filter(Boolean).join(" · ") || "—"}</span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${look.chip}`}>{look.label}</span>
                        <span className="text-[11px] font-semibold tabular-nums text-secondary">{r.percent}%</span>
                      </span>
                      <span className={`mt-1 block text-[11px] ${idle != null && idle >= IDLE_DAYS && r.active ? "font-semibold text-amber-700 dark:text-amber-300" : "text-muted"}`}>
                        {r.last_activity ? `Active ${agoText(r.last_activity, now)}` : "No activity yet"}
                      </span>
                      {flags.includes("waiting") && (
                        <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] text-amber-700 dark:text-amber-300"><Hourglass size={10} /> waiting for a test</span>
                      )}
                    </span>
                  </CrmLink>

                  {/* courses */}
                  <div className="min-w-0 space-y-1.5">
                    {list.map((cs) => {
                      const isOpen = hover?.course.id === cs.id;
                      const due = cs.status === "Active" ? dueText(cs.due_date, now) : null;
                      return (
                        <div key={cs.id} data-course-anchor role="button" tabIndex={0}
                          aria-label={`${cs.title}: ${cs.percent}% — see inside`} aria-expanded={isOpen}
                          onMouseEnter={(e) => showSoon(r, cs, e.currentTarget)} onMouseLeave={hideSoon}
                          onFocus={(e) => { if (!pinned.current) { stopTimers(); setHover({ person: r, course: cs, rect: e.currentTarget.getBoundingClientRect(), pinned: false }); } }}
                          onBlur={hideSoon}
                          onClick={(e) => pin(r, cs, e.currentTarget)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pin(r, cs, e.currentTarget); } }}
                          className={`group/course min-w-0 cursor-pointer rounded-lg border px-2.5 py-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 ${
                            isOpen ? "border-brand-400 bg-brand-50/60 dark:border-brand-500 dark:bg-brand-500/10" : "border-transparent hover:border-subtle hover:bg-surface-2/70"}`}>
                          <div className="flex items-center gap-2 text-sm">
                            <BookOpen size={13} className="shrink-0 text-muted" />
                            <span className="truncate font-semibold text-primary" title={cs.title}>{cs.title}</span>
                            <Eye size={12} className="shrink-0 text-brand-500 opacity-0 transition-opacity group-hover/course:opacity-100" aria-hidden />
                            <span className="ml-auto shrink-0 text-xs font-bold tabular-nums text-secondary">{cs.percent}%</span>
                          </div>
                          <div className="mt-1.5">
                            <ModuleBar modules={cs.modules} fallbackPct={cs.percent}
                              tone={cs.status === "Completed" ? "bg-emerald-500" : cs.overdue ? "bg-rose-500" : "bg-sky-500"} />
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
                            <span>{cs.done}/{cs.total} modules · {cs.files_done}/{cs.files_total} files</span>
                            <span className="min-w-0 truncate" title={whereText(cs)}>· {whereText(cs)}</span>
                            {cs.waiting_test && <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300"><Hourglass size={11} /> test being prepared</span>}
                            {cs.overdue && <span className="inline-flex items-center gap-1 font-semibold text-rose-600"><AlertTriangle size={11} /> {due || "overdue"}</span>}
                            {!cs.overdue && due && <span>· {due.toLowerCase()}</span>}
                            {cs.average_score != null && <span className={`font-semibold ${scoreTone(cs.average_score)}`}>· avg {cs.average_score}%</span>}
                          </div>
                        </div>
                      );
                    })}
                    {r.courses.length > MAX_COURSES && (
                      <button type="button" className="px-2.5 text-xs font-semibold text-brand-600 hover:underline"
                        onClick={() => setOpenAll((m) => ({ ...m, [r.employee_id]: !showAll }))}>
                        {showAll ? "Show fewer" : `+${r.courses.length - MAX_COURSES} more course${r.courses.length - MAX_COURSES === 1 ? "" : "s"}`}
                      </button>
                    )}
                  </div>

                  {/* tests */}
                  <div className="min-w-0 text-sm">
                    {r.tests.taken === 0 ? (
                      <span className="text-xs text-muted">No test taken yet</span>
                    ) : (
                      <>
                        <div className="flex items-end gap-3">
                          <div>
                            <div className={`text-xl font-bold leading-none tabular-nums ${scoreTone(r.tests.average)}`}>{r.tests.average ?? "—"}%</div>
                            <div className="mt-0.5 text-[10.5px] text-muted">average · best {r.tests.best ?? "—"}%</div>
                          </div>
                          <ScoreSpark tests={r.tests.recent} />
                        </div>
                        <div className="mt-1 flex flex-wrap gap-x-2 text-[11px]">
                          <span className="text-secondary">{r.tests.taken} test{r.tests.taken === 1 ? "" : "s"}</span>
                          <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-300"><CheckCircle2 size={11} /> {r.tests.passed} passed</span>
                          {r.tests.not_passed > 0 && <span className="text-rose-600 dark:text-rose-300">{r.tests.not_passed} not passed</span>}
                        </div>
                        {last && (
                          <div className="mt-1 truncate text-[11px] text-muted" title={`${last.course} · ${last.module} · ${last.test}`}>
                            Last: {last.test} · <span className={`font-semibold ${scoreTone(last.score)}`}>{last.score ?? "—"}%</span>
                            {last.at ? ` · ${fmtDateShort(last.at)}` : ""}
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* actions */}
                  <div className="flex flex-wrap items-start gap-2 lg:flex-col lg:items-stretch">
                    <CrmLink to={personHref(r.employee_id, "training")}
                      className="inline-flex items-center justify-center gap-1 rounded-control bg-brand-600 px-3 py-1.5 text-xs font-semibold text-[#fff] hover:bg-brand-700">
                      <BookOpen size={13} /> Courses
                    </CrmLink>
                    <CrmLink to={personHref(r.employee_id, "tests")}
                      className="inline-flex items-center justify-center gap-1 rounded-control px-3 py-1.5 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">
                      <ClipboardCheck size={13} /> Test results
                    </CrmLink>
                    {remindUrl && r.active > 0 && (
                      <button type="button" onClick={() => setRemindFor(r)}
                        title={r.has_login === false ? "No login linked — the reminder reaches them only by email, if employee emails are on" : "Send them a reminder to continue"}
                        className="inline-flex items-center justify-center gap-1 rounded-control px-3 py-1.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-200 hover:bg-amber-50 dark:text-amber-300 dark:ring-amber-500/40 dark:hover:bg-amber-500/10">
                        <BellRing size={13} /> Remind
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center gap-2 border-t border-subtle bg-surface-2 px-4 py-2 text-[11px] text-muted">
            <LayoutList size={12} /> {shown.length} {shown.length === 1 ? "person" : "people"} shown
            <span className="ml-auto hidden md:inline">Each bar segment is a module · green done · blue on it now · grey not reached · red late</span>
          </div>
        </div>
      )}

      {hover && (
        <CourseHoverCard target={hover} personHref={personHref}
          onEnter={() => window.clearTimeout(closeT.current)} onLeave={hideSoon} onClose={close} />
      )}

      {remindFor && remindUrl && (
        <DecisionDialog spec={REMIND_SPEC}
          person={{ name: remindFor.name, meta: remindFor.courses.filter((x) => x.status === "Active").map((x) => `${x.title} ${x.percent}%`).join(" · ") }}
          notice={remindFor.has_login === false
            ? <span>{remindFor.name} has no login linked — the reminder reaches them only by email, and only when employee emails are switched on.</span>
            : undefined}
          onClose={() => setRemindFor(null)}
          onConfirm={async (note) => {
            const r = await crmPost<{ message: string }>(remindUrl(remindFor.employee_id), { note: note || undefined });
            setFlash(r.message || `Reminder sent to ${remindFor.name}.`);
            setRemindFor(null);
          }} />
      )}
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised" aria-label="Loading">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex animate-pulse items-center gap-4 border-b border-subtle px-4 py-4 last:border-0">
          <span className="h-11 w-11 rounded-full bg-surface-2" />
          <span className="h-3 w-40 rounded bg-surface-2" />
          <span className="h-2 flex-1 rounded bg-surface-2" />
          <span className="h-3 w-20 rounded bg-surface-2" />
        </div>
      ))}
    </div>
  );
}
