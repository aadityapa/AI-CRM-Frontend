/** A tax invoice raised by hand — no timesheet (30 Nov 2026).
 *
 * One dialog for both doors:
 *  - Invoices ▸ New invoice (`mode="new"`): pick the customer, project and PO,
 *    type the invoice number and the lines → `POST /api/invoices`.
 *  - A PO billing-plan row ("Raise invoice", `mode="plan"`): the PO and the row
 *    are fixed, the line is pre-filled → `POST …/billing-plan/{row}/invoice`.
 *
 * The invoice NUMBER is typed by Finance (checked while typed — one number,
 * once); the suggested next number is one click away. GST is worked out by the
 * server from the billing branch / PO — the preview here is the PO's slab.
 */
import { useEffect, useMemo, useState } from "react";
import { FileCheck2, Plus, ReceiptText, Trash2, Wand2 } from "lucide-react";

import { crmGet, crmPost } from "../../api";
import { Modal, inputCls } from "../ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, useCtrlEnter } from "../dialogKit";
import { InvoiceNumberHint, useInvoiceNumberCheck } from "./InvoiceNumberCheck";
import { RoundOffToggle } from "./ProformaActions";
import { ExchangeRateField } from "./ExchangeRateField";
import { fmtMoney, isForeign, isZeroRated, rateProblem, symbolOf } from "../../lib/currency";
import { fetchAllMaster } from "../../lib/fetchAllMaster";
import { useActiveCustomers } from "../../lib/activeCustomers";
import {
  addDaysIso, invoiceProblem, iso, linesTotal, num, type LineDraft, type PlanItem,
} from "../../lib/billingPlan";

type ProjectRow = { id: number; name: string; customer_id: number | null };
type PoRow = {
  id: number; po_number: string; customer_id: number; balance_value: number | string;
  total_value?: number | string; end_date?: string | null; tax_slab?: number | string | null; status?: string;
  currency?: string | null;
};

let lineSeq = 0;
const newLine = (description = "", qty = "1", rate = ""): LineDraft => ({
  key: `l${(lineSeq += 1)}`, description, qty, rate,
});

const DESC_PICKS = ["Monthly fee", "Milestone", "Professional services as per PO", "Travel & expenses"];

export type PlanContext = {
  poId: number;
  poNumber: string;
  poBalance: number;
  taxSlab: number | null;
  item: PlanItem;
  projects: { id: number; name: string }[];
  defaultProjectId: number | null;
  creditDays: number;
  suggestedNumber: string;
  customerName?: string;
  /** 0173 — the PO's currency. */
  currency?: string | null;
};

export function ManualInvoiceDialog({ mode, plan, onClose, onSaved }: {
  mode: "new" | "plan";
  plan?: PlanContext;
  onClose: () => void;
  /** Called with the server's message and the new invoice. */
  onSaved: (message: string, invoice: { id: number; invoice_number: string }) => void;
}) {
  const isPlan = mode === "plan" && !!plan;
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [projectId, setProjectId] = useState<number | null>(isPlan ? plan!.defaultProjectId : null);
  const [poId, setPoId] = useState<number | null>(isPlan ? plan!.poId : null);
  const [number, setNumber] = useState("");
  const [suggested, setSuggested] = useState(isPlan ? plan!.suggestedNumber : "");
  const [date, setDate] = useState(iso(new Date()));
  const [dueDate, setDueDate] = useState("");
  const [lines, setLines] = useState<LineDraft[]>(() => isPlan
    ? [newLine(plan!.item.description, "1", String(plan!.item.amount))]
    : [newLine()]);
  const [round, setRound] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const customers = useActiveCustomers(customerId);

  const check = useInvoiceNumberCheck(number);
  const numberTaken = check.state === "taken";

  useEffect(() => {
    if (isPlan) return;
    fetchAllMaster<ProjectRow>("/api/projects").then(setProjects).catch(() => setProjects([]));
    fetchAllMaster<PoRow>("/api/purchase-orders?status=Active").then(setPos).catch(() => setPos([]));
    crmGet<{ invoice_number: string }>("/api/invoices/next-number")
      .then((r) => setSuggested(r.data?.invoice_number || "")).catch(() => {});
  }, [isPlan]);

  const custProjects = useMemo(
    () => (customerId ? projects.filter((p) => p.customer_id === customerId) : projects),
    [projects, customerId]);
  const project = projects.find((p) => p.id === projectId) || null;
  const effCustomer = customerId ?? project?.customer_id ?? null;
  const custPos = useMemo(
    () => (effCustomer ? pos.filter((p) => p.customer_id === effCustomer) : pos),
    [pos, effCustomer]);
  const po = isPlan ? null : pos.find((p) => p.id === poId) || null;

  const poBalance = isPlan ? plan!.poBalance : po ? Number(po.balance_value || 0) : null;
  // 0173 — a dollar PO's invoice is in $ and asks the $ → ₹ rate; GST 0 % = LUT.
  const cur = isPlan ? (plan!.currency || "INR") : (po?.currency || "INR");
  const money = (v: number) => fmtMoney(v, cur);
  const [rate, setRate] = useState("");
  const slab = isPlan ? plan!.taxSlab : po?.tax_slab != null ? Number(po.tax_slab) : null;
  const sub = linesTotal(lines);
  const gst = slab != null ? Math.round(sub * slab) / 100 : null;
  const grand = gst != null ? (round ? Math.round(sub + gst) : Math.round((sub + gst) * 100) / 100) : null;
  const creditDays = isPlan ? plan!.creditDays : null;
  const autoDue = creditDays != null && date ? addDaysIso(date, creditDays) : "";

  const problem = invoiceProblem({
    number, numberTaken, date, dueDate, projectId: projectId ?? (isPlan && plan!.projects.length === 1 ? plan!.projects[0].id : null),
    lines, poBalance,
  }) || rateProblem(cur, rate);
  const rateBody = isForeign(cur) ? { exchange_rate: Number(rate) } : {};

  const setLine = (key: string, patch: Partial<LineDraft>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const submit = async () => {
    if (problem || busy) { if (problem) setError(problem); return; }
    setBusy(true);
    setError("");
    try {
      if (isPlan) {
        const res = await crmPost<{ invoice: { id: number; invoice_number: string } }>(
          `/api/purchase-orders/${plan!.poId}/billing-plan/${plan!.item.id}/invoice`, {
            invoice_number: number.trim(), invoice_date: date, due_date: dueDate || null,
            description: lines[0].description.trim(), amount: num(lines[0].rate) ?? undefined,
            project_id: projectId, round_off: round, ...rateBody,
          });
        onSaved(res.message || "Invoice raised", res.data.invoice);
      } else {
        const res = await crmPost<{ id: number; invoice_number: string }>("/api/invoices", {
          project_id: projectId, po_id: poId, invoice_number: number.trim(), invoice_date: date,
          due_date: dueDate || null, round_off: round, ...rateBody,
          lines: lines.map((l) => ({ description: l.description.trim(), qty: num(l.qty), rate: num(l.rate) })),
        });
        onSaved(res.message || "Invoice created", res.data);
      }
    } catch (e: any) {
      setError(e?.message || "Could not create the invoice");
      setBusy(false);
    }
  };
  useCtrlEnter(() => void submit());

  const dirty = !!number || lines.some((l) => l.description || l.rate) || !!projectId;
  const projectChoices = isPlan ? plan!.projects : custProjects;

  return (
    <Modal
      xl
      title={isPlan ? "Raise invoice from the billing plan" : "New invoice"}
      onClose={onClose}
      dirty={dirty && !busy}
      hero={
        <DialogHero
          tone="emerald"
          icon={ReceiptText}
          eyebrow={isPlan ? `PO ${plan!.poNumber} · billing plan` : "Invoice without a timesheet"}
          title={isPlan ? plan!.item.description : "Raise a tax invoice"}
          subtitle={isPlan
            ? "The invoice draws the PO by its value before GST. Then: customer approval → IRN → map the payment."
            : "For SOW / fixed-price work billed straight against a PO."}
          person={isPlan && plan!.customerName ? { name: plan!.customerName, meta: `PO ${plan!.poNumber}` } : null}
          flow={{ steps: ["Invoice", "Customer approval", "IRN", "Payment mapped"], current: 0 }}
        />
      }
      footer={
        <DialogActions
          onCancel={onClose}
          busy={busy}
          tone="emerald"
          icon={FileCheck2}
          label={`Generate invoice${grand != null ? ` · ${money(grand)}` : ""}`}
          busyLabel="Generating…"
          disabled={!!problem}
          onConfirm={() => void submit()}
          hint={problem ? <span className="text-amber-700 dark:text-amber-300">{problem}</span> : "Ctrl + Enter to generate"}
        />
      }
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-4">
          <DialogSection n={1} tone="emerald" title="Invoice number" done={!!number.trim() && !numberTaken}
            hint="Type the number as it goes to the customer — it may be used only once.">
            <input className={inputCls} value={number} maxLength={64} placeholder="e.g. KRNX26-27-41-BI"
              aria-label="Invoice number" aria-invalid={numberTaken || undefined}
              onChange={(e) => setNumber(e.target.value)} />
            <InvoiceNumberHint check={check} />
            {suggested && !number && (
              <button type="button" onClick={() => setNumber(suggested)}
                className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">
                <Wand2 size={12} aria-hidden /> Use the next number: {suggested}
              </button>
            )}
          </DialogSection>

          <DialogSection n={2} tone="emerald" title={isPlan ? "Project" : "Customer, project & PO"}
            done={!!projectId || (isPlan && plan!.projects.length === 1)}>
            <div className="grid gap-3 sm:grid-cols-3">
              {!isPlan && (
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-secondary">Customer</span>
                  <select className={inputCls} value={customerId ?? ""}
                    onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null;
                      setCustomerId(v); setProjectId(null); setPoId(null); }}>
                    <option value="">All customers</option>
                    {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              )}
              <label className={`block ${isPlan ? "sm:col-span-3" : ""}`}>
                <span className="mb-1 block text-xs font-semibold text-secondary">Project</span>
                <select className={inputCls} value={projectId ?? ""}
                  onChange={(e) => { const v = e.target.value ? Number(e.target.value) : null;
                    setProjectId(v);
                    if (!isPlan && v) { const p = projects.find((x) => x.id === v); if (p?.customer_id) setCustomerId(p.customer_id); } }}>
                  <option value="">{isPlan && plan!.projects.length === 1 ? plan!.projects[0].name : "Pick the project…"}</option>
                  {projectChoices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              {!isPlan && (
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-secondary">Purchase order</span>
                  <select className={inputCls} value={poId ?? ""}
                    onChange={(e) => setPoId(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">No PO</option>
                    {custPos.map((p) => (
                      <option key={p.id} value={p.id}>{p.po_number} · {fmtMoney(Number(p.balance_value || 0), p.currency)} left</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </DialogSection>

          <DialogSection n={3} tone="emerald" title="Dates" done={!!date}>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Invoice date</span>
                <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Due date</span>
                <input type="date" className={inputCls} value={dueDate} min={date || undefined}
                  onChange={(e) => setDueDate(e.target.value)} />
                <span className="mt-1 block text-[11px] text-muted">
                  {dueDate ? "As typed." : autoDue
                    ? `Blank = ${creditDays} days after the invoice date (${autoDue.split("-").reverse().join("/")}).`
                    : "Blank = the customer branch / PO payment terms."}
                </span>
              </label>
            </div>
          </DialogSection>

          <DialogSection n={4} tone="emerald" title="What the invoice is for" done={sub > 0}
            hint="Each line prints on the invoice exactly as written."
            action={!isPlan ? (
              <button type="button" onClick={() => setLines((ls) => [...ls, newLine()])}
                className="inline-flex items-center gap-1 rounded-full border border-subtle px-2.5 py-1 text-xs font-semibold hover:bg-surface-2">
                <Plus size={12} aria-hidden /> Add line
              </button>
            ) : undefined}>
            <div className="space-y-2.5">
              {lines.map((l, i) => (
                <div key={l.key} className="rounded-card border border-subtle bg-surface-1 p-2.5">
                  <div className="flex items-start gap-2">
                    <span className="mt-2 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-100 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">{i + 1}</span>
                    <div className="min-w-0 flex-1 space-y-2">
                      <input className={inputCls} value={l.description} maxLength={512}
                        placeholder="e.g. Milestone 2 – Design delivery as per PO" aria-label={`Line ${i + 1} description`}
                        onChange={(e) => setLine(l.key, { description: e.target.value })} />
                      {!l.description && (
                        <div className="flex flex-wrap gap-1">
                          {DESC_PICKS.map((p) => (
                            <button key={p} type="button" onClick={() => setLine(l.key, { description: p })}
                              className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-secondary hover:bg-surface-3">{p}</button>
                          ))}
                        </div>
                      )}
                      {/* 30 Nov 2026: no Qty / Rate — a line is what it is for and its amount. */}
                      <label className="block max-w-xs">
                        <span className="mb-0.5 block text-[11px] font-semibold text-muted">Amount before GST ({symbolOf(cur)})</span>
                        <span className="relative block">
                          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-muted">{symbolOf(cur)}</span>
                          <input className={`${inputCls} !pl-7 font-semibold`} inputMode="decimal" value={l.rate}
                            aria-label={`Line ${i + 1} amount before GST`} placeholder="0.00"
                            onChange={(e) => setLine(l.key, { rate: e.target.value, qty: "1" })} />
                        </span>
                      </label>
                    </div>
                    {lines.length > 1 && (
                      <button type="button" aria-label={`Remove line ${i + 1}`} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                        className="mt-2 rounded-md p-1.5 text-muted hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40">
                        <Trash2 size={14} aria-hidden />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {isPlan && Math.abs(sub - plan!.item.amount) > 0.001 && (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  The plan said {money(plan!.item.amount)} — this invoice is {money(sub)}.
                </p>
              )}
            </div>
          </DialogSection>
          <ExchangeRateField currency={cur} value={rate} onChange={setRate} amount={grand ?? sub} />
          {!isForeign(cur) && <RoundOffToggle value={round} onChange={setRound} />}
          <DialogFailure message={error} />
        </div>

        <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
          <div className="rounded-card border border-subtle bg-surface-1 p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">This invoice</p>
            <dl className="mt-2 space-y-1.5 text-sm">
              <div className="flex justify-between gap-2"><dt className="text-secondary">Before GST</dt><dd className="font-semibold">{money(sub)}</dd></div>
              <div className="flex justify-between gap-2"><dt className="text-secondary">GST{slab != null ? ` (${slab}%)` : ""}</dt>
                <dd>{gst != null ? money(gst) : "From the branch"}</dd></div>
              {grand != null && (
                <div className="flex justify-between gap-2 border-t border-subtle pt-1.5"><dt className="font-semibold">Total</dt>
                  <dd className="text-base font-bold text-emerald-700 dark:text-emerald-300">{money(grand)}</dd></div>
              )}
            </dl>
            <p className="mt-2 text-[11px] text-muted">{isZeroRated(slab)
              ? "GST 0 % — export of services under LUT: no tax on this invoice."
              : "GST is worked out on save from the customer branch (CGST + SGST or IGST)."}</p>
          </div>
          {poBalance != null && (
            <div className="rounded-card border border-subtle bg-surface-1 p-3.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted">PO {isPlan ? plan!.poNumber : po?.po_number}</p>
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-secondary">Left now</dt><dd>{money(poBalance)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-secondary">After this</dt>
                  <dd className={`font-semibold ${poBalance - sub < 0 ? "text-rose-700 dark:text-rose-300" : ""}`}>{money(poBalance - sub)}</dd></div>
              </dl>
            </div>
          )}
          <div className="rounded-card border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            After this: the Sales Manager / Sales Head confirms the customer approved it, Finance adds the IRN, and the
            payment is mapped in Received Amount.
          </div>
        </aside>
      </div>
    </Modal>
  );
}
