/**
 * My Workspace ▸ My history — the career journey (28 Nov 2026).
 *
 * User report: "I updated Avinash's project history but his bench still shows
 * 5.6 years; fix it and redesign this page as best as — employees should want
 * to come back." The server now counts the projects a person records here as
 * time NOT on the bench (`bench_desk._own_projects`); this page shows ONE
 * journey — Karnex projects, the projects / jobs / education / certificates the
 * person added, and the bench gaps — newest first, grouped by year, with a
 * profile-strength meter and next steps that each open the right form.
 *
 * Server: `GET|POST /api/my-workspace/history`, `PUT|DELETE …/history/{id}`.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Award, Briefcase, Building2, Calendar, CheckCircle2, Circle, Coffee, GraduationCap, Info, MapPin, Pencil,
  Plus, Rocket, Sparkles, Trash2, TrendingUp,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../../api";
import { ConfirmModal, ErrorBox } from "../ui";
import { chip, daysText, standingOf, type Person, type TimelineItem } from "../bench/BenchParts";
import { EMPTY_DRAFT, EntryForm, draftOf, spanText, type CareerDraft, type CareerEntry, type CareerKind } from "./EmployeeHistory";
import { fmtDateShort } from "../../../lib/datetime";

type Toast = (m: string, k?: "ok" | "err") => void;

/* ------------------------------------------------------------------ pure */

export type JourneyKind = "karnex" | "bench" | CareerKind;
export type JourneyItem = {
  key: string; kind: JourneyKind; title: string; org: string | null; role: string | null; location: string | null;
  start: string | null; end: string | null; current: boolean; days: number | null; description: string | null;
  skills: string[]; entry: CareerEntry | null; beforeKarnex: boolean;
};

/** One list from the server's timeline (Karnex projects, bench, the person's
 * projects) and the person's other entries (jobs, education, certificates, and
 * any project without a start date), newest first. PURE. */
export function buildJourney(timeline: TimelineItem[], entries: CareerEntry[]): JourneyItem[] {
  const byId = new Map(entries.map((e) => [e.id, e]));
  const inTimeline = new Set<number>();
  const out: JourneyItem[] = [];
  timeline.forEach((t, i) => {
    if (t.kind === "own_project") {
      const e = t.entry_id != null ? byId.get(t.entry_id) || null : null;
      if (t.entry_id != null) inTimeline.add(t.entry_id);
      out.push({ key: `own${t.entry_id ?? i}`, kind: "project", title: t.project || "Project", org: t.customer ?? null,
                 role: t.role ?? null, location: t.location ?? null, start: t.start, end: t.end, current: !!t.live && !t.end,
                 days: t.days, description: e?.description ?? null, skills: e?.skills || t.skills || [], entry: e,
                 beforeKarnex: !!t.before_karnex });
    } else if (t.kind === "bench") {
      out.push({ key: `bench${i}`, kind: "bench", title: "Between projects", org: null, role: null, location: null,
                 start: t.start, end: t.end, current: t.end == null, days: t.days, description: null, skills: [],
                 entry: null, beforeKarnex: false });
    } else {
      out.push({ key: `k${t.project_id ?? i}-${i}`, kind: "karnex", title: t.project || "Karnex project", org: t.customer ?? null,
                 role: t.role ?? null, location: null, start: t.start, end: t.end, current: !!t.live, days: t.days,
                 description: null, skills: [], entry: null, beforeKarnex: false });
    }
  });
  for (const e of entries) {
    if (e.kind === "project" && inTimeline.has(e.id)) continue;
    out.push({ key: `e${e.id}`, kind: e.kind, title: e.title, org: e.organisation, role: e.role, location: e.location,
               start: e.start_date, end: e.is_current ? null : e.end_date, current: e.is_current, days: null,
               description: e.description, skills: e.skills || [], entry: e, beforeKarnex: false });
  }
  const rank = (x: JourneyItem) => (x.current ? "9999-12-31" : x.end || x.start || "0000");
  return out.sort((a, b) => rank(b).localeCompare(rank(a)) || (b.start || "").localeCompare(a.start || ""));
}

/** Items grouped by the year they ended (or "Now" for running ones). PURE. */
export function groupByYear(items: JourneyItem[]): { year: string; items: JourneyItem[] }[] {
  const groups: { year: string; items: JourneyItem[] }[] = [];
  for (const it of items) {
    const y = it.current ? "Now" : (it.end || it.start || "").slice(0, 4) || "Undated";
    const last = groups[groups.length - 1];
    if (last && last.year === y) last.items.push(it); else groups.push({ year: y, items: [it] });
  }
  return groups;
}

export type StrengthCheck = { key: string; label: string; hint: string; done: boolean; weight: number;
                              kind?: CareerKind; entry?: CareerEntry };

/** How complete the person's history is, and the next thing to add. PURE. */
export function historyStrength(entries: CareerEntry[]): { percent: number; checks: StrengthCheck[] } {
  const projects = entries.filter((e) => e.kind === "project");
  const thin = projects.find((p) => (p.description || "").trim().length < 40);
  const noSkills = projects.find((p) => !p.skills?.length);
  const has = (k: CareerKind) => entries.some((e) => e.kind === k);
  const checks: StrengthCheck[] = [
    { key: "project", label: "Add a project you worked on", hint: "Projects are what RMG matches you on.", done: projects.length > 0, weight: 25, kind: "project" },
    { key: "describe", label: thin ? `Describe what you did on ${thin.title}` : "Describe each project", hint: "Two or three lines: what you built, the tools, your part.",
      done: projects.length > 0 && !thin, weight: 20, entry: thin },
    { key: "skills", label: noSkills ? `Add the skills you used on ${noSkills.title}` : "Skills on every project", hint: "Open positions are matched on these skills.",
      done: projects.length > 0 && !noSkills, weight: 15, entry: noSkills },
    { key: "employment", label: "Add your previous jobs", hint: "Companies you worked for before Karnex.", done: has("employment"), weight: 15, kind: "employment" },
    { key: "education", label: "Add your education", hint: "Your degree and college.", done: has("education"), weight: 15, kind: "education" },
    { key: "certification", label: "Add a certificate", hint: "AUTOSAR, ISTQB, cloud… anything you earned.", done: has("certification"), weight: 10, kind: "certification" },
  ];
  return { percent: checks.reduce((s, c) => s + (c.done ? c.weight : 0), 0), checks };
}

/** Every skill named on the person's entries, most used first. PURE. */
export function skillCounts(entries: CareerEntry[]): { name: string; count: number }[] {
  const m = new Map<string, { name: string; count: number }>();
  for (const e of entries) for (const s of e.skills || []) {
    const k = s.trim().toLowerCase();
    if (!k) continue;
    const cur = m.get(k);
    if (cur) cur.count += 1; else m.set(k, { name: s.trim(), count: 1 });
  }
  return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Years from the first project / job (or joining Karnex) to today. PURE. */
export function experienceYears(entries: CareerEntry[], joined: string | null, today = new Date().toISOString().slice(0, 10)): number | null {
  const starts = entries.filter((e) => (e.kind === "project" || e.kind === "employment") && e.start_date).map((e) => e.start_date as string);
  if (joined) starts.push(joined);
  if (!starts.length) return null;
  const first = starts.sort()[0];
  const ms = new Date(`${today}T00:00:00`).getTime() - new Date(`${first}T00:00:00`).getTime();
  return Math.max(0, Math.round((ms / (365.25 * 86400000)) * 10) / 10);
}

/* ------------------------------------------------------------------ look */

const LOOK: Record<JourneyKind, { label: string; icon: LucideIcon; dot: string; tile: string; card: string; tag: string }> = {
  karnex: { label: "Karnex project", icon: Rocket, dot: "bg-brand-600", tile: "from-brand-500 to-indigo-600",
            card: "border-subtle bg-surface-1", tag: "bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200" },
  project: { label: "Your project", icon: Briefcase, dot: "bg-teal-500", tile: "from-teal-500 to-emerald-600",
             card: "border-subtle bg-surface-1", tag: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200" },
  employment: { label: "Job", icon: Building2, dot: "bg-indigo-500", tile: "from-indigo-500 to-blue-700",
                card: "border-subtle bg-surface-1", tag: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200" },
  education: { label: "Education", icon: GraduationCap, dot: "bg-amber-500", tile: "from-amber-500 to-orange-600",
               card: "border-subtle bg-surface-1", tag: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200" },
  certification: { label: "Certificate", icon: Award, dot: "bg-fuchsia-500", tile: "from-fuchsia-500 to-pink-600",
                   card: "border-subtle bg-surface-1", tag: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/40 dark:text-fuchsia-200" },
  bench: { label: "Bench", icon: Coffee, dot: "bg-amber-400", tile: "from-amber-400 to-orange-500",
           card: "border-dashed border-amber-300 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-900/15",
           tag: "bg-amber-200 text-amber-900 dark:bg-amber-800 dark:text-amber-100" },
};

type Filter = "all" | "work" | "project" | "employment" | "education" | "certification" | "bench";
const FILTERS: { key: Filter; label: string; test: (i: JourneyItem) => boolean }[] = [
  { key: "all", label: "Everything", test: () => true },
  { key: "work", label: "All projects", test: (i) => i.kind === "karnex" || i.kind === "project" },
  { key: "employment", label: "Jobs", test: (i) => i.kind === "employment" },
  { key: "education", label: "Education", test: (i) => i.kind === "education" },
  { key: "certification", label: "Certificates", test: (i) => i.kind === "certification" },
  { key: "bench", label: "Bench", test: (i) => i.kind === "bench" },
];

function Ring({ value, size = 92 }: { value: number; size?: number }) {
  const r = (size - 12) / 2; const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={9} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth={9} strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="52%" dominantBaseline="middle" textAnchor="middle" fill="#fff" fontSize={size / 4.2} fontWeight={800}>{v}%</text>
    </svg>
  );
}

/* ------------------------------------------------------------------ page */

type HistoryData = { timeline: TimelineItem[]; entries: CareerEntry[] };

export function MyHistory({ toast, person, onChanged, compact }: {
  toast: Toast; person?: Person; onChanged?: () => void;
  /** My profile (11 Dec 2026) draws its own header card — leave the gradient hero out, keep the add buttons. */
  compact?: boolean;
}) {
  const [data, setData] = useState<HistoryData | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [form, setForm] = useState<{ title: string; initial: CareerDraft; entry: CareerEntry | null } | null>(null);
  const [removing, setRemoving] = useState<CareerEntry | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try { const r = await crmGet<HistoryData>("/api/my-workspace/history"); setData(r.data); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const journey = useMemo(() => (data ? buildJourney(data.timeline, data.entries) : []), [data]);
  const strength = useMemo(() => historyStrength(data?.entries || []), [data]);
  const skills = useMemo(() => skillCounts(data?.entries || []), [data]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <div className="p-4 text-sm text-muted">Loading your career story…</div>;

  const add = (kind: CareerKind = "project") => setForm({ title: kind === "project" ? "Add a project" : `Add — ${LOOK[kind].label}`, initial: { ...EMPTY_DRAFT, kind }, entry: null });
  const edit = (e: CareerEntry) => setForm({ title: `Edit — ${e.title}`, initial: draftOf(e), entry: e });
  const after = async (msg?: string) => { toast(msg || "Saved"); await load(); onChanged?.(); };
  const save = async (d: CareerDraft) => {
    setSaving(true);
    try {
      const r = form?.entry ? await crmPut(`/api/my-workspace/history/${form.entry.id}`, d) : await crmPost("/api/my-workspace/history", d);
      setForm(null); await after(r.message);
    } catch (e) { toast((e as Error).message, "err"); } finally { setSaving(false); }
  };
  const remove = async () => {
    if (!removing) return;
    setSaving(true);
    try { const r = await crmDelete(`/api/my-workspace/history/${removing.id}`); setRemoving(null); await after(r.message || "Removed"); }
    catch (e) { toast((e as Error).message, "err"); } finally { setSaving(false); }
  };

  const projectsCount = journey.filter((i) => i.kind === "karnex" || i.kind === "project").length;
  // Karnex time starts at the trainee date when that came first (bench_desk.karnex_start).
  const karnexSince = person?.karnex_start || person?.trainee_joined_date || person?.date_of_joining || null;
  const traineeFirst = !!(person?.trainee_joined_date && person?.date_of_joining && person.trainee_joined_date < person.date_of_joining);
  const years = experienceYears(data.entries, karnexSince);
  const standing = person ? standingOf(person) : null;
  const next = strength.checks.find((c) => !c.done);
  const shown = journey.filter((i) => FILTERS.find((f) => f.key === filter)!.test(i));
  const counts = Object.fromEntries(FILTERS.map((f) => [f.key, journey.filter(f.test).length])) as Record<Filter, number>;
  const runCheck = (c: StrengthCheck) => (c.entry ? edit(c.entry) : add(c.kind || "project"));

  return (
    <div className="space-y-4">
      {/* hero */}
      {!compact && <section className="relative overflow-hidden rounded-card bg-gradient-to-br from-teal-600 via-indigo-600 to-violet-700 p-5 text-[#fff] shadow-raised sm:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-teal-300/20 blur-2xl" />
        <div className="relative flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">Your career story</div>
            <h2 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">
              {years != null ? `${years} years` : "Your journey"}{projectsCount ? ` · ${projectsCount} project${projectsCount === 1 ? "" : "s"}` : ""}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-white/90">
              Every project you add here goes on your record: RMG matches you to open positions from it, your resume
              reads it, and the time you spent on a project no longer counts as bench.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" onClick={() => add("project")}
                className="inline-flex items-center gap-1.5 rounded-control bg-[#fff] px-4 py-2 text-sm font-bold text-[#4338ca] shadow-raised hover:brightness-95">
                <Plus size={15} /> Add a project
              </button>
              {(["employment", "education", "certification"] as CareerKind[]).map((k) => {
                const L = LOOK[k];
                return (
                  <button key={k} type="button" onClick={() => add(k)}
                    className="inline-flex items-center gap-1.5 rounded-control bg-white/15 px-3 py-2 text-sm font-semibold ring-1 ring-inset ring-white/30 hover:bg-white/25">
                    <L.icon size={14} /> {k === "employment" ? "Add a job" : k === "education" ? "Add education" : "Add a certificate"}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-4 rounded-card bg-white/10 p-4 ring-1 ring-inset ring-white/20 backdrop-blur-sm">
            <Ring value={strength.percent} />
            <div className="max-w-[14rem]">
              <div className="text-xs font-bold uppercase tracking-wide text-white/80">Profile strength</div>
              <div className="mt-1 text-sm font-semibold">{strength.percent >= 100 ? "Complete — nicely done!" : strength.percent >= 60 ? "Almost there" : "Let's build it up"}</div>
              {next && (
                <button type="button" onClick={() => runCheck(next)} className="mt-2 inline-flex items-center gap-1 text-left text-xs font-semibold text-white underline-offset-2 hover:underline">
                  <Sparkles size={12} className="shrink-0" /> Next: {next.label}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>}

      {/* stat strip (the full page; My profile shows these in its side column) */}
      {!compact && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={TrendingUp} tone="from-indigo-500 to-violet-600" label="Experience" value={years != null ? `${years} yrs` : "—"}
          sub={karnexSince
            ? `with Karnex since ${fmtDateShort(karnexSince)}${traineeFirst ? ` (trainee) · full-time from ${fmtDateShort(person!.date_of_joining)}` : ""}`
            : "from your first project"} />
        <StatCard icon={Briefcase} tone="from-teal-500 to-emerald-600" label="Projects" value={String(projectsCount)}
          sub={`${journey.filter((i) => i.kind === "karnex").length} Karnex · ${journey.filter((i) => i.kind === "project").length} recorded by you`} />
        <StatCard icon={Sparkles} tone="from-fuchsia-500 to-pink-600" label="Skills on record" value={String(skills.length)}
          sub={skills.slice(0, 3).map((s) => s.name).join(" · ") || "add skills to your projects"} />
        {standing ? (
          <StatCard icon={standing.kind === "bench" ? Coffee : Rocket}
            tone={standing.kind === "bench" ? "from-amber-400 to-orange-500" : "from-emerald-500 to-teal-600"}
            label={standing.label} value={standing.value} sub={standing.sub || "—"} />
        ) : <StatCard icon={Calendar} tone="from-slate-400 to-slate-600" label="Entries" value={String(data.entries.length)} sub="on your history" />}
      </div>}

      <div className={`grid gap-4 ${compact ? "lg:grid-cols-[minmax(0,1fr)_24rem]" : "lg:grid-cols-[minmax(0,1fr)_20rem]"}`}>
        {/* journey */}
        <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-primary">{compact ? "Career journey" : "Your journey"}</h3>
              <p className="text-xs text-muted">{compact
                ? "Karnex adds your time here; you add what came before and any project you were on"
                : "Karnex projects come from the company; the rest you add and keep up to date."}</p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Show">
              {FILTERS.filter((f) => f.key === "all" || counts[f.key]).map((f) => (
                <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${filter === f.key ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
                  {f.label} <span className="opacity-75">{counts[f.key]}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-muted">
            {(["karnex", "project", "bench"] as JourneyKind[]).map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${LOOK[k].dot}`} />{LOOK[k].label}</span>
            ))}
          </div>

          {shown.length === 0 ? (
            <div className="mt-6 rounded-card border border-dashed border-subtle p-8 text-center">
              <Rocket size={28} className="mx-auto text-brand-600" />
              <p className="mt-2 text-sm font-semibold text-primary">Start your story</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-muted">Add the projects you worked on — at Karnex, at a customer or before you joined. It takes a minute and RMG sees it straight away.</p>
              <button type="button" onClick={() => add("project")} className="mt-3 inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-4 py-2 text-sm font-bold text-white hover:bg-brand-700"><Plus size={14} /> Add my first project</button>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {groupByYear(shown).map((g) => (
                <div key={g.year}>
                  <div className="mb-2 flex items-center gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${g.year === "Now" ? "bg-emerald-600 text-white" : "bg-surface-2 text-secondary"}`}>{g.year}</span>
                    <span className="flex-1 border-t border-subtle" />
                  </div>
                  <ol className="relative space-y-3 border-l-2 border-subtle pl-6">
                    {g.items.map((it) => <JourneyCard key={it.key} it={it} onEdit={edit} onRemove={setRemoving} />)}
                  </ol>
                </div>
              ))}
            </div>
          )}
          {compact && shown.length > 0 && (
            <div className="mt-5">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Add to your story</div>
              <div className="rounded-card border border-dashed border-subtle p-4">
                <div className="font-bold text-primary">Your previous jobs, projects and studies</div>
                <p className="text-sm text-muted">Companies you worked for and what you built — this is what RMG reads first.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => add("employment")}
                    className="inline-flex items-center gap-1.5 rounded-control bg-brand-600 px-3 py-2 text-sm font-bold text-white hover:bg-brand-700"><Plus size={14} /> Add a job</button>
                  <button type="button" onClick={() => add("project")}
                    className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface-1 px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-2"><Plus size={14} /> Add a project</button>
                  <button type="button" onClick={() => add("education")}
                    className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface-1 px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-2"><Plus size={14} /> Add education</button>
                  <button type="button" onClick={() => add("certification")}
                    className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface-1 px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-2"><Plus size={14} /> Add a certificate</button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* aside */}
        <aside className="space-y-4">
          {compact && karnexSince && (
            <section className="rounded-card border border-subtle bg-surface-1 p-5 shadow-raised">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Time with Karnex</div>
              <div className="mt-1 text-3xl font-extrabold text-primary">{monthsLength(karnexSince)}</div>
              <div className="text-sm text-muted">
                since {fmtDateShort(karnexSince)}{traineeFirst ? ` (trainee) · full-time from ${fmtDateShort(person!.date_of_joining)}` : ""}
              </div>
            </section>
          )}
          {compact && standing && (
            <section className="rounded-card border border-subtle bg-surface-1 p-5 shadow-raised">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{standing.label}</div>
              <div className={`mt-1 text-2xl font-extrabold ${standing.kind === "bench" ? "text-amber-600 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-300"}`}>{standing.value}</div>
              {standing.sub && <div className="text-sm text-muted">{standing.sub}</div>}
              {standing.kind === "bench" && (
                <button type="button" onClick={() => add("project")} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 hover:underline"><Plus size={13} /> I was on a project in this time</button>
              )}
            </section>
          )}
          <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary">{compact ? "Finish your profile" : "Complete your profile"}</h3>
              <span className="text-xs font-bold text-brand-700 dark:text-brand-300">{strength.percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-indigo-600" style={{ width: `${strength.percent}%` }} />
            </div>
            <ul className="mt-3 space-y-2">
              {strength.checks.map((c) => (
                <li key={c.key}>
                  <button type="button" disabled={c.done} onClick={() => runCheck(c)}
                    className={`flex w-full items-start gap-2 rounded-control p-2 text-left ${c.done ? "" : "hover:bg-surface-2"}`}>
                    {c.done ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" /> : <Circle size={16} className="mt-0.5 shrink-0 text-muted" />}
                    <span className="min-w-0">
                      <span className={`block text-xs font-semibold ${c.done ? "text-muted line-through" : "text-primary"}`}>{c.label}</span>
                      {!c.done && <span className="block text-[11px] text-muted">{c.hint}</span>}
                    </span>
                    {!c.done && <span className="ml-auto shrink-0 text-[11px] font-bold text-brand-700 dark:text-brand-300">+{c.weight}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {!compact && <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
            <h3 className="text-sm font-bold text-primary">Skills you have used</h3>
            {skills.length === 0 ? <p className="mt-2 text-xs text-muted">Add the skills on each project — open positions are matched on them.</p> : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {skills.slice(0, 24).map((s) => (
                  <span key={s.name} className={`${chip} bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200`}>
                    {s.name}{s.count > 1 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] text-white">{s.count}</span>}
                  </span>
                ))}
              </div>
            )}
          </section>}

          <section className="rounded-card border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-900 dark:border-sky-900 dark:bg-sky-900/20 dark:text-sky-100">
            <div className="flex items-center gap-1.5 font-bold"><Info size={14} /> How your bench time is counted</div>
            <p className="mt-1.5 leading-relaxed">
              Bench = days at Karnex with no project — neither a Karnex assignment nor a project you recorded here.
              {standing?.kind === "bench" && <> You read <b>{standing.value}</b>{standing.sub ? ` (${standing.sub})` : ""}.</>}
              {" "}If you were on a project in that time, add it and the bench shortens at once.
            </p>
            <button type="button" onClick={() => add("project")} className="mt-2 inline-flex items-center gap-1 font-bold text-sky-800 underline-offset-2 hover:underline dark:text-sky-200"><Plus size={12} /> Add a project I was on</button>
          </section>
        </aside>
      </div>

      {form && <EntryForm title={form.title} initial={form.initial} saving={saving} onClose={() => setForm(null)} onSave={save} />}
      {removing && (
        <ConfirmModal title="Remove this entry?" message={`"${removing.title}" will be removed from your history. This cannot be undone.`}
          confirmLabel="Remove" danger onClose={() => setRemoving(null)} onConfirm={() => void remove()} busy={saving} />
      )}
    </div>
  );
}

/** "11 mos" / "2 yrs 3 mos" from a date to today. PURE. */
export function monthsLength(since: string, today: Date = new Date()): string {
  const a = new Date(`${since}T00:00:00`);
  const b = new Date(today); b.setDate(b.getDate() + 1);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  months = Math.max(0, months);
  if (months < 1) return "under a month";
  const y = Math.floor(months / 12); const m = months % 12;
  return [y ? `${y} yr${y > 1 ? "s" : ""}` : "", m ? `${m} mo${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ");
}

function StatCard({ icon: Icon, tone, label, value, sub }: { icon: LucideIcon; tone: string; label: string; value: string; sub: string }) {
  return (
    <div className="flex items-center gap-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-gradient-to-br text-[#fff] ${tone}`}><Icon size={20} /></span>
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</div>
        <div className="truncate text-lg font-extrabold text-primary" title={value}>{value}</div>
        <div className="truncate text-[11px] text-secondary" title={sub}>{sub}</div>
      </div>
    </div>
  );
}

function JourneyCard({ it, onEdit, onRemove }: { it: JourneyItem; onEdit: (e: CareerEntry) => void; onRemove: (e: CareerEntry) => void }) {
  const L = LOOK[it.kind];
  const bench = it.kind === "bench";
  const span = spanText(it.start, it.end, it.current);
  return (
    <li className="relative">
      <span className={`absolute -left-[33px] top-3 flex h-6 w-6 items-center justify-center rounded-full text-white ring-4 ring-surface-1 ${L.dot}`}><L.icon size={12} /></span>
      <article className={`rounded-card border p-4 ${L.card} ${bench ? "" : "shadow-raised transition hover:-translate-y-0.5"}`}>
        <div className="flex flex-wrap items-start gap-3">
          {!bench && <span className={`hidden h-10 w-10 shrink-0 items-center justify-center rounded-control bg-gradient-to-br text-[#fff] sm:flex ${L.tile}`}><L.icon size={18} /></span>}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className={`text-sm font-bold ${bench ? "text-amber-900 dark:text-amber-100" : "text-primary"}`}>{it.title}</h4>
              <span className={`${chip} ${L.tag}`}>{L.label}</span>
              {it.current && !bench && <span className={`${chip} bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200`}>Current</span>}
              {bench && it.current && <span className={`${chip} bg-amber-500 text-white`}>Now</span>}
              {it.beforeKarnex && <span className={`${chip} bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300`}>Before Karnex</span>}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-secondary">
              {it.org && <span className="inline-flex items-center gap-1"><Building2 size={11} />{it.org}</span>}
              {it.role && <span>{it.role}</span>}
              {it.location && <span className="inline-flex items-center gap-1"><MapPin size={11} />{it.location}</span>}
              {(span || it.days != null) && (
                <span className="inline-flex items-center gap-1 text-muted"><Calendar size={11} />
                  {span || `${fmtDateShort(it.start) || "—"} → ${it.end ? fmtDateShort(it.end) : "today"}`}
                  {bench && !span && it.days != null ? ` · ${daysText(it.days)}` : ""}
                </span>
              )}
            </div>
            {bench && it.current && (
              <p className="mt-2 text-xs text-amber-900/90 dark:text-amber-100/90">Were you on a project in this time? Add it and this period shortens.</p>
            )}
            {it.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-secondary">{it.description}</p>}
            {it.skills.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {it.skills.map((s) => <span key={s} className={`${chip} bg-surface-2 text-secondary`}>{s}</span>)}
              </div>
            )}
            {it.entry && !it.description && it.kind === "project" && (
              <button type="button" onClick={() => onEdit(it.entry!)} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                <Plus size={12} /> Describe what you did
              </button>
            )}
          </div>
          {it.entry && (
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={() => onEdit(it.entry!)} className="rounded-control p-1.5 text-secondary hover:bg-surface-2" title="Edit" aria-label={`Edit ${it.title}`}><Pencil size={14} /></button>
              <button type="button" onClick={() => onRemove(it.entry!)} className="rounded-control p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20" title="Remove" aria-label={`Remove ${it.title}`}><Trash2 size={14} /></button>
            </div>
          )}
        </div>
      </article>
    </li>
  );
}
