/**
 * The Dashboard of an employee-only login (Employee, + Interviewer) — 25 Nov 2026,
 * redesigned 27 Nov 2026 (user: "looks very dicey — make it attractive").
 *
 * About the person, never the company: a hero with the day, their standing
 * (project / between projects) and a "today" card (log, resume, tasks) with one
 * clear action; a progress strip (this week's log, resume, tasks, applications);
 * colourful tiles; next steps · positions that fit · tasks · recent log in two
 * columns; a My team snapshot for a reporting manager; and, for an Interviewer,
 * the interviews they are taking (`PanelDashboard`).
 *
 * Data: `/api/my-workspace` (own record), `/api/my-workspace/home` (figures),
 * `/api/my-workspace/team` (managers only), `/api/my-interviews` (panel).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, Award, Briefcase, CalendarCheck2, CheckCircle2, CircleDashed, ClipboardList, FileText, GraduationCap,
  HeartHandshake, History, ListChecks, NotebookPen, RefreshCw, Send, Sparkles, Target, UserCheck, Users, Video,
} from "lucide-react";
import { crmGet } from "../../api";
import { useMe } from "../../CrmApp";
import { crmNavigate } from "../../router";
import { ErrorBox } from "../../components/ui";
import { ScoreIndicator } from "../../components/ScoreIndicator";
import type { Home } from "../../components/workspace/EmployeePortal";
import {
  BenchCard as Card, TASK_STATUS_WORDS, chip, daysText, standingOf, type Activity, type Person, type Task,
} from "../../components/bench/BenchParts";
import { PanelDashboard } from "./PanelDashboard";
import { fmtDateShort } from "../../../lib/datetime";

type Data = Person & { resume: { percent: number; missing: string[]; saved: boolean; updated_at: string | null } };
type Meta = { linked: boolean; message?: string; today: string; back_days: number; earliest: string; is_manager?: boolean };
type TeamCounts = { team: number; direct: number; deployed: number; bench: number; not_logged_today: number; tasks_open: number; tasks_overdue: number };

const go = (sec: string) => crmNavigate(sec === "opportunities" ? "opportunities" : sec === "referrals" ? "refer-a-friend" : `my-workspace?tab=${sec}`);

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

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function HeroAction({ icon: Icon, label, onClick, solid }: { icon: LucideIcon; label: string; onClick: () => void; solid?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition ${
        solid ? "bg-[#fff] text-[#312e81] shadow-raised hover:bg-[#eef2ff]" : "bg-[#fff]/12 text-[#fff] ring-1 ring-[#fff]/25 hover:bg-[#fff]/22"}`}>
      <Icon size={14} aria-hidden /> {label}
    </button>
  );
}

/** A small ring with a percentage inside. */
function Ring({ pct, size = 56, stroke = 6, color = "#34d399", track = "rgba(255,255,255,.2)", label }: {
  pct: number; size?: number; stroke?: number; color?: string; track?: string; label?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct));
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <span className="absolute text-[11px] font-bold">{label ?? `${Math.round(v)}%`}</span>
    </span>
  );
}

const WEEK_LOOK = {
  done: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200",
  missed: "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200",
  today: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-200",
  ahead: "border-subtle bg-surface-2 text-muted",
} as const;
const WEEK_WORD = { done: "Logged", missed: "Missed", today: "Log today", ahead: "—" } as const;

function Tile({ icon: Icon, label, value, sub, tone, onClick }: { icon: LucideIcon; label: string; value: React.ReactNode; sub: string; tone: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="group relative overflow-hidden rounded-card border border-subtle bg-surface-1 p-4 text-left shadow-raised transition hover:-translate-y-0.5 hover:shadow-overlay">
      <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${tone}`} aria-hidden />
      <span className="flex items-center gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-gradient-to-br text-[#fff] shadow-raised ${tone}`}><Icon size={20} /></span>
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{label}</span>
          <span className="block truncate text-xl font-bold leading-tight text-primary">{value}</span>
          <span className="block truncate text-[11px] text-muted">{sub}</span>
        </span>
      </span>
    </button>
  );
}

export function EmployeeDashboard({ roles }: { roles: string[] }) {
  const me = useMe();
  const [data, setData] = useState<Data | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [home, setHome] = useState<Home | null>(null);
  const [team, setTeam] = useState<TeamCounts | null>(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<Data | null>("/api/my-workspace");
      setData(r.data);
      const m = (r.meta || {}) as unknown as Meta;
      setMeta(m);
      if (r.data) {
        void crmGet<Home>("/api/my-workspace/home").then((h) => setHome(h.data)).catch(() => setHome(null));
        if (m.is_manager || me.manages_people) {
          void crmGet<{ counts: TeamCounts }>("/api/my-workspace/team").then((t) => setTeam(t.data.counts)).catch(() => setTeam(null));
        }
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, [me.manages_people]);
  useEffect(() => { void load(); }, [load, tick]);

  const isInterviewer = roles.some((r) => String(r).toLowerCase() === "interviewer");
  const week = useMemo(() => (data && meta ? weekDays(data.activity, meta.today) : []), [data, meta]);
  const tasks = useMemo(() => (data ? tasksToShow(data.tasks) : []), [data]);
  const streak = useMemo(() => (data && meta ? logStreak(data.activity, meta.today) : 0), [data, meta]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!meta) return <div className="h-48 animate-pulse rounded-card bg-surface-2" aria-busy="true" />;
  if (!meta.linked || !data) {
    return (
      <div className="space-y-5">
        <div className="mx-auto mt-6 max-w-xl rounded-card border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-100">
          <h2 className="mb-2 text-base font-bold">Your dashboard is not ready yet</h2>
          <p>{meta.message || "Your login is not linked to an Employees record. Ask HR / Admin to add you to Employees with this login's email."}</p>
        </div>
        {isInterviewer && <PanelDashboard />}
      </div>
    );
  }

  const first = data.name.split(" ")[0] || data.name;
  const onProject = data.status === "Deployed" && data.current.length > 0;
  const standing = standingOf(data);
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const loggedToday = data.activity.some((a) => a.date === meta.today);
  const missed = week.filter((d) => d.state === "missed").length;
  const workingSoFar = week.filter((d) => d.state !== "ahead").length;
  const loggedThisWeek = week.filter((d) => d.state === "done").length;
  const openTasks = data.tasks.filter((t) => t.status === "Open" || t.status === "In_Progress");
  const overdue = openTasks.filter((t) => t.overdue).length;
  const recent = data.activity.slice(0, 4);
  const resumePct = data.resume.percent;
  const todo: { text: string; sec: string; icon: LucideIcon; tone: string }[] = [];
  if (!loggedToday) todo.push({ text: "Log what you worked on today", sec: "today", icon: CalendarCheck2, tone: "text-amber-500" });
  if (overdue) todo.push({ text: `${overdue} task${overdue > 1 ? "s are" : " is"} past the due date`, sec: "tasks", icon: ClipboardList, tone: "text-rose-500" });
  if (resumePct < 70) todo.push({ text: `Finish your resume (${resumePct}% done) — it is what you apply with`, sec: "resume", icon: FileText, tone: "text-sky-500" });
  if (home?.roles_good_fit) todo.push({ text: `${home.roles_good_fit} open position${home.roles_good_fit > 1 ? "s fit" : " fits"} your skills`, sec: "opportunities", icon: Target, tone: "text-emerald-500" });
  if (home?.interviews_upcoming) todo.push({ text: `${home.interviews_upcoming} AI interview invite${home.interviews_upcoming > 1 ? "s" : ""} waiting — check your email`, sec: "interviews", icon: Sparkles, tone: "text-fuchsia-500" });
  if (team && team.not_logged_today) todo.push({ text: `${team.not_logged_today} of your team ${team.not_logged_today > 1 ? "have" : "has"} not logged today`, sec: "team", icon: Users, tone: "text-violet-500" });

  return (
    <div className="space-y-5">
      {/* ---------- hero: the person + today ---------- */}
      <header className="relative overflow-hidden rounded-card bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#4c1d95] p-5 text-[#fff] shadow-overlay sm:p-6">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-[#fff]/10 blur-2xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#fff]/70">{today}</p>
            <div className="mt-2 flex items-center gap-4">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#fff]/15 text-xl font-bold ring-2 ring-[#fff]/30 backdrop-blur">
                {initials(data.name)}
              </span>
              <div className="min-w-0">
                <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{greeting()}, {first}</h1>
                <p className="mt-1 text-sm text-[#fff]/85">
                  {[data.designation, data.employee_code, data.experience_years != null ? `${data.experience_years} yrs experience` : null]
                    .filter(Boolean).join(" · ") || "Karnex employee"}
                </p>
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#fff]/12 px-3 py-1 text-xs font-semibold ring-1 ring-[#fff]/25">
                  {onProject ? <Briefcase size={12} aria-hidden /> : <UserCheck size={12} aria-hidden />}
                  {onProject
                    ? `On ${data.current.map((c) => c.project).join(", ")}${data.current[0]?.since ? ` · since ${fmtDateShort(data.current[0].since)}` : ""}`
                    : standing.kind === "own" ? `On ${standing.value} · ${standing.sub}`
                      : `Between projects · ${standing.value}`}
                </span>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <HeroAction icon={NotebookPen} label={loggedToday ? "Today's log ✓" : "Log today's work"} onClick={() => go("today")} solid />
              <HeroAction icon={Briefcase} label="Open positions" onClick={() => go("opportunities")} />
              <HeroAction icon={FileText} label={`My resume · ${resumePct}%`} onClick={() => go("resume")} />
              <HeroAction icon={Sparkles} label="My AI reports" onClick={() => go("interviews")} />
              {isInterviewer && <HeroAction icon={Video} label="My interviews" onClick={() => crmNavigate("my-interviews")} />}
              {(meta.is_manager || me.manages_people) && <HeroAction icon={Users} label="My team" onClick={() => crmNavigate("my-team")} />}
              <HeroAction icon={History} label="My history" onClick={() => go("history")} />
              <HeroAction icon={HeartHandshake} label="Refer a friend" onClick={() => go("referrals")} />
            </div>
          </div>
          {/* today card */}
          <div className="rounded-card bg-[#fff]/10 p-4 ring-1 ring-[#fff]/20 backdrop-blur">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#fff]/75">Where you stand</span>
              <button type="button" onClick={() => setTick((t) => t + 1)} aria-label="Refresh" className="text-[#fff]/70 hover:text-[#fff]"><RefreshCw size={14} /></button>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div>
                <Ring pct={workingSoFar ? (loggedThisWeek / workingSoFar) * 100 : 0} color="#fbbf24" label={`${loggedThisWeek}/${workingSoFar || 5}`} />
                <div className="mt-1 text-[11px] text-[#fff]/80">days logged</div>
              </div>
              <div>
                <Ring pct={resumePct} color="#34d399" />
                <div className="mt-1 text-[11px] text-[#fff]/80">resume</div>
              </div>
              <div>
                <Ring pct={openTasks.length ? Math.max(0, 100 - (overdue / openTasks.length) * 100) : 100} color={overdue ? "#fb7185" : "#60a5fa"} label={String(openTasks.length)} />
                <div className="mt-1 text-[11px] text-[#fff]/80">open tasks</div>
              </div>
            </div>
            <div className="mt-3 rounded-control bg-[#fff]/10 px-3 py-2 text-xs">
              {streak >= 2 ? <><span className="font-bold">{streak}-day streak</span> of daily logs — keep it going.</>
                : loggedToday ? "Today is logged. Nice." : "One short line a day keeps your record complete."}
            </div>
          </div>
        </div>
      </header>

      {/* ---------- this week ---------- */}
      <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-control bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200"><CalendarCheck2 size={15} /></span>
          <h2 className="text-sm font-bold text-primary">This week's daily log</h2>
          <span className={`${chip} ${missed ? "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" : "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"}`}>
            {missed ? `${missed} day${missed > 1 ? "s" : ""} missed` : "Up to date"}
          </span>
          <button type="button" onClick={() => go("today")} className="ml-auto text-xs font-semibold text-brand-600 hover:underline">Open daily activity</button>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {week.map((d) => (
            <button key={d.date} type="button" disabled={d.state === "ahead"} onClick={() => go("today")}
              className={`rounded-control border px-2 py-2.5 text-center transition disabled:cursor-default ${WEEK_LOOK[d.state]} ${d.state === "ahead" ? "" : "hover:shadow-raised"}`}>
              <span className="block text-xs font-bold">{d.label}</span>
              <span className="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-semibold">
                {d.state === "done" ? <CheckCircle2 size={12} aria-hidden /> : d.state === "ahead" ? null : <CircleDashed size={12} aria-hidden />}
                {WEEK_WORD[d.state]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ---------- tiles ---------- */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={ClipboardList} label="Open tasks" value={openTasks.length} sub={overdue ? `${overdue} overdue` : "nothing overdue"} tone="from-violet-500 to-purple-600" onClick={() => go("tasks")} />
        <Tile icon={Briefcase} label="Open positions" value={home?.roles_open ?? "—"} sub={`${home?.roles_good_fit ?? 0} fit your skills`} tone="from-amber-500 to-orange-600" onClick={() => go("opportunities")} />
        <Tile icon={Send} label="My applications" value={home?.applications_live ?? "—"} sub="in progress" tone="from-sky-500 to-blue-600" onClick={() => go("applications")} />
        <Tile icon={Award} label="Best AI score" value={home?.best_score != null ? `${Math.round(home.best_score)}%` : "—"} sub={home?.interviews_done ? `${home.interviews_done} interview${home.interviews_done > 1 ? "s" : ""} done` : "no AI interview yet"} tone="from-fuchsia-500 to-pink-600" onClick={() => go("interviews")} />
      </div>

      {/* ---------- two columns ---------- */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <Card title="Your next steps" icon={ListChecks}>
            {todo.length === 0
              ? <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} /> All done for now — nice work.</p>
              : (
                <ul className="space-y-2">
                  {todo.map((t) => (
                    <li key={t.text}>
                      <button type="button" onClick={() => (t.sec === "team" ? crmNavigate("my-team") : go(t.sec))}
                        className="flex w-full items-center gap-3 rounded-control border border-subtle px-3 py-2.5 text-left text-sm text-primary transition hover:bg-surface-2">
                        <t.icon size={16} className={`shrink-0 ${t.tone}`} /><span className="flex-1">{t.text}</span><ArrowRight size={14} className="text-muted" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </Card>
          <Card title={`My tasks (${openTasks.length} open)`} icon={ClipboardList}
            action={<button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => go("tasks")}>All tasks</button>}>
            {tasks.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} /> No open task — nothing assigned right now.</p>
            ) : (
              <ul className="divide-y divide-subtle">
                {tasks.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-2.5">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${t.overdue ? "bg-rose-500" : t.priority === "High" ? "bg-amber-500" : "bg-sky-500"}`} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-primary">{t.title}</span>
                      <span className="block truncate text-[11px] text-muted">
                        {TASK_STATUS_WORDS[t.status]} · {t.priority} priority
                        {t.due_date ? ` · due ${fmtDateShort(t.due_date)}` : ""}{t.assigned_by_name ? ` · from ${t.assigned_by_name}` : ""}
                      </span>
                    </span>
                    {t.overdue && <span className={`${chip} bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200`}>Overdue</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {data.skills.length > 0 && (
            <Card title="Your skills on record" icon={GraduationCap}>
              <div className="flex flex-wrap gap-1.5">
                {data.skills.map((s) => <span key={s} className={`${chip} bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200`}>{s}</span>)}
              </div>
              <p className="mt-2 text-[11px] text-muted">Add more under My resume ▸ Technical skills — open positions are matched against both.</p>
            </Card>
          )}
        </div>
        <div className="space-y-4">
          {team && (
            <button type="button" onClick={() => crmNavigate("my-team")}
              className="block w-full rounded-card bg-gradient-to-br from-violet-600 to-indigo-700 p-4 text-left text-[#fff] shadow-raised transition hover:brightness-110">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#fff]/80"><Users size={13} /> My team</span>
                <ArrowRight size={14} />
              </div>
              <div className="mt-2 text-2xl font-bold">{team.team} {team.team === 1 ? "person" : "people"}</div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
                <span className="rounded-control bg-[#fff]/12 px-2 py-1.5"><b className="block text-sm">{team.team - team.not_logged_today}</b>logged today</span>
                <span className="rounded-control bg-[#fff]/12 px-2 py-1.5"><b className="block text-sm">{team.tasks_open}</b>open tasks</span>
                <span className={`rounded-control px-2 py-1.5 ${team.tasks_overdue ? "bg-rose-500/40" : "bg-[#fff]/12"}`}><b className="block text-sm">{team.tasks_overdue}</b>overdue</span>
              </div>
            </button>
          )}
          <Card title="Positions that fit you" icon={Target}
            action={<button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => go("opportunities")}>See all</button>}>
            {!home ? <p className="text-sm text-muted">Loading…</p> : home.top_roles.length === 0
              ? <p className="text-sm text-muted">No strong match right now. Add your skills to your resume — the match reads them.</p>
              : (
                <ul className="space-y-2">
                  {home.top_roles.map((r) => (
                    <li key={r.id} className="flex items-center gap-3 rounded-control border border-subtle px-3 py-2">
                      <ScoreIndicator score={r.fit.score} size="sm" showLabel={false} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-primary">{r.title}</span>
                        <span className="block truncate text-[11px] text-muted">You have {r.fit.matched.join(", ") || "—"}</span>
                      </span>
                      <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => go("opportunities")}>View</button>
                    </li>
                  ))}
                </ul>
              )}
          </Card>
          <Card title="What I logged lately" icon={History}
            action={<button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => go("today")}>Add / edit</button>}>
            {recent.length === 0 ? (
              <p className="text-sm text-muted">Nothing logged yet. A short line a day is enough — what you worked on and for how long.</p>
            ) : (
              <ul className="space-y-2">
                {recent.map((a) => (
                  <li key={a.id} className="rounded-control border border-subtle px-3 py-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-muted">
                      <span>{fmtDateShort(a.date)}</span>
                      {a.hours != null && <span>{a.hours} h</span>}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-sm text-primary">{a.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {isInterviewer && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-control bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-200"><Video size={15} /></span>
            <h2 className="text-base font-bold text-primary">Interviews you are taking</h2>
            <span className="text-xs text-muted">as a panel member</span>
          </div>
          <PanelDashboard />
        </section>
      )}
    </div>
  );
}
