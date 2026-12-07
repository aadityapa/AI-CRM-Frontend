/** Project ▸ Milestones — a SOW project's billing (30 Nov 2026).
 *
 * A SOW project has no timesheets: Sales lists the milestones (what it is for,
 * when, how much before GST) and Finance generates the tax invoice straight
 * from a milestone — invoice number, date, PO; no rate, no quantity. Server:
 * B-V2 routers/crm/project_milestones.py. The buttons follow the server's
 * `can.edit` (Sales · Finance · Admin) and `can.raise` (Finance · Admin).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck, CalendarDays, CheckCircle2, CircleDashed, ClipboardList, FileCheck2, Flag, IndianRupee,
  Pencil, Plus, ReceiptText, Send, ShieldCheck, Trash2, Wallet, Wand2,
} from "lucide-react";

import { crmDelete, crmGet, crmPost, crmPut } from "../api";
import { CrmLink } from "../routerHooks";
import { ConfirmModal, ErrorBox, Modal, Spinner, inputCls } from "./ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, QuickPicks, WhatHappens, useCtrlEnter } from "./dialogKit";
import { InvoiceNumberHint, useInvoiceNumberCheck } from "./invoice/InvoiceNumberCheck";
import { ExchangeRateField } from "./invoice/ExchangeRateField";
import { fmtMoney, isForeign, isZeroRated, rateProblem } from "../lib/currency";
import { RoundOffToggle } from "./invoice/ProformaActions";
import { STATE_LOOK, addDaysIso, iso, num } from "../lib/billingPlan";
import {
  MILESTONE_PICKS, gstPreview, milestoneInvoiceProblem, milestoneProblem, poLine,
  type Milestone, type MilestonesData, type PoOption,
} from "../lib/milestones";

type Notify = (msg: string, kind?: "ok" | "err") => void;

const fmt = (d?: string | null) =>
  d ? new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "No date";

function monthEndIso(offset: number): string {
  const t = new Date();
  return iso(new Date(t.getFullYear(), t.getMonth() + 1 + offset, 0));
}

const FILTERS = [
  { key: "all", label: "All" },
  { key: "open", label: "To invoice" },
  { key: "invoiced", label: "Invoiced" },
] as const;
type FilterKey = typeof FILTERS[number]["key"];

/* ============================================================== the tab */

/** The project's currency (0174) — every amount on the tab is in it. One tab is
 *  open at a time, so the tab sets it when its data arrives. */
let MS_CURRENCY = "INR";
const rupees = (v: number | null | undefined) => fmtMoney(v ?? 0, MS_CURRENCY);

export function ProjectMilestonesTab({ projectId, projectName, customerName, notify }: {
  projectId: number;
  projectName: string;
  customerName?: string | null;
  notify: Notify;
}) {
  const [data, setData] = useState<MilestonesData | null>(null);
  MS_CURRENCY = data?.currency || "INR";
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [editing, setEditing] = useState<Milestone | "new" | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState("");
  const [raising, setRaising] = useState<Milestone | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await crmGet<MilestonesData>(`/api/projects/${projectId}/milestones`);
      setData(res.data);
    } catch (e: any) {
      setError(e?.message || "Could not load the milestones");
    }
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);

  const rows = useMemo(() => {
    const items = data?.items || [];
    if (filter === "open") return items.filter((i) => !i.invoice);
    if (filter === "invoiced") return items.filter((i) => i.invoice);
    return items;
  }, [data, filter]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <Spinner label="Loading milestones…" />;

  const s = data.summary;
  const openCount = data.items.filter((i) => !i.invoice).length;
  const counts: Record<FilterKey, number> = { all: data.items.length, open: openCount, invoiced: data.items.length - openCount };

  const remove = async () => {
    if (!deleting) return;
    setDelBusy(true); setDelError("");
    try {
      const res = await crmDelete<MilestonesData>(`/api/projects/${projectId}/milestones/${deleting.id}`);
      setData(res.data); setDeleting(null); notify(res.message || "Milestone deleted");
    } catch (e: any) {
      setDelError(e?.message || "Could not delete the milestone");
    } finally { setDelBusy(false); }
  };

  return (
    <div className="space-y-4">
      {/* Summary band */}
      <section className="overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-teal-600 via-emerald-600 to-cyan-600 px-5 py-4 text-[#fff]">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#ffffff26] ring-1 ring-inset ring-[#ffffff40]">
            <Flag size={20} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#d1fae5]">SOW project · billed by milestone</p>
            <h2 className="text-lg font-bold">Milestones</h2>
            <p className="text-xs text-[#ccfbf1]">No timesheets here — each milestone becomes one tax invoice.</p>
          </div>
          {data.can.edit && (
            <button type="button" onClick={() => setEditing("new")}
              className="inline-flex items-center gap-1.5 rounded-control bg-[#fff] px-4 py-2 text-sm font-bold text-[#0f766e] shadow-raised hover:bg-[#f0fdfa]">
              <Plus size={16} aria-hidden /> Add milestone
            </button>
          )}
        </div>
        <div className="grid gap-px bg-[color:var(--border-subtle,#e2e8f0)] sm:grid-cols-2 lg:grid-cols-4">
          <Stat icon={ClipboardList} tone="text-teal-700 dark:text-teal-300" label="All milestones"
            value={rupees(s.total)} sub={`${s.milestones} milestone${s.milestones === 1 ? "" : "s"}${s.po_value ? ` · PO value ${rupees(s.po_value)}` : ""}`} />
          <Stat icon={BadgeCheck} tone="text-emerald-700 dark:text-emerald-300" label="Invoiced"
            value={rupees(s.invoiced)} sub={<ProgressBar pct={s.progress_pct} />} />
          <Stat icon={Wallet} tone="text-amber-700 dark:text-amber-300" label="Still to invoice"
            value={rupees(s.to_raise)} sub={`${openCount} milestone${openCount === 1 ? "" : "s"}${s.counts.overdue ? ` · ${s.counts.overdue} overdue` : ""}`} />
          <Stat icon={CalendarDays} tone="text-sky-700 dark:text-sky-300" label="Next milestone"
            value={s.next ? rupees(s.next.amount) : "—"}
            sub={s.next ? `${s.next.description} · ${fmt(s.next.planned_date)}` : "Nothing left to invoice"} />
        </div>
        {data.items.length > 0 && s.total > 0 && (
          <div className="flex h-2.5 w-full overflow-hidden" aria-hidden>
            {data.items.map((i) => (
              <span key={i.id} style={{ width: `${(i.amount / s.total) * 100}%` }}
                className={`border-r border-[#fff] last:border-r-0 ${i.invoice ? "bg-emerald-500" : i.state === "overdue" ? "bg-rose-400" : i.state === "due" ? "bg-amber-400" : "bg-slate-300 dark:bg-slate-600"}`}
                title={`${i.description} · ${rupees(i.amount)}`} />
            ))}
          </div>
        )}
      </section>

      {data.items.length === 0 ? (
        <EmptyMilestones canEdit={data.can.edit} onAdd={() => setEditing("new")} />
      ) : (
        <section className="rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised sm:p-5">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Show milestones" className="inline-flex rounded-full bg-surface-2 p-1">
              {FILTERS.map((f) => (
                <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    filter === f.key ? "bg-surface-1 text-primary shadow-raised" : "text-secondary hover:text-primary"}`}>
                  {f.label} <span className="ml-1 text-muted">{counts[f.key]}</span>
                </button>
              ))}
            </div>
            <p className="ml-auto text-xs text-muted">
              {data.can.raise ? "Press Generate invoice on a milestone when it is reached."
                : "Finance generates the invoice once a milestone is reached."}
            </p>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-subtle px-4 py-6 text-center text-sm text-muted">
              Nothing here — {filter === "open" ? "every milestone is invoiced." : "no milestone is invoiced yet."}
            </p>
          ) : (
            <ol className="relative space-y-3">
              {rows.map((m, idx) => (
                <MilestoneCard key={m.id} m={m} last={idx === rows.length - 1} can={data.can}
                  onEdit={() => setEditing(m)} onDelete={() => { setDelError(""); setDeleting(m); }}
                  onRaise={() => setRaising(m)} />
              ))}
            </ol>
          )}
        </section>
      )}

      {editing && (
        <MilestoneDialog projectId={projectId} projectName={projectName} item={editing === "new" ? null : editing}
          pos={data.pos} onClose={() => setEditing(null)}
          onSaved={(msg, d) => { setEditing(null); setData(d); notify(msg); }} />
      )}
      {deleting && (
        <ConfirmModal danger title="Delete this milestone?"
          message={<>“{deleting.description}” ({rupees(deleting.amount)}) will be removed from {projectName}. Nothing has been invoiced on it.</>}
          confirmLabel="Delete milestone" busy={delBusy} error={delError}
          onClose={() => setDeleting(null)} onConfirm={() => void remove()} />
      )}
      {raising && (
        <MilestoneInvoiceDialog projectId={projectId} projectName={projectName} customerName={customerName}
          item={raising} data={data} onClose={() => setRaising(null)}
          onSaved={(msg, d) => { setRaising(null); setData(d); notify(msg); }} />
      )}
    </div>
  );
}

function Stat({ icon: Icon, tone, label, value, sub }: {
  icon: typeof Flag; tone: string; label: string; value: string; sub: React.ReactNode;
}) {
  return (
    <div className="bg-surface-1 px-5 py-3.5">
      <p className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${tone}`}>
        <Icon size={13} aria-hidden /> {label}
      </p>
      <p className="mt-1 text-xl font-bold tabular-nums text-primary">{value}</p>
      <div className="mt-0.5 truncate text-xs text-muted">{sub}</div>
    </div>
  );
}

function ProgressBar({ pct }: { pct: number }) {
  return (
    <span className="flex items-center gap-2">
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
        <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, pct)}%` }} />
      </span>
      <span className="font-semibold text-emerald-700 dark:text-emerald-300">{pct}%</span>
    </span>
  );
}

function EmptyMilestones({ canEdit, onAdd }: { canEdit: boolean; onAdd: () => void }) {
  const steps = [
    { icon: Flag, title: "Sales adds the milestones", text: "What each one is for, when and how much before GST." },
    { icon: ReceiptText, title: "Finance generates the invoice", text: "From the milestone — number, date, PO. No rate, no quantity." },
    { icon: ShieldCheck, title: "Customer approval & IRN", text: "Same journey as every tax invoice." },
    { icon: IndianRupee, title: "Payment mapped", text: "In Received Amount, against the invoice." },
  ];
  return (
    <section className="rounded-2xl border border-dashed border-teal-300 bg-teal-50/60 p-6 text-center dark:border-teal-800 dark:bg-teal-950/20">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-[#fff] shadow-raised">
        <Flag size={24} aria-hidden />
      </span>
      <h3 className="mt-3 text-base font-bold text-primary">No milestones yet</h3>
      <p className="mx-auto mt-1 max-w-lg text-sm text-secondary">
        This is a SOW project — it is billed by milestone, not by timesheet. Add the milestones the customer agreed to.
      </p>
      <ol className="mx-auto mt-5 grid max-w-4xl gap-3 text-left sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((st, i) => (
          <li key={st.title} className="rounded-xl border border-subtle bg-surface-1 p-3">
            <p className="flex items-center gap-2 text-xs font-bold text-teal-700 dark:text-teal-300">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-teal-600 text-[10px] text-[#fff]">{i + 1}</span>
              <st.icon size={13} aria-hidden /> {st.title}
            </p>
            <p className="mt-1 text-xs text-muted">{st.text}</p>
          </li>
        ))}
      </ol>
      {canEdit ? (
        <button type="button" onClick={onAdd}
          className="mt-5 inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2 text-sm font-bold text-[#fff] shadow-raised hover:brightness-110">
          <Plus size={16} aria-hidden /> Add the first milestone
        </button>
      ) : (
        <p className="mt-4 text-xs text-muted">Sales adds the milestones.</p>
      )}
    </section>
  );
}

function MilestoneCard({ m, last, can, onEdit, onDelete, onRaise }: {
  m: Milestone; last: boolean; can: MilestonesData["can"];
  onEdit: () => void; onDelete: () => void; onRaise: () => void;
}) {
  const inv = m.invoice;
  return (
    <li className="relative flex gap-3">
      <div className="flex flex-col items-center">
        <span className={`z-10 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ring-4 ring-[color:var(--surface-1,#fff)] ${
          inv ? "bg-emerald-600 text-[#fff]" : m.state === "overdue" ? "bg-rose-500 text-[#fff]"
            : m.state === "due" ? "bg-amber-500 text-[#fff]" : "bg-surface-2 text-secondary"}`}>
          {inv ? <CheckCircle2 size={17} aria-hidden /> : m.s_no}
        </span>
        {!last && <span className="w-0.5 flex-1 bg-[color:var(--border-subtle,#e2e8f0)]" aria-hidden />}
      </div>
      <div className={`mb-1 min-w-0 flex-1 rounded-xl border p-3.5 transition-shadow hover:shadow-raised ${
        inv ? "border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/10" : "border-subtle bg-surface-1"}`}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-primary">{m.description}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              {m.planned_date && (
                <span className="inline-flex items-center gap-1 text-secondary"><CalendarDays size={12} aria-hidden /> {fmt(m.planned_date)}</span>
              )}
              <span className={`rounded-full px-2 py-0.5 font-semibold ${STATE_LOOK[m.state]}`}>{m.state_label}</span>
              {m.po_number ? (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 font-semibold text-secondary">PO {m.po_number}</span>
              ) : !inv ? (
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-muted">PO picked when invoicing</span>
              ) : null}
            </div>
            {m.notes && <p className="mt-1.5 text-xs text-muted">{m.notes}</p>}
          </div>
          <div className="text-right">
            <p className="text-lg font-bold tabular-nums text-primary">{rupees(m.amount)}</p>
            <p className="text-[11px] text-muted">before GST</p>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-subtle pt-3">
          {inv ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs text-secondary">
                <ReceiptText size={13} className="text-emerald-600" aria-hidden />
                Invoice <CrmLink to={`invoices/${inv.id}`} className="font-bold text-brand-700 hover:underline dark:text-brand-300">{inv.invoice_number}</CrmLink>
                {inv.invoice_date ? ` · ${fmt(inv.invoice_date)}` : ""} · {rupees(inv.grand_total)} with GST
              </span>
              <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-secondary">{inv.stage_label}</span>
              <CrmLink to={`invoices/${inv.id}`}
                className="ml-auto inline-flex items-center gap-1 rounded-control border border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface-2 hover:text-primary">
                Open invoice
              </CrmLink>
            </>
          ) : (
            <>
              {can.raise ? (
                <button type="button" onClick={onRaise}
                  className="inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-emerald-600 to-teal-600 px-3.5 py-1.5 text-xs font-bold text-[#fff] shadow-raised hover:brightness-110">
                  <FileCheck2 size={14} aria-hidden /> Generate invoice
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs text-muted"><CircleDashed size={13} aria-hidden /> Not invoiced yet — Finance generates it</span>
              )}
              {can.edit && (
                <span className="ml-auto flex gap-1.5">
                  <button type="button" onClick={onEdit}
                    className="inline-flex items-center gap-1 rounded-control border border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface-2 hover:text-primary">
                    <Pencil size={13} aria-hidden /> Edit
                  </button>
                  <button type="button" onClick={onDelete} aria-label={`Delete ${m.description}`}
                    className="inline-flex items-center gap-1 rounded-control border border-subtle px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40">
                    <Trash2 size={13} aria-hidden />
                  </button>
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </li>
  );
}

/* ============================================================ add / edit */

function MilestoneDialog({ projectId, projectName, item, pos, onClose, onSaved }: {
  projectId: number; projectName: string; item: Milestone | null; pos: PoOption[];
  onClose: () => void; onSaved: (msg: string, d: MilestonesData) => void;
}) {
  const [description, setDescription] = useState(item?.description || "");
  const [amount, setAmount] = useState(item ? String(item.amount) : "");
  const [date, setDate] = useState(item?.planned_date || "");
  const [poId, setPoId] = useState(item?.po_id ? String(item.po_id) : "");
  const [notes, setNotes] = useState(item?.notes || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const amt = num(amount) ?? 0;
  const problem = milestoneProblem({ description, amount });
  const { gst, grand } = gstPreview(amt, pos.find((p) => String(p.id) === poId)?.tax_slab ?? null, false);
  const datePicks = [
    { label: "End of this month", v: monthEndIso(0) },
    { label: "End of next month", v: monthEndIso(1) },
    { label: "In 3 months", v: monthEndIso(3) },
  ];

  const save = async () => {
    if (problem || busy) { if (problem) setError(problem); return; }
    setBusy(true); setError("");
    const body = { description: description.trim(), amount: amt, planned_date: date || null,
      po_id: poId ? Number(poId) : null, notes: notes.trim() || null };
    try {
      const res = item
        ? await crmPut<MilestonesData>(`/api/projects/${projectId}/milestones/${item.id}`, body)
        : await crmPost<MilestonesData>(`/api/projects/${projectId}/milestones`, body);
      onSaved(res.message || "Milestone saved", res.data);
    } catch (e: any) {
      setError(e?.message || "Could not save the milestone"); setBusy(false);
    }
  };
  useCtrlEnter(() => void save());

  return (
    <Modal medium title={item ? "Edit milestone" : "Add milestone"} onClose={onClose}
      dirty={!busy && (description !== (item?.description || "") || amount !== (item ? String(item.amount) : ""))}
      hero={
        <DialogHero tone="emerald" icon={Flag} eyebrow={`${projectName} · SOW`}
          title={item ? `Edit milestone ${item.s_no}` : "Add a milestone"}
          subtitle="One milestone = one tax invoice. The amount is before GST." />
      }
      footer={
        <DialogActions onCancel={onClose} busy={busy} tone="emerald" icon={CheckCircle2}
          label={item ? "Save milestone" : "Add milestone"} disabled={!!problem} onConfirm={() => void save()}
          hint={problem ? <span className="text-amber-700 dark:text-amber-300">{problem}</span> : "Ctrl + Enter to save"} />
      }>
      <div className="space-y-4">
        <DialogSection n={1} tone="emerald" title="What is this milestone?" done={!!description.trim()}
          hint="Printed on the invoice exactly as written.">
          <input className={inputCls} value={description} maxLength={512} aria-label="Milestone description"
            placeholder="e.g. Milestone 1 — Design sign-off" onChange={(e) => setDescription(e.target.value)} />
          <div className="mt-2">
            <QuickPicks tone="emerald" label="Common milestones" options={MILESTONE_PICKS} active={description}
              onPick={(v) => setDescription(v)} />
          </div>
        </DialogSection>

        <DialogSection n={2} tone="emerald" title="Amount before GST" done={amt > 0}>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg font-bold text-muted">{MS_CURRENCY === "USD" ? "$" : "₹"}</span>
            <input className={`${inputCls} !pl-8 !text-lg !font-bold`} inputMode="decimal" value={amount}
              aria-label="Amount before GST" placeholder="0.00" onChange={(e) => setAmount(e.target.value)} />
          </div>
          {amt > 0 && (
            <p className="mt-1.5 text-xs text-muted">
              With GST about <span className="font-semibold text-primary">{rupees(grand)}</span> (GST {rupees(gst)}).
            </p>
          )}
        </DialogSection>

        <DialogSection n={3} tone="emerald" title="When is it due?" optional done={!!date}
          hint="Finance is reminded in Pending work once the month comes.">
          <div className="flex flex-wrap items-center gap-2">
            <input type="date" className={`${inputCls} !w-48`} value={date} aria-label="Planned date"
              onChange={(e) => setDate(e.target.value)} />
            {datePicks.map((p) => (
              <button key={p.label} type="button" onClick={() => setDate(p.v)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${date === p.v
                  ? "bg-emerald-600 text-[#fff] ring-emerald-600" : "bg-surface-2 text-secondary ring-transparent hover:text-primary"}`}>
                {p.label}
              </button>
            ))}
            {date && <button type="button" onClick={() => setDate("")} className="text-xs text-muted hover:underline">Clear</button>}
          </div>
        </DialogSection>

        <DialogSection n={4} tone="emerald" title="Purchase order" optional done={!!poId}
          hint="Leave it to Finance — they pick the PO when they generate the invoice.">
          <select className={inputCls} value={poId} aria-label="Purchase order" onChange={(e) => setPoId(e.target.value)}>
            <option value="">Finance picks it when invoicing</option>
            {pos.map((p) => <option key={p.id} value={p.id}>{poLine(p)}</option>)}
          </select>
          <textarea className={`${inputCls} mt-2 !min-h-[60px]`} rows={2} value={notes} maxLength={2000}
            placeholder="Note (optional) — e.g. acceptance criteria" aria-label="Note" onChange={(e) => setNotes(e.target.value)} />
        </DialogSection>
        <DialogFailure message={error} />
      </div>
    </Modal>
  );
}

/* ======================================================== generate invoice */

function MilestoneInvoiceDialog({ projectId, projectName, customerName, item, data, onClose, onSaved }: {
  projectId: number; projectName: string; customerName?: string | null; item: Milestone; data: MilestonesData;
  onClose: () => void; onSaved: (msg: string, d: MilestonesData) => void;
}) {
  const fixedPo = item.po_id ? data.pos.find((p) => p.id === item.po_id) || null : null;
  const [poId, setPoId] = useState<number | null>(item.po_id || item.suggested_po_id || null);
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(iso(new Date()));
  const [dueDate, setDueDate] = useState("");
  const [round, setRound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const check = useInvoiceNumberCheck(number);
  const numberTaken = check.state === "taken";

  const po = fixedPo || data.pos.find((p) => p.id === poId) || null;
  const { gst, grand } = gstPreview(item.amount, po?.tax_slab ?? null, round);
  const autoDue = date ? addDaysIso(date, data.credit_days) : "";
  // 0173 — a dollar PO: the invoice is in $ and asks the $ → ₹ rate; GST 0 % = LUT.
  const cur = po?.currency || "INR";
  const money = (v: number) => fmtMoney(v, cur);
  const [rate, setRate] = useState("");
  const problem = milestoneInvoiceProblem({ number, numberTaken, date, dueDate, po, amount: item.amount })
    || rateProblem(cur, rate);
  const livePos = data.pos.filter((p) => p.status === "Active");

  const submit = async () => {
    if (problem || busy) { if (problem) setError(problem); return; }
    setBusy(true); setError("");
    try {
      const res = await crmPost<{ invoice: { id: number }; milestones: MilestonesData }>(
        `/api/projects/${projectId}/milestones/${item.id}/invoice`, {
          invoice_number: number.trim(), invoice_date: date, due_date: dueDate || null,
          po_id: po?.id ?? null, round_off: round,
          ...(isForeign(cur) ? { exchange_rate: Number(rate) } : {}),
        });
      onSaved(res.message || "Invoice generated", res.data.milestones);
    } catch (e: any) {
      setError(e?.message || "Could not generate the invoice"); setBusy(false);
    }
  };
  useCtrlEnter(() => void submit());

  return (
    <Modal xl title="Generate invoice from milestone" onClose={onClose} dirty={!!number && !busy}
      hero={
        <DialogHero tone="emerald" icon={ReceiptText} eyebrow={`${projectName} · milestone ${item.s_no}`}
          title={item.description}
          subtitle="The invoice prints this milestone as its one line. Type the number, check the PO, generate."
          person={customerName ? { name: customerName, meta: projectName } : null}
          flow={{ steps: ["Invoice", "Customer approval", "IRN", "Payment mapped"], current: 0 }} />
      }
      footer={
        <DialogActions onCancel={onClose} busy={busy} tone="emerald" icon={FileCheck2}
          label={`Generate invoice · ${money(grand)}`} busyLabel="Generating…" disabled={!!problem}
          onConfirm={() => void submit()}
          hint={problem ? <span className="text-amber-700 dark:text-amber-300">{problem}</span> : "Ctrl + Enter to generate"} />
      }>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <DialogSection n={1} tone="emerald" title="Invoice number" done={!!number.trim() && !numberTaken}
            hint="Type it as it goes to the customer — a number may be used only once.">
            <input className={`${inputCls} !text-base !font-semibold`} value={number} maxLength={64}
              placeholder="e.g. KRNX26-27-41-BI" aria-label="Invoice number" aria-invalid={numberTaken || undefined}
              onChange={(e) => setNumber(e.target.value)} />
            <InvoiceNumberHint check={check} />
            {data.next_invoice_number && !number && (
              <button type="button" onClick={() => setNumber(data.next_invoice_number)}
                className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Wand2 size={12} aria-hidden /> Use the next number: {data.next_invoice_number}
              </button>
            )}
          </DialogSection>

          <DialogSection n={2} tone="emerald" title="Dates" done={!!date}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Invoice date</span>
                <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Due date</span>
                <input type="date" className={inputCls} value={dueDate} min={date || undefined} onChange={(e) => setDueDate(e.target.value)} />
                <span className="mt-1 block text-[11px] text-muted">
                  {dueDate ? "As typed." : `Blank = ${data.credit_days} days after the invoice date${autoDue ? ` (${fmt(autoDue)})` : ""}.`}
                </span>
              </label>
            </div>
          </DialogSection>

          <DialogSection n={3} tone="emerald" title="Purchase order it draws from" done={!!po}
            hint={fixedPo ? "Set on the milestone." : "The PO is drawn by the amount before GST."}>
            {fixedPo ? (
              <PoCard p={fixedPo} on amount={item.amount} />
            ) : livePos.length === 0 ? (
              <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                This customer has no active PO. Add the PO first (Purchase Orders), then generate the invoice.
              </p>
            ) : (
              <div role="radiogroup" aria-label="Purchase order" className="grid gap-2 sm:grid-cols-2">
                {livePos.map((p) => (
                  <button key={p.id} type="button" role="radio" aria-checked={poId === p.id} onClick={() => setPoId(p.id)}
                    className="text-left">
                    <PoCard p={p} on={poId === p.id} amount={item.amount} />
                  </button>
                ))}
              </div>
            )}
          </DialogSection>
          <ExchangeRateField currency={cur} value={rate} onChange={setRate} amount={grand} />
          {!isForeign(cur) && <RoundOffToggle value={round} onChange={setRound} />}
          <DialogFailure message={error} />
        </div>

        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="overflow-hidden rounded-xl border border-emerald-200 bg-surface-1 shadow-raised dark:border-emerald-900">
            <div className="bg-gradient-to-br from-emerald-600 to-teal-600 px-4 py-3 text-[#fff]">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#d1fae5]">This invoice</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">{money(grand)}</p>
              <p className="text-xs text-[#ccfbf1]">with GST</p>
            </div>
            <dl className="space-y-1.5 px-4 py-3 text-sm">
              <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">Milestone {item.s_no} · the invoice line</dt>
                <dd className="mt-0.5 font-semibold text-primary">{item.description}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-secondary">Before GST</dt><dd className="font-semibold tabular-nums">{money(item.amount)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-secondary">{isZeroRated(po?.tax_slab) ? "GST 0 % · LUT" : `GST (${po?.tax_slab ?? 18}%)`}</dt><dd className="tabular-nums">{money(gst)}</dd></div>
              {round && <div className="flex justify-between gap-2 text-xs text-muted"><dt>Rounded off</dt><dd>to the rupee</dd></div>}
            </dl>
            <p className="border-t border-subtle px-4 py-2 text-[11px] text-muted">
              GST is split on save as CGST + SGST or IGST by the customer branch.
            </p>
          </div>
          {po && (
            <div className="rounded-xl border border-subtle bg-surface-1 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">PO {po.po_number}</p>
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-secondary">Left now</dt><dd className="tabular-nums">{money(po.balance)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-secondary">After this</dt>
                  <dd className={`font-semibold tabular-nums ${po.balance - item.amount < -0.001 ? "text-rose-700 dark:text-rose-300" : ""}`}>{money(po.balance - item.amount)}</dd></div>
              </dl>
            </div>
          )}
          <WhatHappens tone="emerald" items={[
            { icon: Send, text: "The Sales Manager / Sales Head confirms the customer approved it" },
            { icon: ShieldCheck, text: "Finance adds the IRN (e-invoice)" },
            { icon: IndianRupee, text: "The payment is mapped in Received Amount" },
          ]} />
        </aside>
      </div>
    </Modal>
  );
}

function PoCard({ p, on, amount }: { p: PoOption; on: boolean; amount: number }) {
  const short = p.balance < amount - 0.001;
  const used = p.total_value > 0 ? Math.min(100, ((p.total_value - p.balance) / p.total_value) * 100) : 0;
  return (
    <span className={`block rounded-xl border p-3 transition-shadow ${on
      ? "border-transparent shadow-raised ring-2 ring-emerald-500" : "border-subtle hover:shadow-raised"}`}>
      <span className="flex items-center gap-2">
        <span className="text-sm font-bold text-primary">PO {p.po_number}</span>
        {p.linked && <span className="rounded-full bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-950/50 dark:text-teal-300">This project</span>}
        {p.expired && <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">Expired</span>}
        {on && <CheckCircle2 size={16} className="ml-auto text-emerald-600" aria-hidden />}
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-2">
        <span className={`block h-full ${used >= 90 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${used}%` }} />
      </span>
      <span className="mt-1 flex justify-between text-xs">
        <span className={short ? "font-semibold text-rose-700 dark:text-rose-300" : "text-secondary"}>
          {rupees(p.balance)} left{short ? " — not enough" : ""}
        </span>
        <span className="text-muted">of {rupees(p.total_value)}</span>
      </span>
      {(p.start_date || p.end_date) && (
        <span className="mt-0.5 block text-[11px] text-muted">{fmt(p.start_date)} → {fmt(p.end_date)}</span>
      )}
    </span>
  );
}
