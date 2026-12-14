/**
 * My team — what a reporting manager sees of their people (27 Nov 2026).
 *
 * User ask: "if an employee login is the reporting manager of other employees
 * (set on the Employees tab), that Team Lead sees all their tracking here, can
 * assign them tasks and monitor every activity." Server:
 * `/api/my-workspace/team` (services/employee_team.py) — the people whose
 * Employees record names this person as reporting manager, and their people;
 * money never. The sidebar entry shows only when `/api/me.manages_people`.
 *
 *  - `MyTeamPage`       — the team board: tiles, this week's log grid per person,
 *                         search / flags, cards → the person.
 *  - `MyTeamPersonPage` — one report: overview · tasks (assign / change / delete)
 *                         · daily activity · history · resume (read).
 */
import { PersonMentorPanel } from "../components/workspace/ReadinessMentor";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, Briefcase, CalendarCheck2, CheckCircle2, ClipboardCheck, ClipboardList, FileText, GraduationCap, History,
  NotebookPen, Plus, RefreshCw, Search, UserCheck, Users, UsersRound,
  HeartHandshake, Send, Sparkles,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../api";
import { CrmLink, crmNavigate, useCrmParams } from "../router";
import { HERO_BTN, PageHeader } from "../components/PageHeader";
import { ConfirmModal, ErrorBox, btnPrimary, useToast } from "../components/ui";
import {
  ActivityList, BenchCard as Card, HistoryTimeline, TaskCard, TaskDialog, TaskManageButtons, chip, standingOf,
  type Activity, type BenchRow, type Person, type Task, type TaskDraft,
} from "../components/bench/BenchParts";
import { CareerEntriesPanel, type CareerEntry } from "../components/workspace/EmployeeHistory";
import { ResumeEditor } from "../components/resume/ResumeEditor";
import { usePageTab } from "../lib/pageState";
import { fmtDateShort } from "../../lib/datetime";
import { LearningProgressPanel } from "../components/training/LearningParts";
import { TestResultsPanel } from "../components/training/TestResults";
import { LearnersOverview } from "../components/training/LearnersOverview";
import { TeamAttention } from "./employee/extras";
import { MyApplications, MyInterviewReports, MyTraining } from "../components/workspace/EmployeePortal";

type Toast = (m: string, k?: "ok" | "err") => void;
export type TeamRow = BenchRow & { level: number; reports_to: string | null; reports_to_id: number | null; training?: unknown };
type TeamData = {
  rows: TeamRow[]; today: string; week: string[]; manager: { id: number; name: string };
  counts: { team: number; direct: number; deployed: number; bench: number; not_logged_today: number; tasks_open: number;
            tasks_overdue: number; resume_incomplete: number; no_login: number };
};
type Member = Person & { level: number; reports_to?: string | null; entries: CareerEntry[]; week: { date: string; logged: boolean; weekend: boolean }[] };
type Flag = "" | "direct" | "not_logged_today" | "tasks_overdue" | "resume_incomplete" | "bench" | "deployed";

const FLAGS: { key: Flag; label: string }[] = [
  { key: "", label: "Everyone" }, { key: "direct", label: "Reports to me" }, { key: "not_logged_today", label: "No log today" },
  { key: "tasks_overdue", label: "Overdue tasks" }, { key: "resume_incomplete", label: "Resume incomplete" },
  { key: "deployed", label: "On a project" }, { key: "bench", label: "Between projects" },
];

/** Who needs the manager's eye first: overdue tasks, then no log today, then the rest. PURE. */
export function attentionOrder(rows: TeamRow[]): TeamRow[] {
  return [...rows].sort((a, b) => Number(b.tasks_overdue > 0) - Number(a.tasks_overdue > 0)
    || Number(!b.logged_today) - Number(!a.logged_today) || a.level - b.level || a.name.localeCompare(b.name));
}

/** "3 of 5 working days logged" for the week grid. PURE. */
export function weekLogged(week: { logged: boolean; weekend: boolean }[]): { logged: number; working: number } {
  const working = week.filter((d) => !d.weekend);
  return { logged: working.filter((d) => d.logged).length, working: working.length };
}

function Avatar({ name, size = "h-10 w-10 text-sm" }: { name: string; size?: string }) {
  const ini = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 font-bold text-[#fff]`}>{ini}</span>;
}

/* ------------------------------------------------------------------ board */

export function MyTeamPage() {
  const [data, setData] = useState<TeamData | null>(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [flag, setFlag] = useState<Flag>("");
  // People | Training (10 Dec 2026): everyone's courses and test scores on one page.
  const [view, setView] = usePageTab<"people" | "training">("view", "people", ["people", "training"]);
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<TeamData>(`/api/my-workspace/team?search=${encodeURIComponent(q)}&flag=${flag}`);
      setData(r.data);
    } catch (e) { setError((e as Error).message); }
  }, [q, flag]);
  useEffect(() => { const t = setTimeout(() => void load(), q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <div className="p-6 text-sm text-muted">Loading your team…</div>;
  const c = data.counts;
  const rows = attentionOrder(data.rows);
  return (
    <div className="space-y-4">
      <PageHeader icon={UsersRound} accent="violet" eyebrow="My team" title={`${c.team} ${c.team === 1 ? "person reports" : "people report"} to you`}
        subtitle="Everyone whose Employees record names you as reporting manager — and their people. Assign tasks, follow their daily log, read their resume and history."
        stats={[
          { label: "Report directly", value: c.direct },
          { label: "On a project", value: c.deployed },
          { label: "No log today", value: c.not_logged_today },
          { label: "Overdue tasks", value: c.tasks_overdue },
        ]}
        actions={<button type="button" className={HERO_BTN} onClick={() => void load()}><RefreshCw size={14} /> Refresh</button>} />

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="My team view">
        {([["people", "People", Users], ["training", "Training · courses & tests", GraduationCap]] as const).map(([key, label, Icon]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 ring-inset ${
              view === key ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {view === "training" && (
        <LearnersOverview url="/api/my-workspace/learning/team-overview" storageKey="team.learners"
          personHref={(id, sec) => `my-team/${id}?sec=${sec}`}
          remindUrl={(id) => `/api/my-workspace/learning/team/${id}/remind`}
          emptyHint="Nobody on your team has been given a course yet. Open a person ▸ Training ▸ Give training." />
      )}

      {view === "people" && (<>
      <TeamAttention rows={data.rows} onFlag={(f) => setFlag(f)} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Users} label="Team" value={c.team} sub={`${c.direct} report directly`} tone="from-indigo-500 to-violet-600" />
        <Stat icon={CalendarCheck2} label="Logged today" value={`${c.team - c.not_logged_today} / ${c.team}`} sub={c.not_logged_today ? `${c.not_logged_today} not yet` : "everyone"} tone={c.not_logged_today ? "from-amber-500 to-orange-600" : "from-emerald-500 to-teal-600"} onClick={() => setFlag("not_logged_today")} />
        <Stat icon={ClipboardList} label="Open tasks" value={c.tasks_open} sub={c.tasks_overdue ? `${c.tasks_overdue} with an overdue task` : "nothing overdue"} tone={c.tasks_overdue ? "from-rose-500 to-pink-600" : "from-sky-500 to-blue-600"} onClick={() => setFlag("tasks_overdue")} />
        <Stat icon={FileText} label="Resume incomplete" value={c.resume_incomplete} sub="below the ready mark" tone="from-slate-500 to-slate-700" onClick={() => setFlag("resume_incomplete")} />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-card border border-subtle bg-surface-1 p-3 shadow-raised">
        <label className="relative min-w-[220px] flex-1">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, Emp ID, skill, project…" aria-label="Search"
            className="w-full rounded-control border border-subtle bg-surface-1 py-1.5 pl-8 pr-2 text-sm text-primary" />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
          {FLAGS.map((x) => (
            <button key={x.key} type="button" aria-pressed={flag === x.key} onClick={() => setFlag(x.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${flag === x.key ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>{x.label}</button>
          ))}
        </div>
      </div>

      {rows.length === 0 && <p className="rounded-card border border-dashed border-subtle p-6 text-center text-sm text-muted">Nobody matches.</p>}
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        {rows.map((r) => <TeamCard key={r.id} r={r} today={data.today} />)}
      </div>
      <p className="text-[11px] text-muted">Billing rates and the RMG desk's internal filing are never shown here. A person is on your team when HR set you as their reporting manager on the Employees record.</p>
      </>)}
    </div>
  );
}

function Stat({ icon: Icon, label, value, sub, tone, onClick }: { icon: typeof Users; label: string; value: React.ReactNode; sub: string; tone: string; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick}
      className={`flex items-center gap-3 rounded-card border border-subtle bg-surface-1 p-4 text-left shadow-raised ${onClick ? "hover:border-strong" : ""}`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-gradient-to-br text-[#fff] shadow-raised ${tone}`}><Icon size={20} /></span>
      <span className="min-w-0">
        <span className="block text-[11px] font-bold uppercase tracking-wide text-muted">{label}</span>
        <span className="block text-xl font-bold leading-tight text-primary">{value}</span>
        <span className="block truncate text-[11px] text-muted">{sub}</span>
      </span>
    </Tag>
  );
}

function TeamCard({ r, today }: { r: TeamRow; today: string }) {
  const attention = r.tasks_overdue > 0 || !r.logged_today;
  return (
    <CrmLink to={`my-team/${r.id}`} className={`block rounded-card border bg-surface-1 p-4 shadow-raised transition-colors hover:border-strong ${attention ? "border-amber-200 dark:border-amber-900" : "border-subtle"}`}>
      <div className="flex items-start gap-3">
        <Avatar name={r.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-bold text-primary">{r.name}</span>
            {r.level > 1 && <span className={`${chip} bg-surface-2 text-secondary`} title={`Reports to ${r.reports_to}`}>via {r.reports_to}</span>}
          </div>
          <div className="text-[11px] text-muted">{[r.designation, r.employee_code].filter(Boolean).join(" · ") || "—"}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            <span className={`${chip} ${r.status === "Deployed" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"}`}>
              {r.status === "Deployed" ? <Briefcase size={11} /> : <UserCheck size={11} />}
              {r.status === "Deployed" ? r.current.map((c) => c.project).join(", ")
                : (() => { const s = standingOf(r); return s.kind === "own" ? `${s.value} (self-recorded)` : `Between projects · ${s.value}`; })()}
            </span>
            {r.tasks_overdue > 0 && <span className={`${chip} bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200`}><AlertTriangle size={11} /> {r.tasks_overdue} overdue</span>}
            {!r.has_login && <span className={`${chip} bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300`}>No login</span>}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px]">
        <span className={`h-2.5 w-2.5 rounded-full ${r.logged_today ? "bg-emerald-500" : "bg-amber-400"}`} aria-hidden />
        <span className={r.logged_today ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>
          {r.logged_today ? `Logged today (${fmtDateShort(today)})` : r.last_activity ? `No log today · last ${fmtDateShort(r.last_activity)}` : "Never logged a day yet"}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
        <span className="rounded-control bg-surface-2 px-2 py-1.5"><b className="block text-sm text-primary">{r.tasks_open}</b>open tasks</span>
        <span className="rounded-control bg-surface-2 px-2 py-1.5"><b className="block text-sm text-primary">{r.resume_percent ?? 0}%</b>resume</span>
        <span className="rounded-control bg-surface-2 px-2 py-1.5"><b className="block text-sm text-primary">{r.skills.length}</b>skills</span>
      </div>
    </CrmLink>
  );
}

/* ------------------------------------------------------------------ one person */

type Sec = "overview" | "ai" | "tasks" | "activity" | "history" | "resume" | "training" | "tests" | "applications" | "readiness";
const SECTIONS: { key: Sec; label: string; icon: typeof Users }[] = [
  { key: "overview", label: "Overview", icon: UserCheck }, { key: "ai", label: "AI reports", icon: Sparkles },
  { key: "tasks", label: "Tasks", icon: ClipboardList },
  { key: "activity", label: "Daily activity", icon: NotebookPen }, { key: "history", label: "History", icon: History },
  { key: "resume", label: "Resume", icon: FileText }, { key: "training", label: "Training", icon: GraduationCap },
  { key: "tests", label: "Test results", icon: ClipboardCheck },
  { key: "applications", label: "Applications", icon: Send },
  { key: "readiness", label: "Readiness & mentor", icon: HeartHandshake },
];

export function MyTeamPersonPage() {
  const { id } = useCrmParams();
  const [sec, setSec] = usePageTab<Sec>("sec", "overview", SECTIONS.map((s) => s.key));
  const [p, setP] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const [toastEl, toast] = useToast();
  const [taskEdit, setTaskEdit] = useState<Task | null | undefined>(undefined);
  const [taskDelete, setTaskDelete] = useState<Task | null>(null);
  const load = useCallback(async () => {
    setError("");
    try { setP((await crmGet<Member>(`/api/my-workspace/team/${id}`)).data); } catch (e) { setError((e as Error).message); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);

  const saveTask = async (d: TaskDraft) => {
    const body = { title: d.title, details: d.details || null, priority: d.priority, due_date: d.due_date || null,
                   ...(taskEdit ? { status: d.status } : {}) };
    const r = taskEdit ? await crmPut(`/api/my-workspace/team/tasks/${taskEdit.id}`, body)
      : await crmPost(`/api/my-workspace/team/${id}/tasks`, body);
    toast(r.message || "Saved");
    setTaskEdit(undefined);
    void load();
  };
  const wk = useMemo(() => (p ? weekLogged(p.week) : { logged: 0, working: 0 }), [p]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!p) return <div className="p-6 text-sm text-muted">Loading…</div>;
  const open = p.tasks.filter((t) => t.status === "Open" || t.status === "In_Progress");
  return (
    <div className="space-y-4">
      {toastEl}
      <PageHeader icon={UsersRound} accent="violet" eyebrow={`My team · ${p.level === 1 ? "reports to you" : `via ${p.reports_to || "your team"}`}`} title={p.name}
        subtitle={[p.designation, p.department, p.employee_code, p.experience_years != null ? `${p.experience_years} yrs` : null].filter(Boolean).join(" · ")}
        stats={[
          { label: standingOf(p).label, value: standingOf(p).value, title: standingOf(p).sub },
          { label: "This week", value: `${wk.logged} / ${wk.working} days logged` },
          { label: "Open tasks", value: open.length },
          { label: "Resume", value: `${p.resume_percent ?? 0}%` },
        ]}
        actions={(
          <>
            <button type="button" className={HERO_BTN} onClick={() => crmNavigate("my-team")}>← My team</button>
            <button type="button" className={HERO_BTN} onClick={() => setTaskEdit(null)}><Plus size={14} /> Assign a task</button>
          </>
        )}>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sections">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" role="tab" aria-selected={sec === key} onClick={() => setSec(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
                sec === key ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
              <Icon size={13} />{label}
            </button>
          ))}
        </div>
      </PageHeader>

      {sec === "overview" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="This week" icon={CalendarCheck2}>
            <div className="grid grid-cols-7 gap-1.5">
              {p.week.map((d) => (
                <div key={d.date} className={`rounded-control border px-1 py-2 text-center text-[11px] ${d.weekend ? "border-subtle bg-surface-2 text-muted" : d.logged ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200" : "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-900/30 dark:text-rose-200"}`}>
                  <span className="block font-bold">{new Date(`${d.date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short" })}</span>
                  <span>{d.weekend ? "—" : d.logged ? "✓" : "missed"}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">{wk.logged} of {wk.working} working days logged · last entry {p.last_activity ? fmtDateShort(p.last_activity) : "never"}.</p>
          </Card>
          <Card title="Where they are" icon={Briefcase}>
            {p.status === "Deployed" ? p.current.map((c) => (
              <div key={c.project_id} className="rounded-control border border-subtle px-3 py-2 text-sm">
                <div className="font-semibold text-primary">{c.project}{c.customer ? <span className="font-normal text-muted"> · {c.customer}</span> : null}</div>
                <div className="text-[11px] text-muted">{c.role || "—"}{c.since ? ` · since ${fmtDateShort(c.since)}` : ""}{c.release_date ? ` · planned until ${fmtDateShort(c.release_date)}` : ""}</div>
              </div>
            )) : <p className="text-sm text-secondary">{standingOf(p).kind === "own" ? `On ${standingOf(p).value}` : `Between projects for ${standingOf(p).value}`}{standingOf(p).sub ? ` — ${standingOf(p).sub}` : ""}.</p>}
            {p.skills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.skills.map((s) => <span key={s} className={`${chip} bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200`}>{s}</span>)}
              </div>
            )}
          </Card>
          <Card title={`Open tasks (${open.length})`} icon={ClipboardList} action={<button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => setSec("tasks")}>All tasks</button>}>
            {open.length === 0 ? <p className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={16} /> Nothing open — assign something.</p>
              : <ul className="space-y-2">{open.slice(0, 5).map((t) => <li key={t.id}><TaskCard t={t} /></li>)}</ul>}
          </Card>
          <Card title="Recent daily log" icon={NotebookPen} action={<button type="button" className="text-xs font-semibold text-brand-600 hover:underline" onClick={() => setSec("activity")}>All entries</button>}>
            <ActivityList items={p.activity.slice(0, 5) as Activity[]} tasks={p.tasks} />
          </Card>
        </div>
      )}

      {sec === "tasks" && (
        <Card title="Tasks" icon={ClipboardList} action={<button type="button" className={btnPrimary} onClick={() => setTaskEdit(null)}><Plus size={14} /> Assign a task</button>}>
          {p.tasks.length === 0 ? <p className="text-sm text-muted">No task yet — give them the first one.</p> : (
            <div className="space-y-3">
              {p.tasks.map((t) => (
                <TaskCard key={t.id} t={t}>
                  <TaskManageButtons onEdit={() => setTaskEdit(t)} onDelete={() => setTaskDelete(t)} />
                </TaskCard>
              ))}
            </div>
          )}
        </Card>
      )}

      {sec === "activity" && (
        <Card title="Daily activity — last 60 days" icon={NotebookPen}>
          <ActivityList items={p.activity} tasks={p.tasks} />
        </Card>
      )}

      {sec === "history" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card title="Karnex projects and bench periods" icon={History}><HistoryTimeline items={p.timeline} /></Card>
          <div className="space-y-4">
            <CareerEntriesPanel entries={p.entries} canEdit={false} title="Added by the person (My Workspace)" intro="What they wrote about their work before Karnex — projects, jobs, education, certificates." />
            {p.education.length > 0 && (
              <Card title="Education on the HR record" icon={GraduationCap}>
                <ul className="space-y-1 text-sm">{p.education.map((e, i) => <li key={i}><b className="text-primary">{e.course}</b>{e.specialization ? ` · ${e.specialization}` : ""}{e.university ? <span className="text-muted"> · {e.university}</span> : null}</li>)}</ul>
              </Card>
            )}
          </div>
        </div>
      )}

      {sec === "ai" && <MyInterviewReports base={`/api/my-workspace/team/${p.id}`} who={p.name} />}
      {sec === "applications" && <MyApplications base={`/api/my-workspace/team/${p.id}`} who={p.name} />}
      {sec === "tests" && <TestResultsPanel url={`/api/my-workspace/learning/team/${p.id}/results`} employeeName={p.name} />}
      {sec === "readiness" && <PersonMentorPanel employeeId={p.id} name={p.name} />}
      {sec === "training" && (
        <LearningProgressPanel listUrl={`/api/my-workspace/learning/team/${p.id}`} catalogueUrl="/api/my-workspace/learning/catalogue"
          assignUrl={`/api/my-workspace/learning/team/${p.id}`} employeeName={p.name} canAssign
          cancelUrl={(aid) => `/api/my-workspace/learning/team/assignments/${aid}`} toast={toast} />
      )}
      {sec === "training" && <MyTraining hideEmpty base={`/api/my-workspace/team/${p.id}`} who={p.name} />}
      {sec === "resume" && (
        <ResumeEditor base={`/api/my-workspace/team/${id}/resume`} canEdit={false} toast={toast} title={`${p.name}'s resume`} />
      )}

      {taskEdit !== undefined && <TaskDialog person={p.name} task={taskEdit} onClose={() => setTaskEdit(undefined)} onSave={saveTask} />}
      {taskDelete && (
        <ConfirmModal title="Delete this task?" message={`"${taskDelete.title}" will be removed from ${p.name}'s list.`} confirmLabel="Delete" danger
          onClose={() => setTaskDelete(null)}
          onConfirm={async () => {
            try { const r = await crmDelete(`/api/my-workspace/team/tasks/${taskDelete.id}`); toast(r.message || "Removed"); setTaskDelete(null); void load(); }
            catch (e) { toast((e as Error).message, "err"); }
          }} />
      )}
    </div>
  );
}
