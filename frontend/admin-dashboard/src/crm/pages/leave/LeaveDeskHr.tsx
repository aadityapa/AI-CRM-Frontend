/**
 * HR's leave desk (11 Dec 2026): every leave request, who is away, the leave
 * POLICIES (made by HR and applied by role — trainee, intern, designation,
 * department or one employee) and every balance. Route `leave-desk`.
 * Server: B-V2 `routers/crm/leave_desk.py` (`/api/leave/hr/*`).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays, CalendarHeart, Check, ClipboardList, Copy, Pencil, Plus, RefreshCcw, Save, Scale, Search, ShieldCheck, Trash2, UserRound, Users,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../../api";
import { usePageTab, useSessionState } from "../../lib/pageState";
import { PageHeader } from "../../components/PageHeader";
import { ConfirmModal, ErrorBox, Modal, inputCls, useToast } from "../../components/ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox } from "../../components/dialogKit";
import { LoadingBlock, Panel } from "../employee/parts";
import { DecideButtons, RequestRow } from "./MyLeaveDesk";
import { HolidayCalendarView } from "./HolidayCalendar";
import { ABSENCE_NAME, absenceText, leaveLabel, ruleWords, type LeaveApp, type LeaveSummary } from "./leaveModel";

type Tab = "requests" | "away" | "policies" | "holidays" | "balances";
const TABS: { key: Tab; label: string; icon: typeof Users }[] = [
  { key: "requests", label: "Requests", icon: ClipboardList },
  { key: "away", label: "On leave", icon: CalendarDays },
  { key: "policies", label: "Leave policies", icon: ShieldCheck },
  { key: "holidays", label: "Holiday calendar", icon: CalendarHeart },
  { key: "balances", label: "Balances", icon: Scale },
];

type Target = { kind: string; value: string; label?: string };
type Rule = {
  id?: number; leave_type_id: number | null; leave_type_name: string; unlimited: boolean; credit_frequency: string;
  credit_amount: number | null; max_per_month: number | null; max_balance: number | null; year_end: string;
  carry_max: number | null; is_paid: boolean; allow_half_day: boolean; note: string | null;
};
type Policy = {
  id: number; name: string; description: string | null; targets: Target[]; is_default: boolean; approval_mode: string;
  count_weekends: boolean; effective_from: string | null; is_active: boolean; covered: number | null; requests?: number;
  rules: Rule[]; updated_by_name?: string | null;
};
type Meta = {
  leave_types: { id: number; name: string }[]; designations: { id: number; name: string }[];
  departments: { id: number; name: string }[]; employees: { id: number; name: string; code?: string | null }[];
  employment_types: { value: string; label: string }[]; target_kinds: { value: string; label: string }[];
};

export function LeaveDeskPage() {
  const [tab, setTab] = usePageTab<Tab>("tab", "requests", TABS.map((t) => t.key));
  const [toastEl, toast] = useToast();
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  return (
    <div className="space-y-4">
      {toastEl}
      <PageHeader icon={CalendarDays} accent="teal" eyebrow="HR" title="Leave desk"
        subtitle="Approve requests, see who is away, and set the leave policies each role gets and the holiday calendar."
        stats={pendingCount != null ? [{ label: "waiting", value: pendingCount }] : undefined}>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sections">
          {TABS.map(({ key, label, icon: Icon }) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${
                tab === key ? "bg-brand-600 text-white ring-brand-600 shadow-raised" : "bg-surface-2 text-secondary ring-subtle hover:bg-surface-1 hover:text-primary"}`}>
              <Icon size={13} />{label}{key === "requests" && pendingCount ? ` (${pendingCount})` : ""}
            </button>
          ))}
        </div>
      </PageHeader>
      {tab === "requests" && <RequestsTab toast={toast} onCount={setPendingCount} />}
      {tab === "away" && <AwayTab />}
      {tab === "policies" && <PoliciesTab toast={toast} />}
      {tab === "holidays" && <HolidayCalendarView mode="hr" toast={toast} />}
      {tab === "balances" && <BalancesTab toast={toast} />}
    </div>
  );
}

/* ------------------------------------------------------------------ requests */

const STATUS_PILLS = ["Pending", "Approved", "Rejected", "Cancelled", "all"] as const;

function RequestsTab({ toast, onCount }: { toast: (m: string, k?: "ok" | "err") => void; onCount: (n: number) => void }) {
  const [f, setF] = useSessionState("leave.hr.requests", { status: "Pending", search: "", month: "" });
  const [rows, setRows] = useState<LeaveApp[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [q, setQ] = useState(f.search);
  const focus = Number(new URLSearchParams(window.location.search).get("focus") || 0) || null;
  useEffect(() => { const t = window.setTimeout(() => setF((o) => ({ ...o, search: q })), 350); return () => window.clearTimeout(t); }, [q, setF]);
  const load = useCallback(async () => {
    setError("");
    const p = new URLSearchParams({ status: f.status, limit: "100" });
    if (f.search.trim()) p.set("search", f.search.trim());
    if (f.month) p.set("month", f.month);
    try {
      const r = await crmGet<LeaveApp[]>(`/api/leave/hr/requests?${p.toString()}`);
      setRows(r.data || []);
      const m = (r.meta || {}) as { counts?: Record<string, number>; total?: number };
      setCounts(m.counts || {});
      setTotal(m.total || 0);
      onCount(m.counts?.Pending || 0);
    } catch (e) { setError((e as Error).message); }
  }, [f, onCount]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!focus || !rows) return;
    document.getElementById(`leave-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [focus, rows]);
  const all = Object.values(counts).reduce((s, v) => s + v, 0);
  return (
    <Panel>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {STATUS_PILLS.map((s) => (
          <button key={s} type="button" onClick={() => setF((o) => ({ ...o, status: s }))} aria-pressed={f.status === s}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${f.status === s ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
            {s === "all" ? "All" : s} · {s === "all" ? all : counts[s] || 0}
          </button>
        ))}
        <div className="relative ml-auto">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} !w-64 pl-8`} placeholder="Name, Emp ID, email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <input type="month" className={`${inputCls} !w-40`} value={f.month} onChange={(e) => setF((o) => ({ ...o, month: e.target.value }))} aria-label="Month" />
      </div>
      {error && <ErrorBox error={error} onRetry={load} />}
      {!rows ? <LoadingBlock /> : rows.length === 0 ? <p className="text-sm text-muted">Nothing here.</p> : (
        <div className="space-y-2">
          {rows.map((a) => (
            <RequestRow key={a.id} a={a} showPerson focus={focus === a.id}
              right={<DecideButtons a={a} as="hr" base="/api/leave/hr/requests" onDone={(m) => { toast(m); void load(); }} />} />
          ))}
          {total > rows.length && <p className="text-xs text-muted">Showing {rows.length} of {total} — narrow with the search or month.</p>}
        </div>
      )}
    </Panel>
  );
}

/* ------------------------------------------------------------------ away */

function AwayTab() {
  const [days, setDays] = useState(14);
  const [rows, setRows] = useState<LeaveApp[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    crmGet<LeaveApp[]>(`/api/leave/hr/on-leave?days=${days}`)
      .then((r) => { if (alive) setRows(r.data || []); })
      .catch((e) => { if (alive) setError((e as Error).message); });
    return () => { alive = false; };
  }, [days]);
  const today = new Date().toISOString().slice(0, 10);
  const now = (rows || []).filter((a) => a.from_date <= today && a.to_date >= today);
  const later = (rows || []).filter((a) => a.from_date > today);
  if (error) return <ErrorBox error={error} />;
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Panel title={`On leave today · ${now.length}`}>
        {!rows ? <LoadingBlock /> : now.length === 0 ? <p className="text-sm text-muted">Nobody is on leave today.</p> : (
          <div className="space-y-2">{now.map((a) => <RequestRow key={a.id} a={a} showPerson />)}</div>
        )}
      </Panel>
      <Panel title="Coming up" action={(
        <select className={`${inputCls} !w-36`} value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="How far ahead">
          {[7, 14, 30, 60].map((d) => <option key={d} value={d}>Next {d} days</option>)}
        </select>
      )}>
        {!rows ? <LoadingBlock /> : later.length === 0 ? <p className="text-sm text-muted">No approved leave coming up.</p> : (
          <div className="space-y-2">{later.map((a) => <RequestRow key={a.id} a={a} showPerson />)}</div>
        )}
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ policies */

const FREQ_LABEL: Record<string, string> = { monthly: "Every month", quarterly: "Every quarter", yearly: "Every January", none: "Not credited (HR gives)" };
const YEAR_END_LABEL: Record<string, string> = { lapse: "Lapses on 31 Dec", carry_all: "All carried forward", carry_upto: "Carry forward up to…" };

const blankRule = (): Rule => ({
  leave_type_id: null, leave_type_name: "", unlimited: false, credit_frequency: "monthly", credit_amount: 1,
  max_per_month: null, max_balance: null, year_end: "lapse", carry_max: null, is_paid: true, allow_half_day: true, note: null,
});

/** The trainee policy the user described — a one-click start. */
export const TRAINEE_TEMPLATE = (): Omit<Policy, "id" | "covered" | "is_active"> => ({
  name: "Trainees & Interns", description: "1 paid leave a month, lapses at the end of December. Unapproved Absence has no limit and is unpaid.",
  targets: [{ kind: "trainee", value: "" }, { kind: "employment_type", value: "Intern" }],
  is_default: false, approval_mode: "any", count_weekends: false, effective_from: null,
  rules: [
    { ...blankRule(), leave_type_name: "Leave", credit_amount: 1, max_per_month: 1 },
    { ...blankRule(), leave_type_name: ABSENCE_NAME, unlimited: true, credit_frequency: "none", credit_amount: 0, is_paid: false },
  ],
});

function PoliciesTab({ toast }: { toast: (m: string, k?: "ok" | "err") => void }) {
  const [rows, setRows] = useState<Policy[] | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<Partial<Policy> | null>(null);
  const [del, setDel] = useState<Policy | null>(null);
  const [people, setPeople] = useState<Policy | null>(null);
  const [crediting, setCrediting] = useState(false);
  const load = useCallback(async () => {
    setError("");
    try {
      const [p, m] = await Promise.all([crmGet<Policy[]>("/api/leave/hr/policies"), crmGet<Meta>("/api/leave/hr/meta")]);
      setRows(p.data || []);
      setMeta(m.data);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!rows || !meta) return <LoadingBlock />;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto max-w-3xl text-sm text-secondary">
          Each person gets ONE policy: an employee-specific one first, then designation, department, trainee, employment type, and finally the default policy.
        </p>
        <button type="button" disabled={crediting} onClick={async () => {
          setCrediting(true);
          try { const r = await crmPost("/api/leave/hr/credit-now", {}); toast(r.message || "Credited"); void load(); }
          catch (e) { toast((e as Error).message, "err"); } finally { setCrediting(false); }
        }} className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2">
          <RefreshCcw size={14} className={crediting ? "animate-spin" : ""} /> Credit balances now
        </button>
        <button type="button" onClick={() => setEdit({})}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-sm font-bold text-white hover:bg-brand-700">
          <Plus size={15} /> New policy
        </button>
      </div>
      {rows.length === 0 && (
        <Panel>
          <p className="text-sm text-secondary">No leave policy yet. Start with the trainee one: 1 paid leave a month, lapsing in December, plus Unapproved Absence (no limit, unpaid).</p>
          <button type="button" onClick={() => setEdit(TRAINEE_TEMPLATE())} className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-sm font-bold text-white">
            <Plus size={15} /> Use the trainee policy
          </button>
        </Panel>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {rows.map((p) => (
          <section key={p.id} className={`rounded-card border bg-surface-1 p-5 shadow-raised ${p.is_active ? "border-subtle" : "border-dashed border-subtle opacity-70"}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-primary">{p.name}
                  {p.is_default && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">Default</span>}
                  {!p.is_active && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">Switched off</span>}
                </h3>
                {p.description && <p className="mt-0.5 text-xs text-secondary">{p.description}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" title="Edit" onClick={() => setEdit(p)} className="grid h-8 w-8 place-items-center rounded-lg ring-1 ring-subtle hover:bg-surface-2"><Pencil size={14} /></button>
                <button type="button" title="Copy" onClick={() => setEdit({ ...p, id: undefined, name: `${p.name} (copy)`, is_default: false, rules: p.rules.map((r) => ({ ...r, id: undefined })) })}
                  className="grid h-8 w-8 place-items-center rounded-lg ring-1 ring-subtle hover:bg-surface-2"><Copy size={14} /></button>
                <button type="button" title="Delete" onClick={() => setDel(p)} className="grid h-8 w-8 place-items-center rounded-lg text-rose-600 ring-1 ring-subtle hover:bg-rose-50 dark:hover:bg-rose-950/30"><Trash2 size={14} /></button>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.targets.length === 0 && !p.is_default && <span className="text-xs text-rose-600">Applies to nobody — add a role</span>}
              {p.is_default && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-secondary">Everyone no other policy covers</span>}
              {p.targets.map((t) => (
                <span key={`${t.kind}:${t.value}`} className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-900/30 dark:text-teal-200">{t.label || t.value}</span>
              ))}
            </div>
            <div className="mt-3 space-y-1.5">
              {p.rules.map((r) => (
                <div key={r.id ?? r.leave_type_name} className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2 text-sm">
                  <span className={`font-semibold ${absenceText(r.leave_type_name) || "text-primary"}`}>{leaveLabel(r.leave_type_name)}{!r.is_paid && <span className="ml-1 text-[11px] font-normal text-muted">unpaid</span>}</span>
                  <span className="text-xs text-secondary">{ruleWords({ ...r, credit_amount: r.credit_amount ?? 0 })}</span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <button type="button" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline dark:text-brand-300" onClick={() => setPeople(p)}>
                <Users size={13} /> {p.covered ?? 0} people
              </button>
              <span>{p.approval_mode === "both" ? "Manager, then HR approve" : "Manager or HR approves"}</span>
              {p.effective_from && <span>From {p.effective_from}</span>}
              {p.requests ? <span>{p.requests} request(s)</span> : null}
            </div>
          </section>
        ))}
      </div>
      {edit && <PolicyEditor initial={edit} meta={meta} onClose={() => setEdit(null)}
        onSaved={(m) => { setEdit(null); toast(m); void load(); }} />}
      {del && (
        <ConfirmModal title={`Delete “${del.name}”?`} confirmLabel="Delete" danger
          message={del.requests ? "Leave was already taken under it, so it will be switched off (kept for history) instead." : "Nobody will get these leave types from it any more."}
          onClose={() => setDel(null)}
          onConfirm={async () => {
            try { const r = await crmDelete(`/api/leave/hr/policies/${del.id}`); toast(r.message || "Deleted"); }
            catch (e) { toast((e as Error).message, "err"); }
            setDel(null); void load();
          }} />
      )}
      {people && <PeopleModal policy={people} onClose={() => setPeople(null)} />}
    </div>
  );
}

function PeopleModal({ policy, onClose }: { policy: Policy; onClose: () => void }) {
  const [rows, setRows] = useState<{ id: number; name: string; code?: string | null; designation?: string | null }[] | null>(null);
  useEffect(() => {
    crmGet<{ id: number; name: string; code?: string | null; designation?: string | null }[]>(`/api/leave/hr/policies/${policy.id}/people`)
      .then((r) => setRows(r.data || [])).catch(() => setRows([]));
  }, [policy.id]);
  return (
    <Modal title={`People on “${policy.name}”`} onClose={onClose} medium>
      {!rows ? <LoadingBlock /> : rows.length === 0 ? <p className="text-sm text-muted">Nobody gets this policy right now.</p> : (
        <ul className="max-h-[60vh] divide-y divide-subtle overflow-y-auto text-sm">
          {rows.map((e) => (
            <li key={e.id} className="flex justify-between gap-2 py-2">
              <span className="font-semibold text-primary">{e.name}</span>
              <span className="text-secondary">{[e.code, e.designation].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

/** Problems with a draft, in HR's words — the server checks the same. PURE. */
export function policyProblem(p: Partial<Policy>): string | null {
  if (!(p.name || "").trim()) return "Name the policy";
  if (!p.is_default && !(p.targets || []).length) return "Pick who the policy applies to, or make it the default";
  const rules = p.rules || [];
  if (!rules.length) return "Add at least one leave type";
  const names = new Set<string>();
  for (const r of rules) {
    const n = (r.leave_type_name || "").trim().toLowerCase();
    if (!r.leave_type_id && !n) return "Every rule needs a leave type";
    const key = r.leave_type_id ? `#${r.leave_type_id}` : n;
    if (names.has(key)) return "A leave type is listed twice";
    names.add(key);
    if (!r.unlimited && r.credit_frequency !== "none" && !(Number(r.credit_amount) > 0)) return `Say how many days ${r.leave_type_name || "this leave"} credits`;
    if (r.year_end === "carry_upto" && !(Number(r.carry_max) >= 0 && r.carry_max != null)) return `Say how many days of ${r.leave_type_name || "this leave"} carry forward`;
  }
  return null;
}

function PolicyEditor({ initial, meta, onClose, onSaved }: {
  initial: Partial<Policy>; meta: Meta; onClose: () => void; onSaved: (msg: string) => void;
}) {
  const [p, setP] = useState<Partial<Policy>>(() => ({
    name: "", description: "", targets: [], is_default: false, approval_mode: "any", count_weekends: false,
    effective_from: null, is_active: true, rules: [blankRule()], ...initial,
  }));
  const [kind, setKind] = useState("trainee");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const problem = policyProblem(p);
  const set = (patch: Partial<Policy>) => setP((o) => ({ ...o, ...patch }));
  const setRule = (i: number, patch: Partial<Rule>) => set({ rules: (p.rules || []).map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  const typeNames = useMemo(() => meta.leave_types.map((t) => t.name), [meta.leave_types]);

  const valueOptions: { value: string; label: string }[] =
    kind === "designation" ? meta.designations.map((d) => ({ value: String(d.id), label: d.name }))
      : kind === "department" ? meta.departments.map((d) => ({ value: String(d.id), label: d.name }))
        : kind === "employee" ? meta.employees.map((e) => ({ value: String(e.id), label: `${e.name}${e.code ? ` · ${e.code}` : ""}` }))
          : kind === "employment_type" ? meta.employment_types : [];
  const addTarget = () => {
    if (kind !== "trainee" && !value) return;
    const label = kind === "trainee" ? "Every trainee"
      : `${meta.target_kinds.find((k) => k.value === kind)?.label}: ${valueOptions.find((o) => o.value === value)?.label || value}`;
    const exists = (p.targets || []).some((t) => t.kind === kind && String(t.value) === (kind === "trainee" ? "" : value));
    if (!exists) set({ targets: [...(p.targets || []), { kind, value: kind === "trainee" ? "" : value, label }] });
    setValue("");
  };

  const save = async () => {
    if (busy || problem) return;
    setBusy(true);
    setFailure("");
    const body = {
      name: (p.name || "").trim(), description: (p.description || "").trim() || null,
      targets: (p.targets || []).map((t) => ({ kind: t.kind, value: t.value })), is_default: !!p.is_default,
      approval_mode: p.approval_mode, count_weekends: !!p.count_weekends, effective_from: p.effective_from || null,
      is_active: p.is_active !== false,
      rules: (p.rules || []).map((r) => {
        const known = meta.leave_types.find((t) => t.id === r.leave_type_id)
          || meta.leave_types.find((t) => t.name.toLowerCase() === (r.leave_type_name || "").trim().toLowerCase());
        return {
          leave_type_id: known?.id ?? null, leave_type_name: known ? null : (r.leave_type_name || "").trim(),
          unlimited: r.unlimited, credit_frequency: r.unlimited ? "none" : r.credit_frequency,
          credit_amount: r.unlimited ? 0 : r.credit_amount, max_per_month: r.max_per_month, max_balance: r.max_balance,
          year_end: r.year_end, carry_max: r.year_end === "carry_upto" ? r.carry_max : null, is_paid: r.is_paid,
          allow_half_day: r.allow_half_day, note: r.note,
        };
      }),
    };
    try {
      const r = p.id ? await crmPut(`/api/leave/hr/policies/${p.id}`, body) : await crmPost("/api/leave/hr/policies", body);
      onSaved(r.message || "Policy saved");
    } catch (e) { setFailure((e as Error).message); setBusy(false); }
  };

  return (
    <Modal title={p.id ? "Edit leave policy" : "New leave policy"} onClose={onClose} xl dirty
      hero={<DialogHero tone="emerald" icon={ShieldCheck} eyebrow="Leave policy" title={p.name || (p.id ? "Edit leave policy" : "New leave policy")}
        subtitle="Who gets it, how leave is credited, and who approves."
        flow={{ steps: ["Who", "Leave types", "Approval"], current: 0 }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="emerald" icon={Save} label="Save policy" disabled={!!problem}
        onConfirm={() => void save()} hint={problem || "Credits start from the policy's start month — balances follow at once."} />}>
      <div className="space-y-4">
        {!p.id && (p.rules || []).length <= 1 && !(p.rules || [])[0]?.leave_type_name && (
          <button type="button" onClick={() => setP({ ...p, ...TRAINEE_TEMPLATE() })}
            className="w-full rounded-xl border border-dashed border-teal-400 bg-teal-50 px-4 py-3 text-left text-sm font-semibold text-teal-900 dark:bg-teal-950/30 dark:text-teal-100">
            Start from the trainee policy — 1 paid leave a month (max 1 a month, lapses in December) + Unapproved Absence (no limit, unpaid)
          </button>
        )}
        <DialogSection n={1} title="Name and who it applies to" tone="emerald" done={!!(p.name || "").trim() && (!!p.is_default || !!(p.targets || []).length)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-secondary">Policy name
              <input className={`${inputCls} mt-1`} value={p.name || ""} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Trainees & Interns" />
            </label>
            <label className="text-xs font-semibold text-secondary">Starts from (credits from this month)
              <input type="date" className={`${inputCls} mt-1`} value={p.effective_from || ""} onChange={(e) => set({ effective_from: e.target.value || null })} />
            </label>
          </div>
          <ReasonBox id="pol-desc" label="Description (optional)" value={p.description || ""} onChange={(v) => set({ description: v })} tone="emerald" rows={2} max={500} />
          <div className="mt-3 rounded-xl bg-surface-2 p-3">
            <div className="text-xs font-bold text-secondary">Applies to</div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(p.targets || []).map((t, i) => (
                <span key={`${t.kind}:${t.value}`} className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-1 text-xs font-semibold text-teal-900 dark:bg-teal-900/40 dark:text-teal-100">
                  {t.label || `${t.kind}: ${t.value}`}
                  <button type="button" aria-label="Remove" onClick={() => set({ targets: (p.targets || []).filter((_, j) => j !== i) })}>×</button>
                </span>
              ))}
              {!(p.targets || []).length && <span className="text-xs text-muted">No role picked yet</span>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select className={`${inputCls} !w-48`} value={kind} onChange={(e) => { setKind(e.target.value); setValue(""); }} aria-label="Kind">
                {meta.target_kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
              {kind !== "trainee" && (
                <select className={`${inputCls} !w-64`} value={value} onChange={(e) => setValue(e.target.value)} aria-label="Value">
                  <option value="">Pick…</option>
                  {valueOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              )}
              <button type="button" onClick={addTarget} disabled={kind !== "trainee" && !value}
                className="inline-flex h-10 items-center gap-1 rounded-xl px-3 text-sm font-semibold text-brand-700 ring-1 ring-subtle hover:bg-surface-1 disabled:opacity-50 dark:text-brand-300"><Plus size={14} /> Add</button>
            </div>
            <label className="mt-3 inline-flex items-center gap-2 text-sm text-primary">
              <input type="checkbox" checked={!!p.is_default} onChange={(e) => set({ is_default: e.target.checked })} />
              Default — everyone no other policy covers
            </label>
          </div>
        </DialogSection>

        <DialogSection n={2} title="Leave types" tone="emerald" done={!problem || !problem.includes("leave")}
          action={<button type="button" onClick={() => set({ rules: [...(p.rules || []), blankRule()] })}
            className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-brand-700 ring-1 ring-subtle dark:text-brand-300"><Plus size={13} /> Add leave type</button>}>
          <datalist id="leave-type-names">{typeNames.map((n) => <option key={n} value={n} />)}</datalist>
          <div className="space-y-3">
            {(p.rules || []).map((r, i) => (
              <div key={i} className="rounded-xl border border-subtle p-3">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="min-w-[200px] flex-1 text-xs font-semibold text-secondary">Leave type (pick or type a new one)
                    <input list="leave-type-names" className={`${inputCls} mt-1`} value={r.leave_type_name}
                      onChange={(e) => setRule(i, { leave_type_name: e.target.value, leave_type_id: null })} placeholder="e.g. Leave" />
                  </label>
                  <label className="inline-flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={r.unlimited}
                    onChange={(e) => setRule(i, { unlimited: e.target.checked, credit_frequency: e.target.checked ? "none" : "monthly" })} /> No limit</label>
                  <label className="inline-flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={r.is_paid} onChange={(e) => setRule(i, { is_paid: e.target.checked })} /> Paid</label>
                  <label className="inline-flex h-10 items-center gap-2 text-sm"><input type="checkbox" checked={r.allow_half_day} onChange={(e) => setRule(i, { allow_half_day: e.target.checked })} /> Half day allowed</label>
                  <button type="button" aria-label="Remove leave type" onClick={() => set({ rules: (p.rules || []).filter((_, j) => j !== i) })}
                    className="grid h-10 w-10 place-items-center rounded-lg text-rose-600 ring-1 ring-subtle"><Trash2 size={14} /></button>
                </div>
                {!r.unlimited && (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="text-xs font-semibold text-secondary">Credited
                      <select className={`${inputCls} mt-1`} value={r.credit_frequency} onChange={(e) => setRule(i, { credit_frequency: e.target.value })}>
                        {Object.entries(FREQ_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </label>
                    {r.credit_frequency !== "none" && (
                      <label className="text-xs font-semibold text-secondary">Days each time
                        <input type="number" min={0} step={0.5} className={`${inputCls} mt-1`} value={r.credit_amount ?? ""}
                          onChange={(e) => setRule(i, { credit_amount: e.target.value === "" ? null : Number(e.target.value) })} />
                      </label>
                    )}
                    <label className="text-xs font-semibold text-secondary">At year end
                      <select className={`${inputCls} mt-1`} value={r.year_end} onChange={(e) => setRule(i, { year_end: e.target.value })}>
                        {Object.entries(YEAR_END_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                    </label>
                    {r.year_end === "carry_upto" && (
                      <label className="text-xs font-semibold text-secondary">Carry at most
                        <input type="number" min={0} step={0.5} className={`${inputCls} mt-1`} value={r.carry_max ?? ""}
                          onChange={(e) => setRule(i, { carry_max: e.target.value === "" ? null : Number(e.target.value) })} />
                      </label>
                    )}
                  </div>
                )}
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="text-xs font-semibold text-secondary">Most a person can take in one month (blank = no cap)
                    <input type="number" min={0} step={0.5} className={`${inputCls} mt-1`} value={r.max_per_month ?? ""}
                      onChange={(e) => setRule(i, { max_per_month: e.target.value === "" ? null : Number(e.target.value) })} />
                  </label>
                </div>
                <p className="mt-2 text-xs text-muted">{ruleWords({ ...r, credit_amount: r.credit_amount ?? 0 })}</p>
              </div>
            ))}
          </div>
        </DialogSection>

        <DialogSection n={3} title="Approval and counting" tone="emerald" done>
          <div className="grid gap-2 sm:grid-cols-2">
            {([["any", "Manager OR HR approves", "Both are told; the first one to approve approves it (like Keka)."],
              ["both", "Manager first, then HR", "The manager approves, then it goes to HR for the final approval."]] as const).map(([k, t, d]) => (
              <button key={k} type="button" onClick={() => set({ approval_mode: k })} aria-pressed={p.approval_mode === k}
                className={`rounded-xl border p-3 text-left ${p.approval_mode === k ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500 dark:bg-emerald-950/30" : "border-subtle"}`}>
                <div className="text-sm font-bold text-primary">{t}</div><div className="mt-0.5 text-xs text-secondary">{d}</div>
              </button>
            ))}
          </div>
          <label className="mt-3 inline-flex items-center gap-2 text-sm text-primary">
            <input type="checkbox" checked={!!p.count_weekends} onChange={(e) => set({ count_weekends: e.target.checked })} />
            Count Saturdays and Sundays as leave days
          </label>
          {p.id && (
            <label className="ml-6 inline-flex items-center gap-2 text-sm text-primary">
              <input type="checkbox" checked={p.is_active !== false} onChange={(e) => set({ is_active: e.target.checked })} /> Switched on
            </label>
          )}
        </DialogSection>
        <DialogFailure message={failure} />
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ balances */

type BalRow = { id: number; name: string; code?: string | null; policy: LeaveSummary["policy"]; cards: LeaveSummary["cards"];
  reporting_manager: { id: number; name: string } | null };

function BalancesTab({ toast }: { toast: (m: string, k?: "ok" | "err") => void }) {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<BalRow[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => { const t = window.setTimeout(() => setSearch(q), 350); return () => window.clearTimeout(t); }, [q]);
  const load = useCallback(async () => {
    setError("");
    try { setRows((await crmGet<BalRow[]>(`/api/leave/hr/balances?limit=200${search ? `&search=${encodeURIComponent(search)}` : ""}`)).data || []); }
    catch (e) { setError((e as Error).message); }
  }, [search]);
  useEffect(() => { void load(); }, [load]);
  const types = useMemo(() => {
    const names: string[] = [];
    for (const r of rows || []) for (const c of r.cards) if (!names.includes(c.name)) names.push(c.name);
    return names;
  }, [rows]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  return (
    <Panel action={(
      <div className="relative">
        <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input className={`${inputCls} !w-64 pl-8`} placeholder="Name or Emp ID" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
    )} title="Balances" subtitle="Everyone a leave policy covers. Click a person to see their history or adjust.">
      {!rows ? <LoadingBlock /> : rows.length === 0 ? <p className="text-sm text-muted">No one found.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-subtle text-left text-xs uppercase tracking-wider text-muted">
              <th className="py-2 pr-3">Employee</th><th className="py-2 pr-3">Policy</th>
              {types.map((t) => <th key={t} className={`py-2 pr-3 ${absenceText(t)}`}>{leaveLabel(t)}</th>)}
              <th className="py-2 pr-3">Manager</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="cursor-pointer border-b border-subtle hover:bg-surface-2" onClick={() => setOpen(r.id)}>
                  <td className="py-2 pr-3"><div className="font-semibold text-primary">{r.name}</div><div className="text-xs text-muted">{r.code}</div></td>
                  <td className="py-2 pr-3 text-xs text-secondary">{r.policy?.name || "—"}</td>
                  {types.map((t) => {
                    const c = r.cards.find((x) => x.name === t);
                    return <td key={t} className="py-2 pr-3">{!c ? "—" : c.unlimited ? <span className="text-xs text-muted">no limit · {c.taken} taken</span>
                      : <span><b>{c.available ?? 0}</b><span className="text-xs text-muted"> left · {c.taken} taken</span></span>}</td>;
                  })}
                  <td className="py-2 pr-3 text-xs text-secondary">{r.reporting_manager?.name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open != null && <EmployeeLeaveModal id={open} onClose={() => setOpen(null)} onChanged={(m) => { toast(m); void load(); }} />}
    </Panel>
  );
}

function EmployeeLeaveModal({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: (m: string) => void }) {
  const [d, setD] = useState<LeaveSummary | null>(null);
  const [error, setError] = useState("");
  const [adj, setAdj] = useState<{ type: number; amount: string; note: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { setD((await crmGet<LeaveSummary>(`/api/leave/hr/employees/${id}`)).data); } catch (e) { setError((e as Error).message); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  const saveAdj = async () => {
    if (!adj || busy) return;
    setBusy(true);
    try {
      const r = await crmPost("/api/leave/hr/balances/adjust", { employee_id: id, leave_type_id: adj.type, amount: Number(adj.amount), note: adj.note });
      setAdj(null); onChanged(r.message || "Saved"); void load();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Modal title={d?.employee?.name || "Leave"} onClose={onClose} xl
      hero={<DialogHero tone="emerald" icon={UserRound} eyebrow={d?.policy?.name || "Leave"} title={d?.employee?.name || "Leave"}
        subtitle={d?.reporting_manager ? `Reports to ${d.reporting_manager.name}` : "No reporting manager on record"} />}>
      {error && <ErrorBox error={error} />}
      {!d ? <LoadingBlock /> : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {d.cards.map((c) => (
              <div key={c.leave_type_id} className="rounded-xl border border-subtle p-3">
                <div className="flex items-center justify-between"><b className={absenceText(c.name) || "text-primary"}>{leaveLabel(c.name)}</b>
                  {!c.unlimited && <button type="button" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300"
                    onClick={() => setAdj({ type: c.leave_type_id, amount: "", note: "" })}>Adjust</button>}</div>
                <div className="mt-1 text-2xl font-extrabold">{c.unlimited ? "∞" : c.available ?? 0}</div>
                <div className="text-xs text-muted">{ruleWords(c)}</div>
                <div className="mt-1 text-xs text-secondary">Credited {c.accrued} · Carried {c.carried} · Taken {c.taken}{c.pending ? ` · Waiting ${c.pending}` : ""}</div>
              </div>
            ))}
          </div>
          {adj && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 dark:bg-amber-950/30">
              <div className="grid gap-3 sm:grid-cols-[140px_minmax(0,1fr)_auto]">
                <label className="text-xs font-semibold text-secondary">Days (+ add, − take off)
                  <input type="number" step={0.5} className={`${inputCls} mt-1`} value={adj.amount} onChange={(e) => setAdj({ ...adj, amount: e.target.value })} />
                </label>
                <label className="text-xs font-semibold text-secondary">Why (shown in the history)
                  <input className={`${inputCls} mt-1`} value={adj.note} onChange={(e) => setAdj({ ...adj, note: e.target.value })} placeholder="e.g. Comp-off for weekend release" />
                </label>
                <div className="flex items-end gap-2">
                  <button type="button" className="h-10 rounded-xl px-3 text-sm ring-1 ring-subtle" onClick={() => setAdj(null)}>Cancel</button>
                  <button type="button" disabled={busy || !Number(adj.amount) || adj.note.trim().length < 5} onClick={() => void saveAdj()}
                    className="inline-flex h-10 items-center gap-1 rounded-xl bg-amber-600 px-3 text-sm font-bold text-white disabled:opacity-50"><Check size={14} /> Save</button>
                </div>
              </div>
            </div>
          )}
          <Panel title="Requests">
            {(d.applications || []).length === 0 ? <p className="text-sm text-muted">No requests.</p> : (
              <div className="space-y-2">{(d.applications || []).map((a) => <RequestRow key={a.id} a={a} />)}</div>
            )}
          </Panel>
          <Panel title={`Balance history ${d.year}`}>
            {(d.ledger || []).length === 0 ? <p className="text-sm text-muted">Nothing credited yet this year.</p> : (
              <table className="w-full text-sm">
                <tbody>
                  {(d.ledger || []).map((l) => (
                    <tr key={l.id} className="border-b border-subtle">
                      <td className="py-1.5 pr-3 text-xs text-muted">{l.at ? new Date(l.at).toLocaleDateString("en-IN") : ""}</td>
                      <td className={`py-1.5 pr-3 ${absenceText(l.leave_type_name)}`}>{leaveLabel(l.leave_type_name)}</td>
                      <td className="py-1.5 pr-3 text-xs text-secondary">{l.kind}</td>
                      <td className={`py-1.5 pr-3 font-semibold ${(l.amount || 0) < 0 ? "text-rose-600" : "text-emerald-700"}`}>{(l.amount || 0) > 0 ? "+" : ""}{l.amount}</td>
                      <td className="py-1.5 pr-3 text-xs text-secondary">{l.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </div>
      )}
    </Modal>
  );
}

