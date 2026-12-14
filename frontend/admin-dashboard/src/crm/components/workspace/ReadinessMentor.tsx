/**
 * The "ready for a project" meter and the mentor / buddy screens (11 Dec 2026).
 * Server: B-V2 `services/readiness_rules.py`, `services/mentors.py`, `routers/crm/mentors.py`.
 *
 * - `ReadinessCard` — the meter: a ring, six parts (courses · tests · AI interview ·
 *   skills · resume · mentor rating) and what is left.
 * - `MyReadinessCard` / `MyMentorCard` — the employee's own (Home, My profile).
 * - `PersonMentorPanel` — a person's page for RMG / HR / the manager (Bench, My team):
 *   readiness, the mentor, Assign / Change mentor, the weekly check-ins.
 * - `MyMenteesPage` — route `my-mentees`: the people this login mentors, this week's check-in.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, HeartHandshake, MessageSquareText, Pencil, Star, UserPlus, X } from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../../api";
import { CrmLink } from "../../router";
import { Modal, ErrorBox, inputCls, useToast } from "../ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox } from "../dialogKit";
import { LoadingBlock, PageTitle, Panel, Ring } from "../../pages/employee/parts";

export type ReadinessPart = { key: string; label: string; weight: number; percent: number; points: number; detail: string; next: string; done: boolean };
export type Readiness = { total: number; level: { key: string; label: string; tone: string }; parts?: ReadinessPart[]; next_steps?: string[] };
export type Checkin = {
  id: number; week_start: string; rating: number; rating_words: string; went_well: string | null; to_improve: string | null;
  next_goal: string | null; mentor_name?: string | null; written_by_name?: string | null; updated_at?: string | null;
};
export type MentorCardData = {
  mentor: { id: number; name: string; email?: string | null; since: string | null; note?: string | null; assigned_by_name?: string | null } | null;
  this_week_done: boolean; week_start: string; checkins: Checkin[]; average: number | null;
  readiness?: Readiness; can?: { manage: boolean; checkin: boolean }; rating_words?: Record<string, string>;
};

const LEVEL_HEX: Record<string, string> = { ready: "#16a34a", almost: "#f59e0b", starting: "#2563eb" };
const LEVEL_CHIP: Record<string, string> = {
  ready: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  almost: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  starting: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200",
};
export const RATING_WORDS: Record<number, string> = { 1: "Needs a lot of help", 2: "Struggling", 3: "On track", 4: "Doing well", 5: "Excellent" };

const fmtWeek = (iso: string) => {
  const d = new Date(iso);
  return `Week of ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
};

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex" aria-label={`${value} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? "fill-amber-400 text-amber-400" : "text-slate-300 dark:text-slate-600"} />
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ the meter */

export function ReadinessCard({ data, title = "Ready for a project", compact = false, mine = false }: {
  data: Readiness; title?: string; compact?: boolean; mine?: boolean;
}) {
  const hex = LEVEL_HEX[data.level.key] || "#2563eb";
  return (
    <Panel title={title} subtitle={mine ? "How close you are to being put on a customer project" : "How close they are to a customer project"}
      action={<span className={`rounded-full px-2.5 py-1 text-xs font-bold ${LEVEL_CHIP[data.level.key] || LEVEL_CHIP.starting}`}>{data.level.label}</span>}>
      <div className={`flex ${compact ? "items-center gap-4" : "flex-col gap-4 sm:flex-row sm:items-start"}`}>
        <Ring pct={data.total} size={compact ? 72 : 96} stroke={compact ? 7 : 9} color={hex} label={`${Math.round(data.total)}`} labelClass={compact ? "text-lg text-primary" : "text-2xl text-primary"} />
        <div className="min-w-0 flex-1 space-y-2">
          {(data.parts || []).map((p) => (
            <div key={p.key}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                  {p.done ? <CheckCircle2 size={13} className="text-emerald-600" /> : <Circle size={13} className="text-muted" />}
                  {p.label}<span className="font-normal text-muted">· {p.weight} pts</span>
                </span>
                <span className="text-muted">{p.detail}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, p.percent))}%`, background: hex }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      {!compact && (data.next_steps || []).length > 0 && (
        <div className="mt-4 rounded-xl bg-surface-2 p-3">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{mine ? "What's left for you" : "What's left"}</div>
          <ul className="mt-1.5 space-y-1 text-sm text-secondary">
            {(data.next_steps || []).map((s) => <li key={s}>• {s}</li>)}
          </ul>
        </div>
      )}
    </Panel>
  );
}

export function MyReadinessCard({ compact = false }: { compact?: boolean }) {
  const [d, setD] = useState<Readiness | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    crmGet<Readiness>("/api/my-workspace/readiness").then((r) => { if (alive) setD(r.data); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  if (failed) return null;
  if (!d) return <LoadingBlock />;
  return <ReadinessCard data={d} compact={compact} mine />;
}

/* ------------------------------------------------------------------ the person's own mentor */

export function MyMentorCard() {
  const [d, setD] = useState<MentorCardData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    crmGet<MentorCardData>("/api/my-workspace/mentor").then((r) => { if (alive) setD(r.data); }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);
  if (failed) return null;
  if (!d) return <LoadingBlock />;
  const last = d.checkins[0];
  return (
    <Panel title="My mentor" subtitle={d.mentor ? `Since ${d.mentor.since ? new Date(d.mentor.since).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}` : undefined}>
      {!d.mentor ? (
        <p className="text-sm text-muted">No mentor yet. RMG, HR or your manager can give you one — a buddy who checks in every week.</p>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-pink-500 to-rose-600 text-white"><HeartHandshake size={18} /></span>
            <div className="min-w-0"><div className="font-bold text-primary">{d.mentor.name}</div>
              {d.mentor.email && <a className="text-xs text-brand-700 hover:underline dark:text-brand-300" href={`mailto:${d.mentor.email}`}>{d.mentor.email}</a>}</div>
            {d.average != null && <div className="ml-auto text-right"><Stars value={d.average} /><div className="text-[11px] text-muted">last 4 weeks</div></div>}
          </div>
          {last ? <CheckinView c={last} /> : <p className="text-sm text-muted">Your first weekly check-in will show here.</p>}
        </div>
      )}
    </Panel>
  );
}

export function CheckinView({ c }: { c: Checkin }) {
  return (
    <div className="rounded-xl border border-subtle p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold text-secondary">{fmtWeek(c.week_start)}</span>
        <span className="inline-flex items-center gap-1.5"><Stars value={c.rating} /><span className="text-xs text-secondary">{c.rating_words}</span></span>
      </div>
      {c.went_well && <p className="mt-2"><b className="text-emerald-700 dark:text-emerald-300">Went well:</b> {c.went_well}</p>}
      {c.to_improve && <p className="mt-1"><b className="text-amber-700 dark:text-amber-300">To improve:</b> {c.to_improve}</p>}
      {c.next_goal && <p className="mt-1"><b className="text-brand-700 dark:text-brand-300">Next week:</b> {c.next_goal}</p>}
      {(c.written_by_name || c.mentor_name) && <p className="mt-1 text-[11px] text-muted">— {c.written_by_name || c.mentor_name}</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ dialogs */

/** Problems with a check-in, in the mentor's words — the server's rule. PURE. */
export function checkinProblem(rating: number, wentWell: string, toImprove: string): string | null {
  if (!(rating >= 1 && rating <= 5)) return "Give a rating";
  if ((wentWell.trim() + toImprove.trim()).length < 10) return "Write a line about how the week went";
  return null;
}

export function CheckinDialog({ employeeId, name, existing, onClose, onDone }: {
  employeeId: number; name: string; existing?: Checkin | null; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [well, setWell] = useState(existing?.went_well || "");
  const [improve, setImprove] = useState(existing?.to_improve || "");
  const [goal, setGoal] = useState(existing?.next_goal || "");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const problem = checkinProblem(rating, well, improve);
  const save = async () => {
    if (busy || problem) return;
    setBusy(true);
    setFailure("");
    try {
      const r = await crmPost(`/api/mentors/${employeeId}/checkins`, {
        rating, went_well: well.trim() || null, to_improve: improve.trim() || null, next_goal: goal.trim() || null,
      });
      onDone(r.message || "Check-in saved");
    } catch (e) { setFailure((e as Error).message); setBusy(false); }
  };
  return (
    <Modal title="Weekly check-in" onClose={onClose} medium dirty={!!(well || improve || goal)}
      hero={<DialogHero tone="fuchsia" icon={MessageSquareText} eyebrow="Mentor check-in" title={`How was ${name.split(" ")[0]}'s week?`}
        subtitle="They see it on their Home page." person={{ name }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="fuchsia" label="Save check-in" disabled={!!problem}
        onConfirm={() => void save()} hint={problem || undefined} />}>
      <div className="space-y-4">
        <DialogSection n={1} title="Rating" tone="fuchsia" done={rating > 0}>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((v) => (
              <button key={v} type="button" role="radio" aria-checked={rating === v} onClick={() => setRating(v)}
                className={`flex min-w-[96px] flex-col items-center rounded-xl border px-3 py-2 ${rating === v ? "border-fuchsia-500 bg-fuchsia-50 ring-2 ring-fuchsia-500 dark:bg-fuchsia-950/30" : "border-subtle"}`}>
                <Stars value={v} size={13} /><span className="mt-1 text-[11px] font-semibold text-secondary">{RATING_WORDS[v]}</span>
              </button>
            ))}
          </div>
        </DialogSection>
        <DialogSection n={2} title="The week" tone="fuchsia" done={!problem}>
          <ReasonBox id="ck-well" label="What went well" value={well} onChange={setWell} tone="fuchsia" rows={2} max={2000}
            picks={["Finished the module on time", "Good questions in the review", "Helped a teammate"]} />
          <div className="mt-3">
            <ReasonBox id="ck-improve" label="What to improve" value={improve} onChange={setImprove} tone="fuchsia" rows={2} max={2000}
              picks={["Log daily work every day", "Ask for help sooner", "Practise coding questions"]} />
          </div>
          <label className="mt-3 block text-xs font-semibold text-secondary">Goal for next week (optional)
            <input className={`${inputCls} mt-1`} value={goal} onChange={(e) => setGoal(e.target.value)} maxLength={1000} placeholder="e.g. Finish CAN module and take its test" />
          </label>
        </DialogSection>
        <DialogFailure message={failure} />
      </div>
    </Modal>
  );
}

type Opt = { id: number; name: string; code?: string | null; designation?: string | null };

export function AssignMentorDialog({ employeeId, name, current, onClose, onDone }: {
  employeeId: number; name: string; current?: MentorCardData["mentor"]; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [opts, setOpts] = useState<Opt[] | null>(null);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<number | null>(current?.id ?? null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  useEffect(() => { crmGet<Opt[]>("/api/mentors/options").then((r) => setOpts(r.data || [])).catch(() => setOpts([])); }, []);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (opts || []).filter((o) => o.id !== employeeId && (!t || `${o.name} ${o.code || ""} ${o.designation || ""}`.toLowerCase().includes(t))).slice(0, 60);
  }, [opts, q, employeeId]);
  const save = async () => {
    if (busy || !pick) return;
    setBusy(true);
    try {
      const r = await crmPut(`/api/mentors/${employeeId}`, { mentor_employee_id: pick, note: note.trim() || null });
      onDone(r.message || "Mentor assigned");
    } catch (e) { setFailure((e as Error).message); setBusy(false); }
  };
  return (
    <Modal title="Assign a mentor" onClose={onClose} medium
      hero={<DialogHero tone="fuchsia" icon={UserPlus} eyebrow="Mentor / buddy" title={`${current ? "Change" : "Assign"} ${name.split(" ")[0]}'s mentor`}
        subtitle="The mentor writes a short check-in every week; reminders go out on Friday." person={{ name }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="fuchsia" label={current ? "Change mentor" : "Assign mentor"} disabled={!pick}
        onConfirm={() => void save()} hint={!pick ? "Pick a mentor" : undefined} />}>
      <div className="space-y-3">
        <input className={inputCls} placeholder="Search by name, Emp ID or designation" value={q} onChange={(e) => setQ(e.target.value)} />
        {!opts ? <LoadingBlock /> : (
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {shown.map((o) => (
              <button key={o.id} type="button" onClick={() => setPick(o.id)} aria-pressed={pick === o.id}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${pick === o.id ? "bg-fuchsia-50 ring-2 ring-fuchsia-500 dark:bg-fuchsia-950/30" : "hover:bg-surface-2"}`}>
                <span className="font-semibold text-primary">{o.name}</span>
                <span className="text-xs text-secondary">{[o.designation, o.code].filter(Boolean).join(" · ")}</span>
              </button>
            ))}
          </div>
        )}
        <label className="block text-xs font-semibold text-secondary">Note for the mentor (optional)
          <input className={`${inputCls} mt-1`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Focus on AUTOSAR basics" />
        </label>
        <DialogFailure message={failure} />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ a person's page (staff) */

export function PersonMentorPanel({ employeeId, name }: { employeeId: number; name: string }) {
  const [d, setD] = useState<MentorCardData | null>(null);
  const [error, setError] = useState("");
  const [toastEl, toast] = useToast();
  const [dlg, setDlg] = useState<null | "assign" | "checkin">(null);
  const load = useCallback(async () => {
    setError("");
    try { setD((await crmGet<MentorCardData>(`/api/mentors/${employeeId}`)).data); } catch (e) { setError((e as Error).message); }
  }, [employeeId]);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!d) return <LoadingBlock />;
  const done = (m: string) => { setDlg(null); toast(m); void load(); };
  const thisWeek = d.this_week_done ? d.checkins[0] : null;
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {toastEl}
      {d.readiness && <ReadinessCard data={d.readiness} />}
      <Panel title="Mentor / buddy" subtitle={d.mentor ? `Assigned by ${d.mentor.assigned_by_name || "—"}` : "No mentor yet"}
        action={(
          <div className="flex gap-1.5">
            {d.can?.manage && (
              <button type="button" onClick={() => setDlg("assign")} className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-fuchsia-700 ring-1 ring-subtle hover:bg-surface-2 dark:text-fuchsia-300">
                {d.mentor ? <><Pencil size={13} /> Change</> : <><UserPlus size={13} /> Assign mentor</>}
              </button>
            )}
            {d.can?.manage && d.mentor && (
              <button type="button" title="Remove mentor" onClick={async () => {
                try { const r = await crmDelete(`/api/mentors/${employeeId}`); toast(r.message || "Removed"); void load(); } catch (e) { toast((e as Error).message, "err"); }
              }} className="grid h-8 w-8 place-items-center rounded-lg text-rose-600 ring-1 ring-subtle"><X size={13} /></button>
            )}
          </div>
        )}>
        {d.mentor && (
          <div className="mb-3 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-pink-500 to-rose-600 text-white"><HeartHandshake size={18} /></span>
            <div className="min-w-0"><div className="font-bold text-primary">{d.mentor.name}</div>
              <div className="text-xs text-muted">Since {d.mentor.since ? new Date(d.mentor.since).toLocaleDateString("en-IN") : "—"}{d.mentor.note ? ` · ${d.mentor.note}` : ""}</div></div>
            {d.average != null && <div className="ml-auto"><Stars value={d.average} /></div>}
          </div>
        )}
        {d.can?.checkin && (
          <button type="button" onClick={() => setDlg("checkin")}
            className={`mb-3 inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-bold ${thisWeek ? "text-secondary ring-1 ring-subtle" : "bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white"}`}>
            <MessageSquareText size={15} /> {thisWeek ? "Edit this week's check-in" : "Write this week's check-in"}
          </button>
        )}
        {d.checkins.length === 0 ? <p className="text-sm text-muted">No check-ins yet.</p> : (
          <div className="space-y-2">{d.checkins.map((c) => <CheckinView key={c.id} c={c} />)}</div>
        )}
      </Panel>
      {dlg === "assign" && <AssignMentorDialog employeeId={employeeId} name={name} current={d.mentor} onClose={() => setDlg(null)} onDone={done} />}
      {dlg === "checkin" && <CheckinDialog employeeId={employeeId} name={name} existing={thisWeek} onClose={() => setDlg(null)} onDone={done} />}
    </div>
  );
}

/* ------------------------------------------------------------------ my mentees */

type Mentee = { id: number; name: string; code?: string | null; since: string; this_week_done: boolean; last: Checkin | null; readiness: Readiness };

export function MyMenteesPage() {
  const [rows, setRows] = useState<Mentee[] | null>(null);
  const [error, setError] = useState("");
  const [toastEl, toast] = useToast();
  const [writing, setWriting] = useState<Mentee | null>(null);
  const load = useCallback(async () => {
    setError("");
    try { setRows((await crmGet<Mentee[]>("/api/my-workspace/mentees")).data || []); } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  const due = (rows || []).filter((r) => !r.this_week_done).length;
  return (
    <div className="mx-auto max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My team" accent="rose" title="My mentees" subtitle={rows ? `${rows.length} people · ${due ? `${due} check-in${due > 1 ? "s" : ""} to write this week` : "every check-in written this week"}` : undefined} />
      {!rows ? <LoadingBlock /> : rows.length === 0 ? (
        <Panel><p className="text-sm text-muted">You are not anyone's mentor yet. RMG, HR or a manager assigns mentors from the person's page.</p></Panel>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map((m) => (
            <section key={m.id} className="rounded-card border border-subtle bg-surface-1 p-5 shadow-raised">
              <div className="flex items-start gap-3">
                <Ring pct={m.readiness.total} size={56} stroke={6} color={LEVEL_HEX[m.readiness.level.key] || "#2563eb"} label={`${Math.round(m.readiness.total)}`} labelClass="text-sm text-primary" />
                <div className="min-w-0 flex-1">
                  <CrmLink to={`my-team/${m.id}`} className="font-bold text-primary hover:underline">{m.name}</CrmLink>
                  <div className="text-xs text-muted">{m.code ? `${m.code} · ` : ""}{m.readiness.level.label}</div>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${m.this_week_done ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"}`}>
                  {m.this_week_done ? "Done this week" : "Check-in due"}
                </span>
              </div>
              <div className="mt-3">{m.last ? <CheckinView c={m.last} /> : <p className="text-sm text-muted">No check-in yet.</p>}</div>
              <button type="button" onClick={() => setWriting(m)}
                className={`mt-3 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-bold ${m.this_week_done ? "text-secondary ring-1 ring-subtle" : "bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white"}`}>
                <MessageSquareText size={15} /> {m.this_week_done ? "Edit this week's check-in" : "Write this week's check-in"}
              </button>
            </section>
          ))}
        </div>
      )}
      {writing && (
        <CheckinDialog employeeId={writing.id} name={writing.name} existing={writing.this_week_done ? writing.last : null}
          onClose={() => setWriting(null)} onDone={(msg) => { setWriting(null); toast(msg); void load(); }} />
      )}
    </div>
  );
}
