/**
 * The Home of an employee-only login (Employee, + Interviewer) — 25 Nov 2026,
 * redesigned 11 Dec 2026 to mock-up 1 ("Home").
 *
 * About the person, never the company: a hero with the day, a greeting, how long
 * they have been with Karnex and three rings (days logged this week · resume ·
 * modules of the course they are on) with one clear action each; "Do next" — the
 * three things that move them forward, in order; "My AI interview scores" as a
 * small bar chart; then Learning · Positions that fit you · Interviews I take
 * (Interviewer only) · My team (reporting managers).
 *
 * Data: `/api/my-workspace` (own record), `/api/my-workspace/home` (figures),
 * `/api/my-workspace/interviews`, `/api/my-workspace/learning`,
 * `/api/my-workspace/opportunities`, `/api/my-workspace/team` (managers),
 * `/api/my-interviews` (panel).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, FileText, NotebookPen, Play, Sparkles, Target, Users } from "lucide-react";
import { crmGet } from "../../api";
import { useMe } from "../../CrmApp";
import { crmTabVisibleFromMe } from "../../useAccess";
import { crmNavigate } from "../../router";
import { ErrorBox } from "../../components/ui";
import type { Home, InterviewRow, Role } from "../../components/workspace/EmployeePortal";
import type { Assignment } from "../../components/training/LearningParts";
import type { Activity, Person, Task } from "../../components/bench/BenchParts";
import type { MyRound } from "../MyInterviews";
import { MyMentorCard, MyReadinessCard } from "../../components/workspace/ReadinessMentor";
import { fmtDateTime12 } from "../../../lib/datetime";
import {
  HERO_BG, HeroOrbit, NotLinked, Ring, ScoreRing, firstName, karnexLine, scoredInterviews, topicAverages, topicOf,
} from "../employee/parts";
import { ScoreAreaChart } from "../employee/extras";

type Data = Person & { resume: { percent: number; missing: string[]; saved: boolean; updated_at: string | null } };
type Meta = { linked: boolean; message?: string; today: string; back_days: number; earliest: string; is_manager?: boolean };
type TeamCounts = { team: number; direct: number; deployed: number; bench: number; not_logged_today: number; tasks_open: number; tasks_overdue: number };

/** The working days of the week holding `today` (Mon–Fri), each logged or not. PURE. */
export function weekDays(activity: Pick<Activity, "date">[], today: string): { date: string; label: string; state: "done" | "missed" | "today" | "ahead" }[] {
  const have = new Set(activity.map((a) => a.date));
  const base = new Date(`${today}T00:00:00`);
  if (Number.isNaN(base.getTime())) return [];
  const dow = (base.getDay() + 6) % 7;                  // Monday = 0
  const monday = new Date(base);
  monday.setDate(base.getDate() - dow);
  const p = (x: number) => String(x).padStart(2, "0");
  const out: { date: string; label: string; state: "done" | "missed" | "today" | "ahead" }[] = [];
  for (let i = 0; i < 5; i += 1) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    const label = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });
    const state = have.has(key) ? "done" : key === today ? "today" : key > today ? "ahead" : "missed";
    out.push({ date: key, label, state });
  }
  return out;
}

/** Open tasks first by overdue, then due date, then priority. PURE. */
export function tasksToShow(tasks: Task[], n = 5): Task[] {
  const rank = { High: 0, Medium: 1, Low: 2 } as const;
  return tasks
    .filter((t) => t.status === "Open" || t.status === "In_Progress")
    .sort((a, b) => Number(b.overdue) - Number(a.overdue)
      || (a.due_date || "9999").localeCompare(b.due_date || "9999")
      || rank[a.priority] - rank[b.priority])
    .slice(0, n);
}

/** Consecutive working days logged, counting back from today (or yesterday when today is not yet logged). PURE. */
export function logStreak(activity: Pick<Activity, "date">[], today: string): number {
  const have = new Set(activity.map((a) => a.date));
  const d = new Date(`${today}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 0;
  const key = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  if (!have.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  for (let i = 0; i < 90; i += 1) {
    const wd = d.getDay();
    if (wd === 0 || wd === 6) { d.setDate(d.getDate() - 1); continue; }
    if (!have.has(key(d))) break;
    n += 1;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

const card = "emp-card rounded-2xl border border-subtle bg-surface-1 p-5 shadow-raised transition-shadow duration-200 hover:shadow-overlay";

function HeroBtn({ icon: Icon, label, onClick, solid }: { icon: LucideIcon; label: string; onClick: () => void; solid?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={solid
        ? "inline-flex items-center gap-1.5 rounded-control bg-[#fff] px-4 py-2 text-sm font-bold text-[#312e81] shadow-raised hover:bg-[#eef2ff]"
        : "inline-flex items-center gap-1.5 rounded-control bg-[#fff]/20 px-4 py-2 text-sm font-bold text-[#fff] hover:bg-[#fff]/30"}>
      <Icon size={15} aria-hidden /> {label}
    </button>
  );
}

/** What the scores card shows before the first AI interview (11 Dec 2026). */
const EMPTY_BARS = [42, 58, 50, 66, 55, 72, 61, 78, 68, 84, 74, 64];
function ScoresEmpty() {
  return (
    <div className="mt-4">
      <div className="relative">
        <div aria-hidden className="flex h-28 items-end gap-1.5 opacity-40">
          {EMPTY_BARS.map((h, i) => <span key={i} className="flex-1 rounded-t-md bg-surface-2" style={{ height: `${h}%` }} />)}
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="rounded-full border border-subtle bg-surface-1 px-4 py-1.5 text-sm font-semibold text-secondary shadow-raised">Your scores will show here</span>
        </div>
      </div>
      <ol className="mt-5 grid gap-3 text-sm sm:grid-cols-3">
        {[
          ["1", "Take an AI interview", "RMG or your manager sends the link by email"],
          ["2", "Every question is scored", "What you got right, what you missed"],
          ["3", "Watch your scores grow", "Topic by topic, under Reports & tests"],
        ].map(([n, t, d]) => (
          <li key={n} className="flex gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">{n}</span>
            <span><span className="block font-semibold text-primary">{t}</span><span className="block text-xs text-muted">{d}</span></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

type DoItem = { key: string; icon: LucideIcon; tone: string; title: string; sub: string; btn: string; primary: boolean; go: () => void };

export function EmployeeDashboard({ roles }: { roles: string[] }) {
  const me = useMe();
  const [data, setData] = useState<Data | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [home, setHome] = useState<Home | null>(null);
  const [ivs, setIvs] = useState<InterviewRow[]>([]);
  const [courses, setCourses] = useState<Assignment[]>([]);
  const [roles2, setRoles2] = useState<Role[]>([]);
  const [rounds, setRounds] = useState<MyRound[]>([]);
  const [team, setTeam] = useState<TeamCounts | null>(null);
  const [error, setError] = useState("");
  // On the interview panel = the same permission the sidebar's "Interviews I take" follows (11 Dec 2026).
  const isInterviewer = roles.some((r) => String(r).toLowerCase() === "interviewer")
    || crmTabVisibleFromMe(me, "my-interviews", false, false);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<Data | null>("/api/my-workspace");
      setData(r.data);
      const m = (r.meta || {}) as unknown as Meta;
      setMeta(m);
      if (r.data) {
        // Each side panel reads on its own — one that fails leaves its panel quiet, never the page.
        void crmGet<Home>("/api/my-workspace/home").then((h) => setHome(h.data)).catch(() => setHome(null));
        void crmGet<InterviewRow[]>("/api/my-workspace/interviews").then((x) => setIvs(x.data || [])).catch(() => setIvs([]));
        void crmGet<Assignment[]>("/api/my-workspace/learning").then((x) => setCourses(x.data || [])).catch(() => setCourses([]));
        void crmGet<{ roles: Role[] }>("/api/my-workspace/opportunities").then((x) => setRoles2(x.data?.roles || [])).catch(() => setRoles2([]));
        if (m.is_manager || me.manages_people) {
          void crmGet<{ counts: TeamCounts }>("/api/my-workspace/team").then((t) => setTeam(t.data.counts)).catch(() => setTeam(null));
        }
      }
      if (isInterviewer) {
        void crmGet<MyRound[]>("/api/my-interviews?scope=all").then((x) => setRounds(x.data || [])).catch(() => setRounds([]));
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [me.manages_people, isInterviewer]);
  useEffect(() => { void load(); }, [load]);

  const week = useMemo(() => (data && meta ? weekDays(data.activity, meta.today) : []), [data, meta]);
  const scored = useMemo(() => scoredInterviews(ivs).sort((a, b) => String(a.when || "").localeCompare(String(b.when || ""))), [ivs]);
  const topics = useMemo(() => topicAverages(ivs), [ivs]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!meta) return <div className="h-48 animate-pulse rounded-card bg-surface-2" aria-busy="true" />;
  if (!meta.linked || !data) return <NotLinked message={meta.message} />;

  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  const loggedToday = data.activity.some((a) => a.date === meta.today);
  const working = week.filter((d) => d.state !== "ahead").length;
  const logged = week.filter((d) => d.state === "done").length;
  const missed = week.filter((d) => d.state === "missed").length;
  const resumePct = data.resume.percent;
  const active = courses.filter((c) => c.status === "Active");
  const course = active[0] || null;
  const latest = scored[scored.length - 1] || null;
  const best = scored.reduce<InterviewRow | null>((m, r) => (!m || Number(r.overall) > Number(m.overall) ? r : m), null);
  const strongest = topics.filter((t) => t.avg >= 75).slice(0, 2).map((t) => t.topic);
  const workOn = topics.filter((t) => t.avg < 65).slice(-2).map((t) => t.topic);
  const fits = roles2.filter((r) => Number(r.fit.score) > 0 && !r.applied).sort((a, b) => Number(b.fit.score) - Number(a.fit.score)).slice(0, 3);
  const overdueTasks = data.tasks.filter((t: Task) => (t.status === "Open" || t.status === "In_Progress") && t.overdue);
  const due = rounds.filter((r) => r.phase === "pending");
  const upcoming = rounds.filter((r) => r.phase === "upcoming").sort((a, b) => String(a.scheduled_at || "").localeCompare(String(b.scheduled_at || "")));
  const designationLine = [data.designation, karnexLine(data)].filter(Boolean).join(" · ");

  // "Do next" — what moves them forward, in this order; three at most.
  const todo: DoItem[] = [];
  if (!loggedToday) {
    todo.push({ key: "log", icon: NotebookPen, tone: "bg-rose-50 text-rose-600 dark:bg-rose-900/30", title: "Log what you did today",
      sub: missed ? `Missed ${missed} day${missed > 1 ? "s" : ""} this week — your week shows ${logged} of ${working} days` : `Your week shows ${logged} of ${working} days`,
      btn: "Log now", primary: true, go: () => crmNavigate("my-work") });
  }
  if (due.length) {
    todo.push({ key: "fb", icon: Users, tone: "bg-rose-50 text-rose-600 dark:bg-rose-900/30", title: `Feedback due — ${due[0]!.candidate.name}`,
      sub: `${due[0]!.round_label}${due.length > 1 ? ` · and ${due.length - 1} more` : ""}`, btn: "Give feedback", primary: true,
      go: () => crmNavigate(`my-interviews?scope=pending&focus=${due[0]!.id}`) });
  }
  if (course?.current) {
    const cur = course.current;
    todo.push({ key: "course", icon: Play, tone: "bg-sky-50 text-sky-600 dark:bg-sky-900/30",
      title: `${course.title} — ${cur.title}`,
      sub: `${course.done} of ${course.total} modules done${course.due_date ? ` · due ${new Date(course.due_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}`,
      btn: "Continue", primary: true, go: () => crmNavigate("my-learning") });
  }
  if (overdueTasks.length) {
    todo.push({ key: "tasks", icon: Target, tone: "bg-amber-50 text-amber-600 dark:bg-amber-900/30",
      title: `${overdueTasks.length} task${overdueTasks.length > 1 ? "s are" : " is"} past the due date`, sub: overdueTasks[0]!.title,
      btn: "Open tasks", primary: false, go: () => crmNavigate("my-work?tab=tasks") });
  }
  if (resumePct < 80) {
    todo.push({ key: "resume", icon: FileText, tone: "bg-amber-50 text-amber-600 dark:bg-amber-900/30", title: `Your resume is ${resumePct}% ready`,
      sub: data.resume.missing?.length ? `Add ${data.resume.missing.slice(0, 2).join(" and ").toLowerCase()}` : "It is what you apply with",
      btn: "Finish", primary: false, go: () => crmNavigate("my-profile?tab=resume") });
  }
  if (home?.interviews_upcoming) {
    todo.push({ key: "ai", icon: Sparkles, tone: "bg-violet-50 text-violet-600 dark:bg-violet-900/30",
      title: `${home.interviews_upcoming} AI interview invite${home.interviews_upcoming > 1 ? "s" : ""} waiting`, sub: "Check your email for the link",
      btn: "See reports", primary: false, go: () => crmNavigate("my-reports") });
  }
  if (team?.not_logged_today) {
    todo.push({ key: "team", icon: Users, tone: "bg-violet-50 text-violet-600 dark:bg-violet-900/30",
      title: `${team.not_logged_today} of your team ${team.not_logged_today > 1 ? "have" : "has"} not logged today`, sub: `${team.team} people report to you`,
      btn: "My team", primary: false, go: () => crmNavigate("my-team") });
  }
  const doNext = todo.slice(0, 3);
  const showLearning = active.length > 0;
  const lowerCols = [showLearning, true, isInterviewer, !!team].filter(Boolean).length;
  const lowerGrid = lowerCols >= 4 ? "lg:grid-cols-2 2xl:grid-cols-4" : lowerCols === 3 ? "lg:grid-cols-2 xl:grid-cols-3" : "lg:grid-cols-2";

  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {/* ---------- hero ---------- */}
      <header className="emp-hero relative overflow-hidden rounded-[22px] p-6 text-[#fff] shadow-[0_22px_50px_-26px_rgba(67,56,202,.7)] sm:p-8" style={{ background: HERO_BG.indigo }}>
        <HeroOrbit />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#fff]/80">{today}</p>
            <h1 className="mt-1 font-sans text-3xl font-bold leading-tight tracking-tight sm:text-[2.5rem]">{greeting()}, {firstName(data.name)} 👋</h1>
            {designationLine && <p className="mt-1.5 text-sm text-[#fff]/90 sm:text-base">{designationLine}</p>}
            <div className="mt-5 flex flex-wrap gap-2.5">
              <HeroBtn icon={NotebookPen} label={loggedToday ? "Update today's log" : "Log today's work"} onClick={() => crmNavigate("my-work")} solid />
              {course && <HeroBtn icon={Play} label={`Continue ${course.title}`} onClick={() => crmNavigate("my-learning")} />}
              {latest && <HeroBtn icon={Target} label="My latest report" onClick={() => crmNavigate("my-reports")} />}
            </div>
          </div>
          <div className="flex gap-5 rounded-2xl bg-[#fff]/10 px-6 py-4 ring-1 ring-inset ring-[#fff]/20 backdrop-blur-sm">
            <div className="text-center">
              <Ring pct={working ? (logged / working) * 100 : 0} size={88} stroke={8} color="#34d399" track="rgba(255,255,255,.2)" label={`${logged}/${working || 5}`} labelClass="text-lg text-[#fff]" />
              <div className="mt-1 text-xs font-semibold text-[#fff]/85">Days logged</div>
            </div>
            <div className="text-center">
              <Ring pct={resumePct} size={88} stroke={8} color="#fbbf24" track="rgba(255,255,255,.2)" labelClass="text-lg text-[#fff]" />
              <div className="mt-1 text-xs font-semibold text-[#fff]/85">Resume</div>
            </div>
            {course && (
              <div className="text-center">
                <Ring pct={course.total ? (course.done / course.total) * 100 : 0} size={88} stroke={8} color="#60a5fa" track="rgba(255,255,255,.2)" label={`${course.done}/${course.total}`} labelClass="text-lg text-[#fff]" />
                <div className="mt-1 max-w-[7rem] truncate text-xs font-semibold text-[#fff]/85" title={course.title}>{course.title} modules</div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ---------- do next + scores ---------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <section className={card}>
          <h2 className="text-lg font-bold text-primary">Do next</h2>
          <p className="text-sm text-muted">{doNext.length ? "The things that move you forward — in this order" : "You are all caught up for today"}</p>
          <ul className="mt-4 space-y-3">
            {doNext.map((t) => (
              <li key={t.key} className="flex items-center gap-4 rounded-card border border-subtle p-3.5">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${t.tone}`}><t.icon size={20} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-bold text-primary">{t.title}</div>
                  <div className="truncate text-sm text-muted">{t.sub}</div>
                </div>
                <button type="button" onClick={t.go}
                  className={t.primary
                    ? "shrink-0 rounded-control bg-brand-600 px-4 py-2 text-sm font-bold text-white shadow-raised hover:bg-brand-700"
                    : "shrink-0 rounded-control border border-subtle bg-surface-1 px-4 py-2 text-sm font-bold text-primary hover:bg-surface-2"}>
                  {t.btn}
                </button>
              </li>
            ))}
            {!doNext.length && <li className="rounded-card border border-dashed border-subtle p-6 text-center text-sm text-muted">Nothing waiting on you. Have a look at the positions that fit you below.</li>}
          </ul>
        </section>

        <section className={card}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-primary">My AI interview scores</h2>
              <p className="text-sm text-muted">{scored.length ? `${scored.length} interview${scored.length > 1 ? "s" : ""}` : "No AI interview yet"}</p>
            </div>
            {best && <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">Best {Number(best.overall).toFixed(1)}%</span>}
          </div>
          {scored.length > 0 ? (
            <>
              <ScoreAreaChart values={scored.slice(-12).map((r) => Number(r.overall))}
                labels={scored.slice(-12).map((r) => (r.when ? new Date(r.when).toLocaleDateString("en-IN", { month: "short" }) : ""))} />
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div><div className="text-muted">Latest · {latest ? topicOf(latest.title) : ""}</div><div className="text-2xl font-extrabold text-primary">{latest ? `${Number(latest.overall).toFixed(1)}%` : "—"}</div></div>
                <div><div className="text-muted">Strongest</div><div className="font-bold text-primary">{strongest.join(" · ") || "—"}</div></div>
                <div><div className="text-muted">Work on</div><div className="font-bold text-amber-600 dark:text-amber-400">{workOn.join(" · ") || "—"}</div></div>
              </div>
              <button type="button" onClick={() => crmNavigate("my-reports")}
                className="mt-4 inline-flex items-center gap-1.5 rounded-control border border-subtle px-4 py-2 text-sm font-bold text-primary hover:bg-surface-2">
                Open all reports <ArrowRight size={14} />
              </button>
            </>
          ) : <ScoresEmpty />}
        </section>
      </div>

      {/* ---------- ready for a project + my mentor (11 Dec 2026) ---------- */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <MyReadinessCard />
        <MyMentorCard />
      </div>

      {/* ---------- learning · positions · interviews · team ---------- */}
      <div className={`grid gap-5 ${lowerGrid}`}>
        {showLearning && (
          <section className={card}>
            <h2 className="text-lg font-bold text-primary">Learning</h2>
            <p className="text-sm text-muted">{course?.assigned_by_name ? `Given by ${course.assigned_by_name}` : "Courses given to you"}{course?.due_date ? ` · due ${new Date(course.due_date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}</p>
            <ul className="mt-4 space-y-4">
              {active.slice(0, 3).map((c) => (
                <li key={c.id}>
                  <div className="flex items-baseline justify-between gap-2"><span className="font-bold text-primary">{c.title}</span><span className="text-sm text-muted">{c.done ? `${Math.round(c.percent)}%` : "Not started"}</span></div>
                  <div className="mt-1.5 h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full bg-brand-600" style={{ width: `${Math.max(0, Math.min(100, c.percent))}%` }} /></div>
                  {c.current && <div className="mt-1 text-xs text-muted">On: {c.current.title}</div>}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => crmNavigate("my-learning")} className="mt-4 text-sm font-semibold text-brand-600 hover:underline">Open learning</button>
          </section>
        )}

        <section className={card}>
          <h2 className="text-lg font-bold text-primary">Positions that fit you</h2>
          <p className="text-sm text-muted">Matched on your skills</p>
          <ul className="mt-4 space-y-3">
            {fits.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => crmNavigate(`requirements/${r.id}`)} className="flex w-full items-center gap-3 text-left">
                  <ScoreRing value={r.fit.score} size={52} />
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-primary">{r.title}</span>
                    <span className="block truncate text-sm text-muted">{[r.location, r.work_mode || r.experience].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              </li>
            ))}
            {!fits.length && (
              <li className="rounded-card border border-dashed border-subtle p-4 text-sm text-muted">
                No open position matches your skills yet.
                <button type="button" onClick={() => crmNavigate("my-profile?tab=skills")} className="mt-2 block font-semibold text-brand-600 hover:underline">Add your skills to see matches</button>
              </li>
            )}
          </ul>
          <button type="button" onClick={() => crmNavigate("opportunities")} className="mt-4 text-sm font-semibold text-brand-600 hover:underline">All open positions</button>
        </section>

        {isInterviewer && (
          <section className={card}>
            <h2 className="text-lg font-bold text-primary">Interviews I take</h2>
            <p className="text-sm text-muted">You are on the panel</p>
            <ul className="mt-4 space-y-2.5">
              {due.slice(0, 2).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => crmNavigate(`my-interviews?scope=pending&focus=${r.id}`)}
                    className="block w-full rounded-control border-l-4 border-rose-500 bg-rose-50 px-3 py-2 text-left dark:bg-rose-900/20">
                    <div className="text-sm text-primary"><b>Feedback due</b> · {r.candidate.name} · {r.round_label}</div>
                    <div className="text-xs text-muted">{r.scheduled_at ? fmtDateTime12(r.scheduled_at, r.raw_when || "") : r.raw_when}</div>
                  </button>
                </li>
              ))}
              {upcoming.slice(0, 2).map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => crmNavigate(`my-interviews?scope=upcoming&focus=${r.id}`)}
                    className="block w-full rounded-control border-l-4 border-brand-600 bg-brand-50 px-3 py-2 text-left dark:bg-brand-900/20">
                    <div className="text-sm text-primary"><b>{r.scheduled_at ? fmtDateTime12(r.scheduled_at, r.raw_when || "") : r.raw_when || "Time not set"}</b> · {r.candidate.name} · {r.round_label}</div>
                    <div className="text-xs text-muted">{r.meeting_link ? "Meeting link ready" : "No meeting link yet"}</div>
                  </button>
                </li>
              ))}
              {!due.length && !upcoming.length && <li className="text-sm text-muted">No interview waiting on you.</li>}
            </ul>
            <button type="button" onClick={() => crmNavigate("my-interviews")} className="mt-4 text-sm font-semibold text-brand-600 hover:underline">Open my interviews</button>
          </section>
        )}

        {team && (
          <section className={card}>
            <h2 className="text-lg font-bold text-primary">My team</h2>
            <p className="text-sm text-muted">{team.team} people report to you</p>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><div className="text-2xl font-extrabold text-primary">{team.team - team.not_logged_today}</div><div className="text-muted">logged today</div></div>
              <div><div className="text-2xl font-extrabold text-primary">{team.tasks_open}</div><div className="text-muted">open tasks</div></div>
              <div><div className={`text-2xl font-extrabold ${team.tasks_overdue ? "text-rose-600" : "text-primary"}`}>{team.tasks_overdue}</div><div className="text-muted">overdue</div></div>
              <div><div className="text-2xl font-extrabold text-primary">{team.deployed}</div><div className="text-muted">on a project</div></div>
            </div>
            <button type="button" onClick={() => crmNavigate("my-team")} className="mt-4 text-sm font-semibold text-brand-600 hover:underline">Open my team</button>
          </section>
        )}
      </div>
    </div>
  );
}
