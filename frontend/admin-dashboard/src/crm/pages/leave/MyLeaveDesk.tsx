/**
 * Leave (11 Dec 2026, user ask "like Keka"): the person's balances, Apply leave,
 * their requests, and — for a reporting manager — the team's requests to approve.
 * Route `my-leave`; `?tab=mine | team`, `?focus=<request id>` (the bell link).
 * Server: B-V2 `routers/crm/leave_desk.py` (`/api/leave/me`, `/api/leave/team`).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, CalendarCheck2, CalendarDays, CalendarPlus, Check, Clock, Info, Palmtree, Send, UserCheck, Users, X, XCircle,
} from "lucide-react";
import { crmGet, crmPost } from "../../api";
import { usePageTab } from "../../lib/pageState";
import { HolidayCalendarView, NextHolidaysCard } from "./HolidayCalendar";
import { Modal, useToast, inputCls, ErrorBox } from "../../components/ui";
import { DecisionDialog, DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox, WhatHappens, useCtrlEnter, type DecisionSpec } from "../../components/dialogKit";
import { LoadingBlock, NotLinked, PageTitle, Panel, UnderTabs } from "../employee/parts";
import { LongWeekendTip, MonthCalendarCard } from "../employee/extras";
import {
  STATUS_LOOK, absenceText, applyCheck, canCancel, daysByMonth, fmtDays, isAbsence, isoOf, leaveLabel, ruleWords, sumDays, whenText,
  type LeaveApp, type LeaveCard, type LeaveSummary, type Period,
} from "./leaveModel";

const todayIso = () => isoOf(new Date());

/* ------------------------------------------------------------------ cards */

const CARD_TONES = [
  "from-teal-500 to-emerald-600", "from-indigo-500 to-violet-600", "from-sky-500 to-blue-600", "from-amber-500 to-orange-600",
];

function BalanceCard({ c, i, onApply }: { c: LeaveCard; i: number; onApply: () => void }) {
  const total = c.unlimited ? 0 : c.accrued + c.carried;
  const usedPct = total > 0 ? Math.min(100, ((c.taken + c.pending) / total) * 100) : 0;
  const absence = isAbsence(c.name);
  return (
    <div className={`flex flex-col rounded-card border bg-surface-1 p-5 shadow-raised ${absence ? "border-rose-300 dark:border-rose-800" : "border-subtle"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-sm font-bold ${absence ? "text-rose-600 dark:text-rose-400" : "text-primary"}`}>{leaveLabel(c.name)}</div>
          <div className="mt-0.5 text-xs text-muted">{ruleWords(c)}</div>
        </div>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-white ${absence ? "from-rose-500 to-red-600" : CARD_TONES[i % CARD_TONES.length]}`}>
          {absence ? <AlertTriangle size={17} /> : <Palmtree size={17} />}
        </span>
      </div>
      <div className="mt-4 flex items-end gap-2">
        <span className="text-4xl font-extrabold leading-none text-primary">{c.unlimited ? "∞" : fmtNum(c.available ?? 0)}</span>
        <span className="pb-1 text-sm text-muted">{c.unlimited ? "no limit" : "available"}</span>
      </div>
      {!c.unlimited && (
        <div className="mt-3">
          <div className="h-2 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${usedPct}%` }} />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted">
            <span>Credited {fmtNum(c.accrued)}</span>
            {c.carried > 0 && <span>Carried {fmtNum(c.carried)}</span>}
            <span>Taken {fmtNum(c.taken)}</span>
            {c.pending > 0 && <span className="font-semibold text-amber-700 dark:text-amber-300">Waiting {fmtNum(c.pending)}</span>}
          </div>
        </div>
      )}
      {c.unlimited && (c.taken > 0 || c.pending > 0) && (
        <div className="mt-3 text-[11px] text-muted">Taken {fmtNum(c.taken)} this year{c.pending ? ` · waiting ${fmtNum(c.pending)}` : ""}</div>
      )}
      {c.max_per_month != null && (
        <div className="mt-2 text-[11px] text-muted">This month: {fmtNum(c.this_month)} of {fmtNum(c.max_per_month)} used</div>
      )}
      {absence && (
        <p className="mt-3 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
          Unpaid and recorded as an unapproved absence — use it only when no leave is left.
        </p>
      )}
      <button type="button" onClick={onApply}
        className={`mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold ${absence
          ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300"
          : "border-subtle text-brand-700 hover:bg-surface-2 dark:text-brand-300"}`}>
        {absence ? <AlertTriangle size={15} /> : <CalendarPlus size={15} />} Apply {leaveLabel(c.name)}
      </button>
    </div>
  );
}

const fmtNum = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/* ------------------------------------------------------------------ status line */

export function StageLine({ a }: { a: LeaveApp }) {
  const chip = STATUS_LOOK[a.status] || STATUS_LOOK.Cancelled;
  const steps: { who: string; state: "done" | "no" | "wait" | "skip"; note?: string | null; when?: string | null }[] = [];
  const rmName = a.rm?.name || "Reporting manager";
  const rmState = a.rm_decision === "Approved" ? "done" : a.rm_decision === "Rejected" ? "no"
    : a.status === "Pending" ? "wait" : "skip";
  const hrState = a.hr_decision === "Approved" ? "done" : a.hr_decision === "Rejected" ? "no"
    : a.status === "Pending" ? "wait" : "skip";
  if (a.rm) steps.push({ who: rmName, state: rmState, note: a.rm_note, when: a.rm_decided_by_name });
  steps.push({ who: "HR", state: hrState, note: a.hr_note, when: a.hr_decided_by_name });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${chip}`}>{a.stage?.label || a.status}</span>
      {a.status === "Pending" && steps.map((s) => (
        <span key={s.who} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
          s.state === "done" ? "text-emerald-700 ring-emerald-300 dark:text-emerald-300" : s.state === "no" ? "text-rose-700 ring-rose-300"
            : "text-secondary ring-subtle"}`}>
          {s.state === "done" ? <Check size={11} /> : s.state === "no" ? <X size={11} /> : <Clock size={11} />}
          {s.who}
        </span>
      ))}
    </div>
  );
}

function DecisionNotes({ a }: { a: LeaveApp }) {
  const lines: string[] = [];
  if (a.rm_decision) lines.push(`${a.rm_decision === "Approved" ? "Approved" : "Rejected"} by ${a.rm_decided_by_name || a.rm?.name || "the manager"}${a.rm_note ? ` — “${a.rm_note}”` : ""}`);
  if (a.hr_decision) lines.push(`${a.hr_decision === "Approved" ? "Approved" : "Rejected"} by ${a.hr_decided_by_name || "HR"}${a.hr_note ? ` — “${a.hr_note}”` : ""}`);
  if (!lines.length) return null;
  return <div className="mt-1 space-y-0.5 text-xs text-secondary">{lines.map((l) => <div key={l}>{l}</div>)}</div>;
}

/* ------------------------------------------------------------------ apply dialog */

export function ApplyLeaveDialog({ data, initialType, onClose, onDone }: {
  data: LeaveSummary; initialType?: number | null; onClose: () => void; onDone: (msg: string) => void;
}) {
  const cards = data.cards;
  const [typeId, setTypeId] = useState<number | null>(initialType ?? cards[0]?.leave_type_id ?? null);
  const [period, setPeriod] = useState<Period>("Full_Day");
  const [from, setFrom] = useState(todayIso());
  const [to, setTo] = useState(todayIso());
  const [part, setPart] = useState<"First_Half" | "Second_Half">("First_Half");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const card = cards.find((c) => c.leave_type_id === typeId);
  const holidays = useMemo(() => new Set(data.holidays.filter((h) => !h.optional).map((h) => h.date)), [data.holidays]);
  const byMonth = useMemo(() => daysByMonth(from, period === "Multi_Day" ? to : from, period,
    { countWeekends: data.count_weekends, holidays }), [from, to, period, data.count_weekends, holidays]);
  const days = sumDays(byMonth);
  const check = applyCheck(card, byMonth, todayIso().slice(0, 7));
  const dateProblem = period === "Multi_Day" && to < from ? "The end date is before the start date" : null;
  const halfBlocked = period === "Half_Day" && card && !card.allow_half_day ? `${card.name} cannot be taken as a half day` : null;
  const problem = dateProblem || halfBlocked || check.problem;
  const holidayHits = data.holidays.filter((h) => !h.optional && h.date >= from && h.date <= (period === "Multi_Day" ? to : from));
  const additional = cards.find((c) => c.unlimited && c.leave_type_id !== typeId);

  const submit = async () => {
    if (busy || problem || !typeId) return;
    setBusy(true);
    setFailure("");
    try {
      const r = await crmPost("/api/leave/me/apply", {
        leave_type_id: typeId, leave_period_type: period, from_date: from,
        to_date: period === "Multi_Day" ? to : from, half_day_part: period === "Half_Day" ? part : null,
        reason: reason.trim() || null,
      });
      onDone(r.message || "Leave request sent");
    } catch (e) {
      setFailure((e as Error).message);
      setBusy(false);
    }
  };
  useCtrlEnter(() => { void submit(); });
  const approvers = data.reporting_manager ? `${data.reporting_manager.name} and HR` : "HR";

  return (
    <Modal title="Apply leave" onClose={onClose} xl dirty={!!reason.trim()}
      hero={<DialogHero tone="emerald" icon={CalendarPlus} eyebrow="Leave" title="Apply leave"
        subtitle={data.policy?.approval_words || "HR approves"}
        flow={{ steps: ["You apply", data.reporting_manager ? `${data.reporting_manager.name} / HR` : "HR", "On leave"], current: 0 }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone={card && isAbsence(card.name) ? "rose" : "emerald"} icon={Send}
        label={`${card && isAbsence(card.name) ? "Send absence request" : "Send request"}${days ? ` · ${fmtDays(days)}` : ""}`}
        busyLabel="Sending…" disabled={!!problem} onConfirm={() => void submit()} hint={problem || undefined} />}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-4">
          <DialogSection n={1} title="Which leave" done={!!card} tone="emerald">
            <div className="grid gap-2 sm:grid-cols-2">
              {cards.map((c) => {
                const absence = isAbsence(c.name);
                const on = typeId === c.leave_type_id;
                return (
                <button key={c.leave_type_id} type="button" onClick={() => setTypeId(c.leave_type_id)} aria-pressed={on}
                  className={`rounded-xl border p-3 text-left transition-colors ${absence
                    ? (on ? "border-rose-500 bg-rose-50 ring-2 ring-rose-500 dark:bg-rose-950/30" : "border-rose-200 hover:bg-rose-50/60 dark:border-rose-900 dark:hover:bg-rose-950/20")
                    : on ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500 dark:bg-emerald-950/30" : "border-subtle hover:bg-surface-2"}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-bold ${absence ? "text-rose-600 dark:text-rose-400" : "text-primary"}`}>{absence && <AlertTriangle size={13} className="mr-1 inline -translate-y-px" />}{leaveLabel(c.name)}</span>
                    <span className="text-xs font-semibold text-secondary">{c.unlimited ? "No limit" : `${fmtNum(c.available ?? 0)} left`}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-muted">{ruleWords(c)}</div>
                </button>
                );
              })}
            </div>
          </DialogSection>
          <DialogSection n={2} title="When" done={days > 0 && !dateProblem} tone="emerald">
            <div className="mb-3 inline-flex rounded-xl bg-surface-2 p-1" role="radiogroup" aria-label="How long">
              {([["Full_Day", "Full day"], ["Half_Day", "Half day"], ["Multi_Day", "Several days"]] as const).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={period === k} onClick={() => setPeriod(k)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${period === k ? "bg-surface-1 text-primary shadow-raised" : "text-secondary"}`}>{l}</button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-secondary">{period === "Multi_Day" ? "From" : "Date"}
                <input type="date" className={`${inputCls} mt-1`} value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} />
              </label>
              {period === "Multi_Day" && (
                <label className="text-xs font-semibold text-secondary">To
                  <input type="date" className={`${inputCls} mt-1`} value={to} min={from} onChange={(e) => setTo(e.target.value)} />
                </label>
              )}
              {period === "Half_Day" && (
                <div className="text-xs font-semibold text-secondary">Which half
                  <div className="mt-1 flex gap-2">
                    {([["First_Half", "First half"], ["Second_Half", "Second half"]] as const).map(([k, l]) => (
                      <button key={k} type="button" onClick={() => setPart(k)} aria-pressed={part === k}
                        className={`h-10 flex-1 rounded-xl border text-sm font-semibold ${part === k ? "border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200" : "border-subtle text-secondary"}`}>{l}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {holidayHits.length > 0 && (
              <p className="mt-2 text-xs text-muted">Holiday{holidayHits.length > 1 ? "s" : ""} not counted: {holidayHits.map((h) => h.name).join(", ")}</p>
            )}
            {!data.count_weekends && <p className="mt-1 text-xs text-muted">Saturdays and Sundays are not counted.</p>}
          </DialogSection>
          <DialogSection n={3} title="Reason" optional tone="emerald">
            <ReasonBox id="leave-reason" label="Reason (optional)" value={reason} onChange={setReason} tone="emerald" max={1000}
              picks={["Not feeling well", "Personal work", "Family function", "Travelling home", "Medical appointment"]} />
          </DialogSection>
          <DialogFailure message={failure} />
        </div>
        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
            <div className="text-[11px] font-bold uppercase tracking-wider text-muted">This request</div>
            <div className="mt-1 text-3xl font-extrabold text-primary">{fmtDays(days)}</div>
            <div className={`text-xs ${absenceText(card?.name) || "text-muted"}`}>{card ? leaveLabel(card.name) : "—"}{card && !card.is_paid ? " · unpaid" : ""}</div>
            {card && !card.unlimited && (
              <div className="mt-3 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-secondary">Available now</span><b>{fmtNum(card.available ?? 0)}</b></div>
                <div className="flex justify-between"><span className="text-secondary">After this</span>
                  <b className={check.after != null && check.after < 0 ? "text-rose-600" : ""}>{check.after != null ? fmtNum(check.after) : "—"}</b></div>
              </div>
            )}
            {check.problem && additional && (
              <button type="button" onClick={() => setTypeId(additional.leave_type_id)}
                className={`mt-3 w-full rounded-xl px-3 py-2 text-left text-xs font-semibold ring-1 ${isAbsence(additional.name)
                  ? "bg-rose-50 text-rose-800 ring-rose-300 dark:bg-rose-950/30 dark:text-rose-200"
                  : "bg-amber-50 text-amber-900 ring-amber-300 dark:bg-amber-950/30 dark:text-amber-100"}`}>
                {isAbsence(additional.name)
                  ? <>No leave left? You can apply it as {leaveLabel(additional.name)} instead — unpaid, recorded as an absence</>
                  : <>Use {additional.name} instead — no limit{additional.is_paid ? "" : " (unpaid)"}</>}
              </button>
            )}
          </div>
          <WhatHappens tone="emerald" items={[
            { icon: Send, text: <>{approvers} are told right away.</> },
            { icon: UserCheck, text: data.policy?.approval_mode === "both"
              ? <>Your manager approves first, then HR.</> : <>When either of them approves, your leave is approved.</> },
            { icon: CalendarCheck2, text: <>The days come off your balance when it is approved.</> },
          ]} />
        </aside>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ decide (RM / HR) */

const approveSpec = (as: "rm" | "hr", a: LeaveApp): DecisionSpec => ({
  tone: "emerald", icon: Check, eyebrow: as === "rm" ? "Reporting manager" : "HR", title: `Approve ${a.employee_name}'s leave`,
  intro: <>{leaveLabel(a.leave_type_name)} · {whenText(a)} · {fmtDays(a.days)}{a.reason ? <> — “{a.reason}”</> : null}</>,
  reason: { label: "Note (optional)", picks: ["Approved", "Enjoy your time off", "Please hand over your work before you go"] },
  happens: [
    { icon: Check, text: as === "rm" && a.approval_mode === "both" ? <>It goes to HR for the final approval.</> : <>The leave is approved and the days come off the balance.</> },
    { icon: Send, text: <>{a.employee_name.split(" ")[0]} is told.</> },
  ],
  confirmLabel: "Approve", busyLabel: "Approving…",
});
const rejectSpec = (as: "rm" | "hr", a: LeaveApp): DecisionSpec => ({
  tone: "rose", icon: XCircle, eyebrow: as === "rm" ? "Reporting manager" : "HR", title: `Reject ${a.employee_name}'s leave`,
  intro: <>{leaveLabel(a.leave_type_name)} · {whenText(a)} · {fmtDays(a.days)}</>,
  reason: { label: "Why", required: true, min: 5, picks: ["Release planned that week", "Too many people away then", "Please pick other dates", "Balance not enough"] },
  happens: [{ icon: XCircle, text: <>The request is closed and nothing comes off the balance.</> }, { icon: Send, text: <>{a.employee_name.split(" ")[0]} is told why.</> }],
  confirmLabel: "Reject", busyLabel: "Rejecting…",
});

export function DecideButtons({ a, as, base, onDone }: {
  a: LeaveApp; as: "rm" | "hr"; base: string; onDone: (msg: string) => void;
}) {
  const [open, setOpen] = useState<null | "approve" | "reject">(null);
  if (a.status !== "Pending") return null;
  const may = as === "rm" ? a.can?.rm : a.can?.hr;
  if (!may) return <span className="text-xs text-muted">{a.can?.reason || "Waiting for someone else"}</span>;
  return (
    <>
      <div className="flex gap-1.5">
        <button type="button" onClick={() => setOpen("approve")}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"><Check size={13} /> Approve</button>
        <button type="button" onClick={() => setOpen("reject")}
          className="inline-flex h-8 items-center gap-1 rounded-lg bg-rose-50 px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-rose-950/30 dark:text-rose-300"><X size={13} /> Reject</button>
      </div>
      {open && (
        <DecisionDialog spec={open === "approve" ? approveSpec(as, a) : rejectSpec(as, a)}
          person={{ name: a.employee_name, meta: a.employee_code || undefined }}
          onClose={() => setOpen(null)}
          onConfirm={async (note) => {
            const r = await crmPost(`${base}/${a.id}/${open}`, { note: note || null });
            setOpen(null);
            onDone(r.message || "Saved");
          }} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ request row */

export function RequestRow({ a, focus, right, showPerson }: { a: LeaveApp; focus?: boolean; right?: React.ReactNode; showPerson?: boolean }) {
  return (
    <div id={`leave-${a.id}`} className={`flex flex-wrap items-start gap-3 rounded-xl border p-3 ${focus ? "border-brand-500 ring-2 ring-brand-500" : "border-subtle"}`}>
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-center leading-tight">
        <span className="text-[10px] font-bold uppercase text-muted">{new Date(a.from_date).toLocaleDateString("en-IN", { month: "short" })}</span>
        <span className="text-base font-extrabold text-primary">{Number(a.from_date.slice(8))}</span>
      </div>
      <div className="min-w-0 flex-1">
        {showPerson && <div className="text-sm font-bold text-primary">{a.employee_name}{a.employee_code ? <span className="ml-1 text-xs font-normal text-muted">· {a.employee_code}</span> : null}</div>}
        <div className={`${showPerson ? "text-xs" : "text-sm font-semibold"} text-primary`}>
          <span className={absenceText(a.leave_type_name)}>{leaveLabel(a.leave_type_name)}</span> · {whenText(a)} · {fmtDays(a.days)}{a.is_paid === false ? " · unpaid" : ""}
        </div>
        {a.reason && <div className="mt-0.5 text-xs text-secondary">“{a.reason}”</div>}
        <div className="mt-1.5"><StageLine a={a} /></div>
        <DecisionNotes a={a} />
      </div>
      {right && <div className="ml-auto self-center">{right}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ page */

type Tab = "mine" | "holidays" | "team";

export function MyLeaveDeskPage() {
  const [data, setData] = useState<LeaveSummary | null>(null);
  const [error, setError] = useState("");
  const [toastEl, toast] = useToast();
  const [apply, setApply] = useState<number | null | undefined>(undefined);
  const [cancelling, setCancelling] = useState<LeaveApp | null>(null);
  const [tab, setTab] = usePageTab<Tab>("tab", "mine", ["mine", "holidays", "team"]);
  const focus = Number(new URLSearchParams(window.location.search).get("focus") || 0) || null;
  const [team, setTeam] = useState<{ rows: LeaveApp[]; pending: number; all: number; away: LeaveApp[]; size: number } | null>(null);
  const [teamAll, setTeamAll] = useState(false);

  const load = useCallback(async () => {
    setError("");
    try { setData((await crmGet<LeaveSummary>("/api/leave/me")).data); } catch (e) { setError((e as Error).message); }
  }, []);
  const loadTeam = useCallback(async () => {
    try {
      const r = await crmGet<LeaveApp[]>(`/api/leave/team?status=${teamAll ? "all" : "pending"}`);
      const m = (r.meta || {}) as { counts?: { pending: number; all: number }; on_leave?: LeaveApp[]; team_size?: number };
      setTeam({ rows: r.data || [], pending: m.counts?.pending ?? 0, all: m.counts?.all ?? 0, away: m.on_leave || [], size: m.team_size ?? 0 });
    } catch { setTeam({ rows: [], pending: 0, all: 0, away: [], size: 0 }); }
  }, [teamAll]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadTeam(); }, [loadTeam]);
  useEffect(() => {
    if (!focus) return;
    const t = window.setTimeout(() => document.getElementById(`leave-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 400);
    return () => window.clearTimeout(t);
  }, [focus, tab, team, data]);

  const isManager = !!data?.is_manager || (team?.all ?? 0) > 0;
  if (error) {
    return /not linked/i.test(error) ? <NotLinked message={error} /> : <ErrorBox error={error} onRetry={load} />;
  }
  if (!data) return <div className="mx-auto max-w-[1920px] space-y-4 p-1"><LoadingBlock /></div>;
  const apps = data.applications || [];
  const upcoming = apps.filter((a) => a.status === "Approved" && a.to_date >= todayIso());
  const pending = apps.filter((a) => a.status === "Pending");
  const leaveDays = new Set<string>();
  for (const a of apps) {
    if (a.status !== "Approved" && a.status !== "Pending") continue;
    for (let d = new Date(`${a.from_date}T00:00:00`); isoOf(d) <= a.to_date && leaveDays.size < 2000; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) leaveDays.add(isoOf(d));
  }
  const after = (msg: string) => { toast(msg); void load(); void loadTeam(); };

  return (
    <div className="mx-auto max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My day" icon={CalendarDays} accent="emerald" title="Leave" subtitle={data.policy ? `${data.policy.name} · ${data.policy.approval_words}` : "No leave policy applies to you yet — ask HR"}
        actions={data.cards.length > 0 && (
          <button type="button" onClick={() => setApply(null)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 text-sm font-bold text-white shadow-md hover:brightness-110">
            <CalendarPlus size={16} /> Apply leave
          </button>
        )} />
      <UnderTabs<Tab> tabs={[{ key: "mine", label: "My leave" }, { key: "holidays", label: "Holiday calendar" },
        ...(isManager ? [{ key: "team" as Tab, label: `Team requests${team?.pending ? ` (${team.pending})` : ""}` }] : [])]}
        value={tab === "team" && !isManager ? "mine" : tab} onChange={(k) => setTab(k)} />

      {tab === "holidays" && <HolidayCalendarView mode="employee" toast={toast} />}

      {(tab === "mine" || (tab === "team" && !isManager)) && (
        <>
          {data.cards.length === 0 ? (
            <Panel>
              <div className="flex items-start gap-3 text-sm text-secondary">
                <Info size={18} className="mt-0.5 shrink-0 text-brand-600" />
                <div>No leave policy covers you yet. HR sets the policy by role (trainee, intern, engineer…); once it does, your balance shows here and you can apply.</div>
              </div>
            </Panel>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {data.cards.map((c, i) => <BalanceCard key={c.leave_type_id} c={c} i={i} onApply={() => setApply(c.leave_type_id)} />)}
            </div>
          )}
          <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="space-y-4">
            <Panel title="My requests" subtitle={`${apps.length} this year and before${pending.length ? ` · ${pending.length} waiting` : ""}`}>
              {apps.length === 0 ? <p className="text-sm text-muted">No leave requests yet.</p> : (
                <div className="space-y-2">
                  {apps.map((a) => (
                    <RequestRow key={a.id} a={a} focus={focus === a.id}
                      right={canCancel(a, todayIso()) && (
                        <button type="button" onClick={() => setCancelling(a)}
                          className="h-8 rounded-lg px-3 text-xs font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2">
                          {a.status === "Pending" ? "Withdraw" : "Cancel leave"}
                        </button>
                      )} />
                  ))}
                </div>
              )}
            </Panel>
            {data.cards.length > 0 && <LongWeekendTip holidays={data.holidays} today={todayIso()} onPlan={() => setApply(null)} />}
            </div>
            <div className="space-y-4">
              <MonthCalendarCard holidays={data.holidays} leaveDays={leaveDays} today={todayIso()} />
              <Panel title="Coming up">
                {upcoming.length === 0 ? <p className="text-sm text-muted">No approved leave coming up.</p> : (
                  <ul className="space-y-2 text-sm">
                    {upcoming.map((a) => <li key={a.id} className="flex justify-between gap-2"><span>{leaveLabel(a.leave_type_name)}</span><span className="text-secondary">{whenText(a)}</span></li>)}
                  </ul>
                )}
              </Panel>
              <Panel title="Who approves" subtitle={data.policy?.approval_words}>
                <div className="space-y-1.5 text-sm">
                  <div className="flex items-center gap-2"><UserCheck size={15} className="text-brand-600" />{data.reporting_manager?.name || "No reporting manager on record"}</div>
                  <div className="flex items-center gap-2"><Users size={15} className="text-brand-600" />HR</div>
                </div>
              </Panel>
              <NextHolidaysCard holidays={data.holidays} onOpen={() => setTab("holidays")} />
              {(data.project_leave || []).length > 0 && (
                <Panel title="Leave on a customer project" subtitle="Follows that customer's leave policy">
                  {(data.project_leave || []).map((p) => (
                    <div key={p.project_employee_id} className="mb-2 text-sm">
                      <div className="font-semibold text-primary">{p.project_name}</div>
                      <div className="text-xs text-secondary">{p.types.map((t) => `${t.name}: ${fmtNum(t.balance)}`).join(" · ") || "No leave types"}</div>
                    </div>
                  ))}
                </Panel>
              )}
            </div>
          </div>
        </>
      )}

      {tab === "team" && isManager && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Panel title="Leave requests from your team"
            subtitle={team ? `${team.pending} waiting for you · ${team.size} people in your team` : undefined}
            action={(
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-secondary">
                <input type="checkbox" checked={teamAll} onChange={(e) => setTeamAll(e.target.checked)} /> Show decided too
              </label>
            )}>
            {!team ? <LoadingBlock /> : team.rows.length === 0 ? (
              <p className="text-sm text-muted">{teamAll ? "No leave requests from your team." : "Nothing waiting for you."}</p>
            ) : (
              <div className="space-y-2">
                {team.rows.map((a) => (
                  <RequestRow key={a.id} a={a} showPerson focus={focus === a.id}
                    right={<DecideButtons a={a} as="rm" base="/api/leave/team" onDone={after} />} />
                ))}
              </div>
            )}
          </Panel>
          <Panel title="Away in the next 2 weeks">
            {!team || team.away.length === 0 ? <p className="text-sm text-muted">Nobody in your team is on leave.</p> : (
              <ul className="space-y-2 text-sm">
                {team.away.map((a) => (
                  <li key={a.id}><div className="font-semibold text-primary">{a.employee_name}</div>
                    <div className="text-xs text-secondary">{leaveLabel(a.leave_type_name)} · {whenText(a)}</div></li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      )}

      {apply !== undefined && (
        <ApplyLeaveDialog data={data} initialType={apply} onClose={() => setApply(undefined)}
          onDone={(msg) => { setApply(undefined); after(msg); }} />
      )}
      {cancelling && (
        <DecisionDialog
          spec={{
            tone: "slate", icon: XCircle, eyebrow: "Leave", title: cancelling.status === "Pending" ? "Withdraw this request" : "Cancel this leave",
            intro: <>{leaveLabel(cancelling.leave_type_name)} · {whenText(cancelling)} · {fmtDays(cancelling.days)}</>,
            reason: { label: "Note (optional)" },
            happens: [{ icon: Send, text: <>Your manager and HR are told.</> },
              ...(cancelling.status === "Approved" ? [{ icon: CalendarCheck2, text: <>The days go back to your balance.</> }] : [])],
            confirmLabel: cancelling.status === "Pending" ? "Withdraw" : "Cancel leave", busyLabel: "Saving…",
          }}
          onClose={() => setCancelling(null)}
          onConfirm={async () => {
            const r = await crmPost(`/api/leave/me/${cancelling.id}/cancel`, {});
            setCancelling(null);
            after(r.message || "Done");
          }} />
      )}
    </div>
  );
}
