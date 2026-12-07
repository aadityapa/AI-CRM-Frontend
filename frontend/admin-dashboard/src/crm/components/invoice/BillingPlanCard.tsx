/** The billing plan of a PO — SOW / fixed-price billing (30 Nov 2026).
 *
 * User ask (Brakes India): "we don't have any timesheet, just a PO; generate
 * invoices based on the PO and map payments". On the PO page: the invoices to
 * raise (monthly or by milestone) with what each is for, when and how much
 * before GST; "Raise invoice" opens the invoice with the number Finance types.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarClock, CalendarRange, CheckCircle2, ClipboardList, Flag, Pencil, Plus, ReceiptText, Save, Trash2, X,
} from "lucide-react";

import { crmGet, crmPut } from "../../api";
import { CrmLink } from "../../routerHooks";
import { btnPrimary, btnSecondary, inputCls } from "../ui";
import { ManualInvoiceDialog } from "./ManualInvoiceDialog";
import {
  STATE_LOOK, milestoneRows, monthlyRows, num, parsePercents, planProblem, planTotal, round2, rupees,
  type BillingPlan, type DraftRow, type PlanItem,
} from "../../lib/billingPlan";

let rowSeq = 0;
const key = () => `r${(rowSeq += 1)}`;

function toDraft(items: PlanItem[]): DraftRow[] {
  return items.map((i) => ({
    key: key(), id: i.id, description: i.description, planned_date: i.planned_date || "",
    amount: String(i.invoice ? i.invoice.sub_total : i.amount), percent: i.percent != null ? String(i.percent) : "",
    project_id: i.project_id, locked: !!i.invoice,
  }));
}

const fmtDay = (s: string | null) => (s ? s.split("-").reverse().join("/") : "—");

export function BillingPlanCard({ poId, customerName, canEdit, canRaise, notify, onChanged }: {
  poId: number;
  customerName?: string;
  canEdit: boolean;
  canRaise: boolean;
  notify: (msg: string, kind?: "ok" | "err") => void;
  /** The PO's figures moved (an invoice was raised). */
  onChanged?: () => void;
}) {
  const [plan, setPlan] = useState<BillingPlan | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [rows, setRows] = useState<DraftRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [pcts, setPcts] = useState("30, 40, 30");
  const [raise, setRaise] = useState<PlanItem | null>(null);

  const load = useCallback(() => {
    crmGet<BillingPlan>(`/api/purchase-orders/${poId}/billing-plan`)
      .then((r) => { setPlan(r.data); setError(""); })
      .catch((e) => setError(e?.message || "Could not load the billing plan"));
  }, [poId]);
  useEffect(load, [load]);

  const poValue = plan?.po.total_value ?? 0;
  const lockedTotal = useMemo(() => planTotal(rows.filter((r) => r.locked)), [rows]);
  const problem = editing ? planProblem(rows, poValue) : null;
  const draftTotal = planTotal(rows);

  if (error) {
    return (
      <section className="rounded-card border border-subtle bg-surface-1 p-4 text-sm text-danger">{error}</section>
    );
  }
  if (!plan) return null;

  const s = plan.summary;
  const startEdit = () => { setRows(toDraft(plan.items)); setSaveErr(""); setEditing(true); };
  const setRow = (k: string, patch: Partial<DraftRow>) =>
    setRows((rs) => rs.map((r) => (r.key === k ? { ...r, ...patch } : r)));
  const remaining = round2(poValue - lockedTotal);
  const generate = (kind: "monthly" | "milestones") => {
    const locked = rows.filter((r) => r.locked);
    const open = rows.filter((r) => !r.locked);
    if (open.length && !window.confirm("Replace the rows not invoiced yet?")) return;
    let made: Omit<DraftRow, "key">[] = [];
    if (kind === "monthly") {
      made = monthlyRows(plan.po.start_date || "", plan.po.end_date || "", remaining);
      if (!made.length) { setSaveErr("Set the PO's start and end dates first (Edit PO), or add rows by hand."); return; }
    } else {
      const p = parsePercents(pcts);
      if (!p) { setSaveErr("Type the milestone percentages so they add up to 100, e.g. 30, 40, 30"); return; }
      made = milestoneRows(remaining, p, plan.po.start_date, plan.po.end_date);
    }
    setSaveErr("");
    setRows([...locked, ...made.map((m) => ({ ...m, key: key() }))]);
  };

  const save = async () => {
    if (problem) { setSaveErr(problem); return; }
    setBusy(true);
    setSaveErr("");
    try {
      const res = await crmPut<BillingPlan>(`/api/purchase-orders/${poId}/billing-plan`, {
        items: rows.filter((r) => !r.locked).map((r) => ({
          id: r.id, description: r.description.trim(), planned_date: r.planned_date || null,
          amount: num(r.amount), percent: num(r.percent), project_id: r.project_id,
        })),
      });
      setPlan(res.data);
      setEditing(false);
      notify(res.message || "Billing plan saved");
    } catch (e: any) {
      setSaveErr(e?.message || "Could not save the plan");
    } finally {
      setBusy(false);
    }
  };

  const tiles: { label: string; value: string; sub?: string; tone: string }[] = [
    { label: "PO value (before GST)", value: rupees(s.po_value), tone: "from-slate-500 to-slate-700" },
    { label: "Planned", value: rupees(s.planned), sub: s.not_planned > 0 ? `${rupees(s.not_planned)} not planned yet` : "Whole PO planned", tone: "from-sky-500 to-blue-600" },
    { label: "Invoiced", value: rupees(s.raised), sub: `${s.counts.invoiced} invoice${s.counts.invoiced === 1 ? "" : "s"}`, tone: "from-emerald-500 to-teal-600" },
    { label: "To raise", value: rupees(s.to_raise), sub: s.counts.overdue ? `${s.counts.overdue} overdue` : s.counts.due ? `${s.counts.due} due this month` : "Nothing due", tone: s.counts.overdue ? "from-rose-500 to-pink-600" : "from-amber-500 to-orange-600" },
  ];

  return (
    <section className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
      <header className="flex flex-wrap items-center gap-3 border-b border-subtle bg-gradient-to-r from-emerald-50 to-sky-50 px-4 py-3 dark:from-emerald-950/30 dark:to-sky-950/30">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow">
          <ClipboardList size={20} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-primary">Billing plan</h3>
          <p className="text-xs text-secondary">
            For work billed straight against this PO (no timesheets) — monthly or by milestone. Raise each invoice from its row.
          </p>
        </div>
        {canEdit && !editing && (
          <button type="button" className={btnSecondary} onClick={startEdit}>
            <Pencil size={14} aria-hidden /> {plan.items.length ? "Edit plan" : "Make a plan"}
          </button>
        )}
      </header>

      <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="relative overflow-hidden rounded-card border border-subtle bg-surface-1 p-3">
            <span className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${t.tone}`} aria-hidden />
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{t.label}</p>
            <p className="mt-1 text-lg font-bold text-primary">{t.value}</p>
            {t.sub && <p className="text-xs text-secondary">{t.sub}</p>}
          </div>
        ))}
      </div>
      {s.other_invoices > 0 && (
        <p className="mx-4 -mt-1 mb-3 rounded-md bg-surface-2 px-3 py-1.5 text-xs text-secondary">
          {s.other_invoices} other invoice{s.other_invoices === 1 ? "" : "s"} ({rupees(s.other_invoiced)}) also drew this PO — raised from
          timesheets or by hand, outside the plan.
        </p>
      )}

      {!editing ? (
        plan.items.length === 0 ? (
          <div className="mx-4 mb-4 rounded-card border border-dashed border-subtle p-6 text-center">
            <CalendarRange className="mx-auto h-8 w-8 text-muted" aria-hidden />
            <p className="mt-2 text-sm font-semibold text-primary">No billing plan yet</p>
            <p className="mt-1 text-xs text-secondary">
              Split the PO into monthly invoices or milestones once — every invoice is then one click, and Finance is reminded when one is due.
            </p>
            {canEdit && (
              <button type="button" className={`${btnPrimary} mt-3`} onClick={startEdit}><Plus size={14} aria-hidden /> Make a plan</button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto px-4 pb-4">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-subtle text-left text-[11px] font-bold uppercase tracking-wider text-muted">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">What it is for</th>
                  <th className="py-2 pr-2">Planned</th>
                  <th className="py-2 pr-2 text-right">Before GST</th>
                  <th className="py-2 pr-2">Where it stands</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {plan.items.map((i) => (
                  <tr key={i.id} className="border-b border-subtle last:border-0">
                    <td className="py-2.5 pr-2 text-muted">{i.s_no}</td>
                    <td className="py-2.5 pr-2">
                      <span className="font-semibold text-primary">{i.description}</span>
                      {i.percent != null && <span className="ml-1.5 text-xs text-muted">{i.percent}% of PO</span>}
                    </td>
                    <td className="py-2.5 pr-2 whitespace-nowrap">{fmtDay(i.planned_date)}</td>
                    <td className="py-2.5 pr-2 text-right font-semibold">{rupees(i.invoice ? i.invoice.sub_total : i.amount)}</td>
                    <td className="py-2.5 pr-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${STATE_LOOK[i.state]}`}>
                        {i.state === "invoiced" ? <CheckCircle2 size={12} aria-hidden /> : i.state === "overdue" ? <Flag size={12} aria-hidden /> : <CalendarClock size={12} aria-hidden />}
                        {i.state_label}
                      </span>
                      {i.invoice && (
                        <span className="ml-2 text-xs text-secondary">
                          <CrmLink to={`invoices/${i.invoice.id}`} className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
                            {i.invoice.invoice_number}
                          </CrmLink>
                          {" · "}{i.invoice.stage_label}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {!i.invoice && canRaise && (
                        <button type="button" onClick={() => setRaise(i)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow hover:brightness-110">
                          <ReceiptText size={13} aria-hidden /> Raise invoice
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="space-y-3 px-4 pb-4">
          <div className="flex flex-wrap items-center gap-2 rounded-card border border-sky-200 bg-sky-50 p-3 text-xs dark:border-sky-900 dark:bg-sky-950/30">
            <span className="font-semibold text-sky-900 dark:text-sky-200">Quick fill {rupees(remaining)} (what is not invoiced):</span>
            <button type="button" onClick={() => generate("monthly")}
              className="rounded-full bg-white px-3 py-1 font-semibold text-sky-800 shadow-sm hover:bg-sky-100 dark:bg-sky-900 dark:text-sky-100">
              Equal monthly invoices ({fmtDay(plan.po.start_date)} – {fmtDay(plan.po.end_date)})
            </button>
            <span className="text-sky-900 dark:text-sky-200">or milestones</span>
            <input className={`${inputCls} !h-8 !w-32 !py-1 text-xs`} value={pcts} onChange={(e) => setPcts(e.target.value)}
              aria-label="Milestone percentages" placeholder="30, 40, 30" />
            <span className="text-sky-900 dark:text-sky-200">%</span>
            <button type="button" onClick={() => generate("milestones")}
              className="rounded-full bg-white px-3 py-1 font-semibold text-sky-800 shadow-sm hover:bg-sky-100 dark:bg-sky-900 dark:text-sky-100">
              Make milestones
            </button>
          </div>

          <div className="space-y-2">
            {rows.map((r, idx) => (
              <div key={r.key} className={`grid items-end gap-2 rounded-card border p-2.5 sm:grid-cols-[2rem_minmax(0,1fr)_9.5rem_9rem_5rem_2rem] ${r.locked ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/20" : "border-subtle bg-surface-1"}`}>
                <span className="pb-2 text-xs font-bold text-muted">{idx + 1}</span>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] font-semibold text-muted">What it is for</span>
                  <input className={inputCls} value={r.description} disabled={r.locked} maxLength={512}
                    onChange={(e) => setRow(r.key, { description: e.target.value })} placeholder="e.g. Milestone 1 – Design sign-off" />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] font-semibold text-muted">Planned date</span>
                  <input type="date" className={inputCls} value={r.planned_date} disabled={r.locked}
                    onChange={(e) => setRow(r.key, { planned_date: e.target.value })} />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] font-semibold text-muted">Before GST (₹)</span>
                  <input className={inputCls} inputMode="decimal" value={r.amount} disabled={r.locked}
                    onChange={(e) => {
                      const a = num(e.target.value);
                      setRow(r.key, { amount: e.target.value, percent: a && poValue ? String(round2((a / poValue) * 100)) : "" });
                    }} />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] font-semibold text-muted">% of PO</span>
                  <input className={inputCls} inputMode="decimal" value={r.percent} disabled={r.locked}
                    onChange={(e) => {
                      const p = num(e.target.value);
                      setRow(r.key, { percent: e.target.value, amount: p && poValue ? round2((poValue * p) / 100).toFixed(2) : r.amount });
                    }} />
                </label>
                {r.locked ? (
                  <span className="pb-2 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300" title="Invoiced — its invoice decides">✓</span>
                ) : (
                  <button type="button" aria-label={`Remove row ${idx + 1}`} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    className="mb-1 rounded-md p-1.5 text-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40">
                    <Trash2 size={14} aria-hidden />
                  </button>
                )}
              </div>
            ))}
            <button type="button" onClick={() => setRows((rs) => [...rs, { key: key(), description: "", planned_date: "", amount: "", percent: "", project_id: null }])}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-subtle px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface-2">
              <Plus size={12} aria-hidden /> Add a row
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-subtle pt-3">
            <span className={`text-sm ${draftTotal > poValue ? "font-semibold text-rose-700 dark:text-rose-300" : "text-secondary"}`}>
              Plan {rupees(draftTotal)} of {rupees(poValue)}
              {draftTotal < poValue && ` · ${rupees(poValue - draftTotal)} not planned`}
            </span>
            {saveErr && <span className="text-sm font-semibold text-rose-700 dark:text-rose-300" role="alert">{saveErr}</span>}
            <div className="ml-auto flex gap-2">
              <button type="button" className={btnSecondary} onClick={() => { setEditing(false); setSaveErr(""); }} disabled={busy}>
                <X size={14} aria-hidden /> Cancel
              </button>
              <button type="button" className={btnPrimary} onClick={() => void save()} disabled={busy || !!problem}
                title={problem || undefined}>
                <Save size={14} aria-hidden /> {busy ? "Saving…" : "Save plan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {raise && (
        <ManualInvoiceDialog
          mode="plan"
          plan={{
            poId, poNumber: plan.po.po_number, poBalance: plan.po.balance, taxSlab: plan.po.tax_slab,
            item: raise, projects: plan.projects,
            defaultProjectId: raise.project_id ?? (plan.projects.length === 1 ? plan.projects[0].id : null),
            creditDays: plan.credit_days, suggestedNumber: plan.next_invoice_number, customerName,
            currency: plan.po.currency,
          }}
          onClose={() => setRaise(null)}
          onSaved={(msg) => { setRaise(null); notify(msg); load(); onChanged?.(); }}
        />
      )}
    </section>
  );
}
