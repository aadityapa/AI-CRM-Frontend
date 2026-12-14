/**
 * The employee area (11 Dec 2026 redesign — "My day · My growth · My career",
 * the four mock-ups the user approved). Each page here was a tab of My Workspace;
 * My Workspace (`my-workspace?tab=…`) still answers for old links and bell
 * notifications.
 *
 *   my-work      → Daily log | My tasks                       (MY DAY)
 *   my-reports   → AI interview reports | Training tests | Learning plan (MY GROWTH)
 *   my-learning  → the courses given to you + skill plans      (MY GROWTH)
 *   my-profile   → Career journey | Resume | Personal details | Skills (MY CAREER)
 *
 * Every read is the caller's own (`/api/my-workspace/*`).
 */
import { useMemo, useState } from "react";
import { BarChart3, BookOpenCheck, BookOpen, Briefcase, ClipboardCheck, FileText, GraduationCap, ListChecks, Mic, NotebookPen, Rocket, Sparkles, Target, UserRound } from "lucide-react";
import { ErrorBox, useToast } from "../components/ui";
import { usePageTab } from "../lib/pageState";
import { crmNavigate } from "../router";
import { ResumeEditor } from "../components/resume/ResumeEditor";
import { MyDetails } from "../components/workspace/MyDetails";
import { MyHistory, historyStrength } from "../components/workspace/CareerJourney";
import type { CareerEntry } from "../components/workspace/EmployeeHistory";
import { InterviewReportModal, MyTraining, type InterviewRow } from "../components/workspace/EmployeePortal";
import { MyLearning } from "../components/training/LearningParts";
import { TestResultsPanel } from "../components/training/TestResults";
import { standingOf } from "../components/bench/BenchParts";
import { fmtDateShort } from "../../lib/datetime";
import { TasksSection, TodaySection } from "./MyWorkspace";
import {
  BAND_CHIP, BAND_HEX, BAND_TEXT, HERO_BG, HeroOrbit, HeroStat, LoadingBlock, NotLinked, PageTitle, Panel, Ring, Stat, UnderTabs,
  initials, scoreBand, scoreWord, scoredInterviews, topicAverages, topicOf, useGet, useWorkspace,
} from "./employee/parts";
import { ActivityHeatmap, ContinueLearningCard, TaskBoard, TopicRadar } from "./employee/extras";

/* ================================================================== My work */

type WorkTab = "log" | "tasks";

export function MyWorkPage() {
  const [toastEl, toast] = useToast();
  const { data, meta, error, load } = useWorkspace();
  const [tab, setTab] = usePageTab<WorkTab>("tab", "log", ["log", "tasks"]);
  const [taskView, setTaskView] = useState<"board" | "list">("board");
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!meta) return <LoadingBlock />;
  if (!meta.linked || !data) return <NotLinked message={meta.message} />;
  const openTasks = data.tasks.filter((t) => t.status === "Open" || t.status === "In_Progress");
  const open = openTasks.length;
  const overdue = openTasks.filter((t) => t.due_date && meta.today && t.due_date < meta.today).length;
  const done = data.tasks.filter((t) => t.status === "Done").length;
  const since = meta.today ? new Date(new Date(`${meta.today}T00:00:00`).getTime() - 6 * 86400000).toISOString().slice(0, 10) : "";
  const logged7 = new Set(data.activity.filter((a) => a.date >= since && a.date <= (meta.today || a.date)).map((a) => a.date)).size;
  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My day" icon={Briefcase} accent="indigo" title="My work"
        subtitle="What you did each day and the tasks RMG or your manager gave you"
        stats={(
          <>
            <HeroStat label="Logged · last 7 days" value={`${logged7} days`} sub={meta.today && data.activity.some((a) => a.date === meta.today) ? "today is logged ✓" : "today not logged yet"} />
            <HeroStat label="Open tasks" value={open} sub={overdue ? `${overdue} overdue` : "nothing overdue"} />
            <HeroStat label="Done" value={done} sub="tasks finished" />
          </>
        )} />
      <UnderTabs<WorkTab> value={tab} onChange={(k) => setTab(k)}
        tabs={[{ key: "log", label: "Daily log", icon: NotebookPen }, { key: "tasks", label: `My tasks${open ? ` (${open})` : ""}`, icon: ListChecks }]} />
      {tab === "log" && (
        <>
          <TodaySection data={data} meta={meta} toast={toast} reload={load} />
          <ActivityHeatmap activity={data.activity} today={meta.today} />
        </>
      )}
      {tab === "tasks" && (
        <>
          <div className="flex justify-end">
            <div className="inline-flex rounded-xl border border-subtle bg-surface-1 p-1 text-xs font-bold" role="radiogroup" aria-label="Show tasks as">
              {(["board", "list"] as const).map((v) => (
                <button key={v} type="button" role="radio" aria-checked={taskView === v} onClick={() => setTaskView(v)}
                  className={`rounded-lg px-3 py-1.5 ${taskView === v ? "bg-indigo-600 text-[#fff]" : "text-secondary hover:bg-surface-2"}`}>
                  {v === "board" ? "Board" : "List"}
                </button>
              ))}
            </div>
          </div>
          {taskView === "board" && data.tasks.length > 0
            ? <TaskBoard tasks={data.tasks} today={meta.today} toast={toast} reload={load} />
            : <TasksSection tasks={data.tasks} toast={toast} reload={load} />}
        </>
      )}
    </div>
  );
}

/* ================================================================== My learning */

export function MyLearningPage() {
  const [toastEl, toast] = useToast();
  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My growth" icon={GraduationCap} accent="teal" title="Learning"
        subtitle="The courses given to you — open each file, take its test, the next one opens"
        actions={(
          <button type="button" onClick={() => crmNavigate("my-reports?tab=tests")}
            className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface-1 px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-2">
            <BookOpenCheck size={15} /> My test results
          </button>
        )} />
      <ContinueLearningCard />
      <MyLearning toast={toast} />
      <MyTraining hideEmpty />
    </div>
  );
}

/* ================================================================== Reports & tests */

type ReportTab = "ai" | "tests" | "plan";
type Sort = "newest" | "oldest" | "best" | "lowest";

/** Your scores over time — one bar per AI interview, coloured by band (mock-up 3). */
function ScoreBars({ rows }: { rows: InterviewRow[] }) {
  const pts = [...rows].sort((a, b) => String(a.when || "").localeCompare(String(b.when || "")));
  if (!pts.length) return <p className="text-sm text-muted">Your scores appear here after your first AI interview.</p>;
  return (
    <div className="flex h-60 items-end gap-2 overflow-x-auto pb-1">
      {pts.map((r) => {
        const v = Math.round(Number(r.overall));
        const b = scoreBand(v);
        return (
          <div key={`${r.kind}-${r.id}`} className="flex min-w-[38px] flex-1 flex-col items-center justify-end" title={`${r.title} · ${v}%`}>
            <span className={`mb-1 text-xs font-bold ${BAND_TEXT[b]}`}>{v}</span>
            <span className="w-full rounded-t-md" style={{ height: `${Math.max(6, v * 1.8)}px`, background: BAND_HEX[b] }} />
            <span className="mt-1.5 text-[11px] text-muted">{r.when ? new Date(r.when).toLocaleDateString("en-IN", { month: "short" }) : "—"}</span>
          </div>
        );
      })}
    </div>
  );
}

function AiReports() {
  const { data, error, load } = useGet<InterviewRow[]>("/api/my-workspace/interviews");
  const [open, setOpen] = useState<InterviewRow | null>(null);
  const [topic, setTopic] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [more, setMore] = useState(false);
  const all = data || [];
  const scored = useMemo(() => scoredInterviews(all), [all]);
  const topics = useMemo(() => topicAverages(all), [all]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <LoadingBlock />;

  const avg = scored.length ? Math.round((scored.reduce((s, r) => s + Number(r.overall), 0) / scored.length) * 10) / 10 : null;
  const best = scored.reduce<InterviewRow | null>((m, r) => (!m || Number(r.overall) > Number(m.overall) ? r : m), null);
  const chrono = [...scored].sort((a, b) => String(a.when || "").localeCompare(String(b.when || "")));
  const firstAvg = chrono.length >= 2 ? Number(chrono[0]!.overall) : null;
  const workOn = topics.filter((t) => t.avg < 65).slice(-2).map((t) => t.topic);
  const span = chrono.length
    ? `${chrono[0]!.when ? new Date(chrono[0]!.when).toLocaleDateString("en-IN", { month: "short" }) : ""} – ${chrono[chrono.length - 1]!.when ? new Date(chrono[chrono.length - 1]!.when!).toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : ""}`
    : "";

  const list = all
    .filter((r) => !topic || r.title.toLowerCase().includes(topic.toLowerCase()))
    .sort((a, b) => {
      if (sort === "best") return Number(b.overall ?? -1) - Number(a.overall ?? -1);
      if (sort === "lowest") return Number(a.overall ?? 999) - Number(b.overall ?? 999);
      const c = String(b.when || "").localeCompare(String(a.when || ""));
      return sort === "newest" ? c : -c;
    });
  const shown = more ? list : list.slice(0, 6);

  if (!all.length) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Interviews taken" value={0} sub="none yet" />
          <Stat label="Average score" value="—" sub="after your first interview" />
          <Stat label="Best" value="—" sub="your best score shows here" />
          <Stat label="To work on" value="—" sub="topics under 65% show here" />
        </div>
        <Panel title="No AI interview yet" subtitle="When RMG or your manager sends you an AI interview, its report lands here">
          <ol className="grid gap-4 sm:grid-cols-3">
            {[
              ["1", "You get a link by email", "Open it on a laptop with the camera on, at the time given."],
              ["2", "Every question is scored", "Your answer, what was right, what was missed and what a good answer covers."],
              ["3", "You see how you grow", "Scores over time and topic by topic — only you, your manager and RMG see them."],
            ].map(([n, t, d]) => (
              <li key={n} className="flex gap-3 rounded-card border border-subtle p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">{n}</span>
                <span><span className="block font-bold text-primary">{t}</span><span className="mt-0.5 block text-sm text-muted">{d}</span></span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Mic} label="Interviews taken" value={all.length} sub={span || undefined} />
        <Stat icon={BarChart3} iconBg="sky" label="Average score" value={avg != null ? `${avg}%` : "—"}
          sub={firstAvg != null && avg != null ? `${avg >= firstAvg ? "↑" : "↓"} ${Math.abs(Math.round(avg - firstAvg))} points since your first` : undefined} />
        <Stat icon={Sparkles} iconBg="emerald" label="Best" value={best ? `${Number(best.overall).toFixed(1)}%` : "—"} tone="text-emerald-600 dark:text-emerald-400"
          sub={best ? `${best.title}${best.when ? ` · ${fmtDateShort(best.when)}` : ""}` : undefined} />
        <Stat icon={Target} iconBg="amber" label="To work on" value={workOn.length ? workOn.join(" · ") : "Nothing below 65%"}
          tone={workOn.length ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}
          sub={workOn.length ? "your lowest topics" : "keep it up"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Panel title="Your scores over time" subtitle="Each bar is one AI interview · green ≥ 75 · amber 60–74 · red below 60">
          <ScoreBars rows={scored} />
        </Panel>
        <Panel title="Topic by topic" subtitle="Average score of your interviews on each topic">
          <TopicRadar topics={topics} />
          <ul className="mt-2 space-y-3">
            {topics.map((t) => {
              const b = scoreBand(t.avg);
              return (
                <li key={t.topic}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-bold text-primary">{t.topic}{t.n > 1 ? <span className="ml-1 text-xs font-normal text-muted">({t.n})</span> : null}</span>
                    <span className={`font-bold ${BAND_TEXT[b]}`}>{Math.round(t.avg)}%</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-surface-2"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, t.avg)}%`, background: BAND_HEX[b] }} /></div>
                </li>
              );
            })}
            {!topics.length && <li className="text-sm text-muted">Nothing scored yet.</li>}
          </ul>
        </Panel>
      </div>

      <Panel title="All reports" subtitle="Open one to see every question, your answer and what a good answer covers"
        action={(
          <div className="flex gap-2">
            <select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic"
              className="rounded-control border border-subtle bg-surface-1 px-2 py-1 text-xs font-semibold text-primary">
              <option value="">All topics</option>
              {topics.map((t) => <option key={t.topic} value={t.topic}>{t.topic}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort"
              className="rounded-control border border-subtle bg-surface-1 px-2 py-1 text-xs font-semibold text-primary">
              <option value="newest">Newest</option><option value="oldest">Oldest</option>
              <option value="best">Best first</option><option value="lowest">Lowest first</option>
            </select>
          </div>
        )}>
        <ul className="divide-y divide-subtle">
          {shown.map((r) => {
            const done = r.status === "completed" && !r.voided && r.overall != null;
            const v = done ? Number(r.overall) : null;
            const b = scoreBand(v);
            return (
              <li key={`${r.kind}-${r.id}`} className={`flex flex-wrap items-center gap-3 py-3 ${r.voided ? "opacity-60" : ""}`}>
                <div className="min-w-[14rem] flex-1">
                  <div className="text-sm font-bold text-primary">{r.title}</div>
                  <div className="text-xs text-muted">{r.when ? fmtDateShort(r.when) : "—"} · {r.kind_label}{r.voided ? " · did not count" : ""}</div>
                </div>
                {done ? (
                  <>
                    <div className="h-2 w-40 rounded-full bg-surface-2"><div className="h-2 rounded-full" style={{ width: `${v}%`, background: BAND_HEX[b] }} /></div>
                    <span className="w-14 text-right text-sm font-bold text-primary">{v!.toFixed(1)}%</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${BAND_CHIP[b]}`}>{scoreWord(v)}</span>
                  </>
                ) : <span className="text-xs text-muted">{r.status === "invited" ? "Invite sent — check your email" : r.status === "not_attempted" ? "Not attempted" : r.status}</span>}
                <button type="button" disabled={!r.has_report} onClick={() => setOpen(r)}
                  className="ml-auto rounded-control border border-subtle px-3 py-1.5 text-sm font-semibold text-primary hover:bg-surface-2 disabled:opacity-40">
                  {r.has_report ? "Open report" : "Not ready"}
                </button>
              </li>
            );
          })}
        </ul>
        {list.length > 6 && (
          <button type="button" onClick={() => setMore((m) => !m)} className="mt-2 w-full text-center text-sm font-semibold text-muted hover:text-brand-600">
            {more ? "Show fewer" : `Show ${list.length - 6} more`}
          </button>
        )}
      </Panel>
      {open && <InterviewReportModal row={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export function MyReportsPage() {
  const [toastEl, toast] = useToast();
  const [tab, setTab] = usePageTab<ReportTab>("tab", "ai", ["ai", "tests", "plan"]);
  const { data } = useGet<InterviewRow[]>("/api/my-workspace/interviews");
  const scored = useMemo(() => [...scoredInterviews(data || [])].sort((a, b) => String(a.when || "").localeCompare(String(b.when || ""))), [data]);
  const bestRow = scored.reduce<InterviewRow | null>((m, r) => (!m || Number(r.overall) > Number(m.overall) ? r : m), null);
  const best = bestRow ? Math.round(Number(bestRow.overall)) : 0;
  const bestTopic = bestRow ? topicOf(bestRow.title) : "";
  const latest = scored.length ? Math.round(Number(scored[scored.length - 1]!.overall)) : 0;
  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My growth" icon={Target} accent="violet" title="Reports & tests"
        subtitle="Every AI interview you took, your training tests and what to work on — only you, your manager and RMG see this"
        stats={scored.length > 0 ? (
          <>
            <HeroStat label="AI interviews" value={scored.length} sub="scored so far" />
            <HeroStat label="Best score" value={`${best}%`} sub={bestTopic} />
            <HeroStat label="Latest" value={`${latest}%`} sub={scoreWord(latest)} />
          </>
        ) : undefined} />
      <UnderTabs<ReportTab> value={tab} onChange={(k) => setTab(k)} tabs={[
        { key: "ai", label: `AI interview reports${data ? ` (${data.length})` : ""}`, icon: Mic },
        { key: "tests", label: "Training test results", icon: ClipboardCheck },
        { key: "plan", label: "Learning plan", icon: BookOpen },
      ]} />
      {tab === "ai" && <AiReports />}
      {tab === "tests" && <TestResultsPanel url="/api/my-workspace/learning/results" employeeName="You" mine />}
      {tab === "plan" && <div className="space-y-4"><MyLearning toast={toast} /><MyTraining hideEmpty /></div>}
    </div>
  );
}

/* ================================================================== My profile */

type ProfileTab = "journey" | "resume" | "details" | "skills";

export function MyProfilePage() {
  const [toastEl, toast] = useToast();
  const { data, meta, error, load } = useWorkspace();
  const hist = useGet<{ entries: CareerEntry[] }>("/api/my-workspace/history");
  const [tab, setTab] = usePageTab<ProfileTab>("tab", "journey", ["journey", "resume", "details", "skills"]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!meta) return <LoadingBlock />;
  if (!meta.linked || !data) return <NotLinked message={meta.message} />;

  const strength = historyStrength(hist.data?.entries || []);
  const next = strength.checks.find((c) => !c.done);
  const standing = standingOf(data);
  const traineeFirst = !!(data.trainee_joined_date && data.date_of_joining && data.trainee_joined_date < data.date_of_joining);
  const facts = [data.designation, data.employee_code ? `Emp ${data.employee_code}` : "", data.email, data.work_location].filter(Boolean);
  const refresh = () => { void load(); void hist.load(); };
  const STANDING_CHIP = standing.kind === "bench"
    ? "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
    : "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300";

  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {toastEl}
      <section className="emp-card overflow-hidden rounded-[22px] border border-subtle bg-surface-1 shadow-raised">
        <div className="emp-hero relative h-28 sm:h-32" style={{ background: HERO_BG.indigo }}><HeroOrbit /></div>
        <div className="relative flex flex-wrap items-center gap-5 px-5 pb-5 sm:px-7 sm:pb-6">
        <span className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center rounded-[26px] border-[5px] border-[var(--surface-1)] bg-gradient-to-br from-indigo-500 to-cyan-400 text-3xl font-extrabold text-[#fff] shadow-lg sm:-mt-14 sm:h-28 sm:w-28">
          {initials(data.name)}
        </span>
        <div className="min-w-0 flex-1 pt-3">
          <h1 className="text-2xl font-extrabold text-primary">{data.name}</h1>
          <div className="mt-0.5 text-sm text-muted">{facts.join(" · ")}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STANDING_CHIP}`}>{standing.label} · {standing.value}</span>
            {traineeFirst && (
              <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 dark:bg-violet-900/30 dark:text-violet-300">
                Joined as trainee · {fmtDateShort(data.trainee_joined_date)}
              </span>
            )}
            {data.date_of_joining && (
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300">
                {traineeFirst ? "Full-time" : "Joined"} · {fmtDateShort(data.date_of_joining)}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-4 border-subtle pt-3 sm:border-l sm:pl-6">
          <Ring pct={strength.percent} size={96} stroke={9} color="#6366f1" labelClass="text-xl text-primary" />
          <div className="max-w-[15rem]">
            <div className="text-base font-bold text-primary">Profile strength</div>
            <div className="text-xs text-muted">{next ? `Next: ${next.label}` : "Complete — nicely done!"}</div>
          </div>
        </div>
        </div>
      </section>

      <UnderTabs<ProfileTab> value={tab} onChange={(k) => setTab(k)} tabs={[
        { key: "journey", label: "Career journey", icon: Rocket },
        { key: "resume", label: `Resume${data.resume ? ` · ${data.resume.percent}%` : ""}`, icon: FileText },
        { key: "details", label: "Personal details", icon: UserRound },
        { key: "skills", label: `Skills (${data.skills?.length || 0})`, icon: Sparkles },
      ]} />
      {tab === "journey" && <MyHistory toast={toast} person={data} onChanged={refresh} compact />}
      {tab === "resume" && <ResumeEditor base="/api/my-workspace/resume" canEdit toast={toast} title="My resume" onSaved={refresh} />}
      {tab === "details" && <MyDetails toast={toast} onChanged={refresh} />}
      {tab === "skills" && (
        <Panel title="Your skills" subtitle="RMG matches you to open positions on these — add or remove them under Personal details"
          action={<button type="button" onClick={() => setTab("details")} className="text-sm font-semibold text-brand-600 hover:underline">Edit skills</button>}>
          {data.skills?.length ? (
            <div className="flex flex-wrap gap-2">
              {data.skills.map((s) => <span key={s} className="rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700 dark:bg-brand-900/30 dark:text-brand-200">{s}</span>)}
            </div>
          ) : <p className="text-sm text-muted">No skills on your record yet.</p>}
          <button type="button" onClick={() => crmNavigate("my-reports")}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline">
            <BarChart3 size={14} /> See how you scored on each topic
          </button>
        </Panel>
      )}
    </div>
  );
}
