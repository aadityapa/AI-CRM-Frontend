/**
 * TDS the customer withholds on an invoice (16 Oct 2026, Finance ask).
 *
 * Three pieces, used by Customer Received Amount, the invoice page and the
 * TDS register:
 *
 *  - `TdsDeductionModal` — opens when Finance ticks an invoice in "Add received
 *    amount" (or presses Record TDS on the invoice): did the customer deduct
 *    TDS, at what %, on what base (before GST — the default, CBDT circular
 *    23/2017 — or the invoice total). Shows the TDS and the amount we should
 *    actually receive from the customer.
 *  - `TdsChip` — "TDS ₹10,000 · Pending from client" on a receipt / invoice line.
 *  - `TdsDetailModal` — click the chip: this invoice's TDS, how long it has been
 *    pending from the client, and "Mark received (Form 16A)" for Finance.
 *
 * The server owns the maths (`services/tds.py`); `computeTds` here mirrors it
 * for the live preview only.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft, BadgeCheck, CalendarClock, CheckCircle2, FileCheck2, Hourglass, Landmark, Percent, Receipt, RotateCcw,
  SlidersHorizontal, Split, Wallet,
} from "lucide-react";

import { crmGet, crmPost } from "../../api";
import { CrmLink } from "../../routerHooks";
import { Modal, inputCls } from "../ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, WhatHappens, useCtrlEnter } from "../dialogKit";

/** "received" (30 Nov 2026): Finance types what the customer paid; the TDS is
 * the rest of the open balance and the typed amount is the cash mapped. */
export type TdsBase = "taxable" | "total" | "received" | "part" | "full";
export type TdsSection = { section: string; rate: number; label: string };
/** What Finance chose for one invoice in the receipt dialog. With base
 * "received", `received` is the cash this invoice takes and `rate` is only the
 * implied % (not sent). */
export type TdsChoice = {
  rate: number; base: TdsBase; section?: string | null; amount: number; baseAmount: number; received?: number | null;
};

/** Same ceiling as the server's `services/tds.MAX_RATE`. */
export const MAX_TDS_RATE = 30;
/** TDS above this % of the value before GST is almost always a part payment
 * (30 Nov 2026) — the pop-up asks before saving it as TDS. */
export const HIGH_TDS_PCT = 20;

/** "part" (30 Nov 2026): a part payment — the typed amount is cash, no TDS now.
 * "full" (1 Dec 2026): the typed amount clears the invoice, no TDS. */
export const sendsTds = (c: TdsChoice | null | undefined): c is TdsChoice => !!c && c.base !== "part" && c.base !== "full";
/** The invoice's cash is set by the pop-up (amount received / part payment / paid in full). */
export const locksCash = (c: TdsChoice | null | undefined) => !!c && (c.base === "received" || c.base === "part" || c.base === "full");

/** The usual TDS rates a "rest of the balance" is matched against. */
export const USUAL_TDS_RATES = [10, 2, 1, 5];

/** PURE (1 Dec 2026) — read the one amount Finance types for an invoice: does it
 * clear the invoice, and if not, is the rest a usual TDS? `available` is what is
 * left on the received amount for this invoice (undefined = not known yet). */
export function readPayment(
  inv: Pick<TdsInvoice, "sub_total" | "balance_amount" | "tds_deducted">,
  amount: number | null,
  opts: { available?: number | null; rates?: number[] } = {},
) {
  const balance = round2(Number(inv.balance_amount) || 0);
  const sub = round2(Number(inv.sub_total) || 0);
  const tdsAllowed = !(Number(inv.tds_deducted) > 0);
  const a = amount == null || !Number.isFinite(amount) ? null : round2(amount);
  const rest = a == null ? balance : Math.max(0, round2(balance - a));
  const pct = sub > 0 ? round2((rest * 100) / sub) : null;
  const rates = opts.rates?.length ? opts.rates : USUAL_TDS_RATES;
  let kind: "none" | "over" | "full" | "short" = "none";
  let problem = "";
  if (a == null || a <= 0) problem = "Type the amount the customer paid for this invoice";
  else if (a > balance + 0.005) { kind = "over"; problem = `That is more than the ${inr(balance)} still due on this invoice`; }
  else kind = rest <= 0.005 ? "full" : "short";
  if (!problem && opts.available != null && a! > round2(opts.available) + 0.005) {
    problem = `This received amount has only ${inr(opts.available)} left to map — type up to that, or edit the receipt's amount first`;
  }
  const tdsMatch = kind === "short" && tdsAllowed
    ? rates.find((r) => Math.abs(rest - round2((sub * r) / 100)) <= 1) ?? null : null;
  return { amount: a, balance, rest, pct, kind, tdsMatch, tdsAllowed, problem };
}

/** PURE — one-tap amounts for the box, without repeats. */
export function quickFills(inv: TdsInvoice, available?: number | null) {
  const balance = round2(Number(inv.balance_amount) || 0);
  const sub = round2(Number(inv.sub_total) || 0);
  const out: { key: string; label: string; value: number }[] = [];
  const add = (key: string, label: string, value: number) => {
    const v = round2(value);
    if (v > 0 && v <= balance + 0.005 && !out.some((o) => Math.abs(o.value - v) < 0.005)) out.push({ key, label, value: v });
  };
  if (available != null && available > 0 && available < balance - 0.005) add("receipt", "All of this received amount", available);
  add("balance", "Whole balance", balance);
  if (!(Number(inv.tds_deducted) > 0)) {
    for (const r of [10, 2]) add(`tds${r}`, `Balance less ${r}% TDS`, balance - round2((sub * r) / 100));
  }
  const openGst = partPayment(inv, null).openGst;
  if (openGst > 0 && openGst < balance - 1) add("gst", "Just the GST", openGst);
  return out;
}

const MATCH = 1;

/** PURE — mirror of the server's `services/payment_split.split_payment` for one
 * cash payment on `inv`: what is open, the GST part and the value-before-GST
 * part of this payment, what stays due, and what the rest should be at the
 * usual TDS rates. */
export function partPayment(inv: TdsInvoice, amount: number | null) {
  const T = round2(Number(inv.grand_total) || 0);
  const G = round2(Number(inv.tax_amount) || 0);
  const sub = round2(Number(inv.sub_total) || 0);
  const balance = round2(Number(inv.balance_amount) || 0);
  const priorCash = round2(Number(inv.paid_amount) || 0);
  const priorGst = inv.gst_paid != null ? round2(Number(inv.gst_paid)) : (T > 0 ? round2((priorCash * G) / T) : 0);
  const tds = round2(Number(inv.tds_deducted) || 0);
  const adj = round2(Number(inv.settled_adjustment) || 0);
  const openGst = Math.max(0, round2(G - priorGst));
  const openBase = Math.max(0, round2((T - G) - (priorCash - priorGst) - tds - adj));
  const a = amount == null || !Number.isFinite(amount) ? null : round2(amount);
  let gstNow = 0;
  let how: "final" | "gst_first" | "pro_rata" | "no_gst" | "none" = "none";
  if (a != null && a > 0) {
    const open = openGst + openBase;
    if (openGst <= 0) how = "no_gst";
    else if (a >= open - MATCH) { gstNow = Math.min(a, openGst); how = "final"; }
    else if (Math.abs(a - openGst) <= MATCH) { gstNow = Math.min(a, openGst); how = "gst_first"; }
    else { gstNow = open > 0 ? Math.min(round2((a * openGst) / open), openGst) : 0; how = "pro_rata"; }
  }
  gstNow = round2(gstNow);
  const baseNow = a == null ? 0 : round2(Math.max(0, a) - gstNow);
  const baseEarlier = round2(priorCash - priorGst);
  const baseIn = round2(baseEarlier + baseNow + tds + adj);
  const after = a == null ? balance : Math.max(0, round2(balance - a));
  const next = tds > 0 ? [] : [10, 2].map((rate) => {
    const t = Math.min(round2(Math.max(0, openBase - baseNow)), round2((sub * rate) / 100));
    return { rate, tds: t, cash: Math.max(0, round2(after - t)) };
  });
  let problem = "";
  if (a == null || a <= 0) problem = "Type the amount the customer paid now";
  else if (a >= balance - 0.005) problem = "That pays the whole open balance — this is not a part payment";
  return {
    received: a, how, problem, gstNow, baseNow, after,
    earlier: { gst: priorGst, base: baseEarlier, total: priorCash },
    due: { gst: Math.max(0, round2(openGst - gstNow)), base: Math.max(0, round2(sub - Math.min(sub, baseIn))) },
    roundOff: round2(T - sub - G), openGst, tdsBooked: tds, next,
  };
}

/** PURE — mirror of `services/tds.received_split`: the TDS left once the
 * customer paid `received`, the implied % on the value before GST, and the first
 * reason it cannot be used. */
export function receivedSplit(inv: Pick<TdsInvoice, "sub_total" | "balance_amount">, received: number | null) {
  const balance = round2(Number(inv.balance_amount) || 0);
  const sub = round2(Number(inv.sub_total) || 0);
  const got = received == null || !Number.isFinite(received) ? null : round2(received);
  const amount = got == null ? 0 : Math.max(0, round2(balance - got));
  const pct = sub > 0 ? round2((amount * 100) / sub) : null;
  let problem = "";
  if (got == null || got <= 0) problem = "Type the amount the customer paid for this invoice";
  else if (got >= balance) problem = "That pays the whole open balance — nothing was withheld, choose No TDS";
  return { received: got, amount, pct, problem };
}

/** PURE — the payload fields for one TDS choice (receipt + record-tds). */
export function tdsPayload(c: TdsChoice) {
  if (c.base === "part" || c.base === "full") return null;
  return c.base === "received"
    ? { tds_rate: null, tds_base: "received", received_amount: c.received ?? null, section: c.section || null }
    : { tds_rate: c.rate, tds_base: c.base, section: c.section || null };
}

/** PURE — the chip on a ticked invoice before saving. */
export function tdsChipText(c: TdsChoice) {
  if (c.base === "full") return `Paid in full ${inr(c.received ?? 0)} · no TDS`;
  if (c.base === "part") return `Part payment ${inr(c.received ?? 0)} · no TDS now · the rest stays due`;
  return c.base === "received"
    ? `Received ${inr(c.received ?? 0)} · TDS ${inr(c.amount)} (${c.rate}%) pending from client`
    : `TDS ${c.rate}% · ${inr(c.amount)} pending from client`;
}

/** PURE — words for how a booked TDS was worked out. */
export function tdsBasisText(t: Pick<TdsInfo, "tds_rate" | "tds_base" | "base_amount">) {
  if (t.tds_base === "received") return `Rest of the balance after ${t.base_amount != null ? inr(t.base_amount) : "the amount"} received`;
  if (t.tds_rate != null) return `${t.tds_rate}% on ${t.tds_base === "total" ? "the invoice total" : "the value before GST"}${t.base_amount != null ? ` (${inr(t.base_amount)})` : ""}`;
  return "Amount entered by hand";
}
/** A booked TDS record as the server serialises it. */
export type TdsInfo = {
  id: number; invoice_id: number; tds_amount: number; tds_paid: number; tds_balance: number;
  tds_status: string; status_label?: string; tds_rate?: number | null; tds_base?: string | null;
  base_amount?: number | null; section?: string | null; receipt_id?: number | null; created_at?: string | null;
  invoice_number?: string | null; customer_name?: string | null; deducted_on?: string | null;
  pending_days?: number | null; receipt_reference?: string | null;
};
/** The figures of the invoice the TDS is on. */
export type TdsInvoice = {
  id: number; invoice_number?: string | null; sub_total: number; tax_amount: number;
  grand_total: number; paid_amount?: number; balance_amount: number;
  employee_name?: string | null; month_label?: string | null;
  /** GST already paid in cash (0168) · TDS booked · a settlement — for the part-payment split. */
  gst_paid?: number | null; tds_deducted?: number | null; settled_adjustment?: number | null;
};

export const DEFAULT_SECTIONS: TdsSection[] = [
  { section: "194J", rate: 10, label: "194J · professional / technical services" },
  { section: "194J", rate: 2, label: "194J · technical services (2%)" },
  { section: "194C", rate: 2, label: "194C · contract work (company)" },
  { section: "194C", rate: 1, label: "194C · contract work (individual / HUF)" },
];

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const inr = (v: number | null | undefined) =>
  v == null ? "—" : `₹${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** PURE — mirror of `services/tds.work_out` for the preview. */
export function computeTds(inv: Pick<TdsInvoice, "sub_total" | "grand_total">, rate: number, base: TdsBase) {
  const baseAmount = round2(Number(base === "total" ? inv.grand_total : inv.sub_total) || 0);
  const amount = rate > 0 ? round2((baseAmount * rate) / 100) : 0;
  return { baseAmount, amount };
}

/** PURE — what the customer still owes in money once the TDS is taken off. */
export function netDue(balance: number, tds: number) {
  return Math.max(0, round2((Number(balance) || 0) - (Number(tds) || 0)));
}

export function tdsStatusLabel(t: Pick<TdsInfo, "tds_status" | "status_label">) {
  return t.status_label || ({ Pending: "Pending from client", Partially_Paid: "Partly received", Paid: "Received (Form 16A)" } as Record<string, string>)[t.tds_status] || t.tds_status;
}

/* ------------------------------------------------------------------ chip */

export function TdsChip({ tds, onClick, compact }: { tds: TdsInfo; onClick?: () => void; compact?: boolean }) {
  const pending = Number(tds.tds_balance || 0) > 0;
  const cls = pending
    ? "bg-amber-50 text-amber-800 ring-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800"
    : "bg-emerald-50 text-emerald-800 ring-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-200 dark:ring-emerald-800";
  const body = (
    <>
      {pending ? <Hourglass size={11} aria-hidden /> : <BadgeCheck size={11} aria-hidden />}
      TDS {inr(tds.tds_amount)}
      <span className="font-normal">· {compact ? (pending ? "pending" : "received") : tdsStatusLabel(tds)}</span>
    </>
  );
  const base = `inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${cls}`;
  if (!onClick) return <span className={base} title={tdsStatusLabel(tds)}>{body}</span>;
  return (
    <button type="button" className={`${base} hover:underline`} title={`${tdsStatusLabel(tds)} — open`}
      onClick={(e) => { e.stopPropagation(); onClick(); }}>
      {body}
    </button>
  );
}

/* ------------------------------------------------- the deduction pop-up */

const choiceCls = (on: boolean) => `rounded-card border px-3 py-2.5 text-left text-sm transition-colors ${on
  ? "border-amber-500 bg-amber-50 ring-2 ring-amber-400 dark:bg-amber-950/30"
  : "border-subtle bg-surface-1 hover:border-amber-300"}`;
const pill = (on: boolean) => `rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on
  ? "border-amber-500 bg-amber-500 text-[#fff] shadow-raised"
  : "border-subtle bg-surface-1 text-secondary hover:border-amber-300 hover:text-primary"}`;

/**
 * "Did the customer deduct TDS on this invoice?" — or did they pay only part of
 * it now (30 Nov 2026)?
 * `onSave(choice)` — a choice, or null for "no TDS". A part payment comes back as
 * `{base: "part", received}`: the typed amount is cash, no TDS is booked, the rest
 * stays due. `mode="record"` posts to the invoice's record-tds itself (invoice
 * page) and calls `onSaved`; it offers no part payment (there is no cash there).
 */
type Answer = "tds" | "none" | "part";

type TdsModalProps = {
  invoice: TdsInvoice;
  initial?: TdsChoice | null;
  defaultRate?: number;
  sections?: TdsSection[];
  customerName?: string | null;
  onClose: () => void;
  onSave?: (choice: TdsChoice | null) => void;
  mode?: "choose" | "record";
  onSaved?: (message: string) => void;
  /** What is left on the received amount for this invoice (1 Dec 2026) — the
   * simple pop-up starts with it. Undefined when not known yet. */
  available?: number | null;
};

/**
 * Opens the SIMPLE pop-up (1 Dec 2026, Finance: "too confusing") — one amount,
 * the app works out the rest. "Record TDS" on the invoice page, and a TDS on the
 * invoice total, still use the detailed view.
 */
export function TdsDeductionModal(props: TdsModalProps) {
  const { mode = "choose", initial } = props;
  const [detailed, setDetailed] = useState(mode === "record" || initial?.base === "total");
  if (detailed) {
    return <TdsDetailedModal {...props} onSimple={mode === "choose" ? () => setDetailed(false) : undefined} />;
  }
  return <QuickPaymentModal {...props} onDetailed={() => setDetailed(true)} />;
}

function TdsDetailedModal({
  invoice, initial, defaultRate = 10, sections = DEFAULT_SECTIONS, customerName, onClose, onSave, mode = "choose", onSaved, onSimple,
}: TdsModalProps & { onSimple?: () => void }) {
  const [answer, setAnswer] = useState<Answer>(initial === null || initial?.base === "full" ? "none" : initial?.base === "part" ? "part" : "tds");
  const deducted = answer === "tds";
  const [rate, setRate] = useState<string>(String(sendsTds(initial) && initial.rate > 0 ? initial.rate : defaultRate));
  const [base, setBase] = useState<TdsBase>(sendsTds(initial) ? initial.base : "taxable");
  const [section, setSection] = useState<string>(initial?.section ?? (sections.find((s) => s.rate === (initial?.rate ?? defaultRate))?.section || ""));
  const [receivedText, setReceivedText] = useState<string>(initial?.base === "received" && initial.received != null ? String(initial.received) : "");
  const [partText, setPartText] = useState<string>(initial?.base === "part" && initial.received != null ? String(initial.received) : "");
  const [bigTdsOk, setBigTdsOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const byReceived = base === "received";
  const r = Number(rate);
  const rateOk = deducted && !byReceived ? r > 0 && r <= MAX_TDS_RATE : true;
  const typedReceived = receivedText.trim() === "" ? null : Number(receivedText.replace(/[₹,\s]/g, ""));
  const typedPart = partText.trim() === "" ? null : Number(partText.replace(/[₹,\s]/g, ""));
  const split = useMemo(() => receivedSplit(invoice, typedReceived), [invoice, typedReceived]);
  const part = useMemo(() => partPayment(invoice, typedPart), [invoice, typedPart]);
  const byRate = useMemo(
    () => computeTds(invoice, deducted && rateOk && !byReceived ? r : 0, byReceived ? "taxable" : base),
    [invoice, deducted, rateOk, r, base, byReceived]);
  const amount = byReceived ? split.amount : byRate.amount;
  const baseAmount = byReceived ? (split.received ?? 0) : byRate.baseAmount;
  const balance = Number(invoice.balance_amount || 0);
  const tooMuch = deducted && !byReceived && amount > balance + 0.001;
  const highTds = deducted && byReceived && !split.problem && (split.pct ?? 0) > HIGH_TDS_PCT;
  const net = answer === "part" ? (part.received ?? 0)
    : deducted && byReceived ? (split.received ?? 0) : netDue(balance, deducted ? amount : 0);
  const gst = round2(Number(invoice.tax_amount || 0));
  const problem = answer === "none" ? ""
    : answer === "part" ? part.problem
    : byReceived ? (split.problem || (highTds && !bigTdsOk ? `TDS of ${split.pct}% is unusually high — record a part payment, or tick that it really is TDS` : ""))
    : !rateOk ? `Enter a TDS rate between 0 and ${MAX_TDS_RATE} %` : tooMuch ? `TDS is more than the open balance ${inr(balance)}` : "";

  const toPart = () => {
    setPartText(receivedText);
    setAnswer("part");
  };

  const save = async () => {
    if (problem) return;
    const choice: TdsChoice | null = answer === "none" ? null
      : answer === "part" ? { rate: 0, base: "part", section: null, amount: 0, baseAmount: 0, received: part.received }
      : byReceived
        ? { rate: split.pct ?? 0, base: "received", section: section || null, amount, baseAmount, received: split.received }
        : { rate: r, base, section: section || null, amount, baseAmount };
    if (mode === "choose") { onSave?.(choice); return; }
    if (!choice || !sendsTds(choice)) { onClose(); return; }
    setBusy(true);
    setError("");
    try {
      const res = await crmPost(`/api/invoices/${invoice.id}/record-tds`, tdsPayload(choice));
      onSaved?.(res.message || "TDS recorded — pending from client");
    } catch (e: any) {
      setError(e?.message || "Could not record the TDS");
      setBusy(false);
    }
  };
  useCtrlEnter(() => void save());

  const num = invoice.invoice_number || `#${invoice.id}`;
  const who = customerName || "the customer";
  const label = mode === "record" ? (deducted ? `Record TDS ${inr(amount)}` : "Close")
    : answer === "part" ? `Use · map ${inr(net)} now`
    : deducted ? `Use · receive ${inr(net)}` : "No TDS — receive in full";
  return (
    <Modal title={`TDS on ${num}`} onClose={onClose} xl
      hero={<DialogHero tone={answer === "part" ? "sky" : "amber"} icon={answer === "part" ? Split : Percent}
        eyebrow={answer === "part" ? "Part payment" : "Tax deducted at source"}
        title={answer === "part" ? <>{who} paid part of {num} now</> : <>Did {who} deduct TDS on {num}?</>}
        subtitle={answer === "part"
          ? "The amount paid now is mapped as cash and the invoice reads Partially paid. The rest stays due — when it arrives, map it here again and say whether TDS was taken off."
          : "Customers usually pay the invoice less TDS and deposit the TDS with the government. We count it as settled and follow it as pending from client until the Form 16A comes in."}
        flow={answer === "part"
          ? { steps: ["Invoice", "Part paid now", "Rest due", "Rest paid (less TDS)"], current: 1 }
          : { steps: ["Invoice", "Customer deducts TDS", "Pays the net amount", "Form 16A received"], current: deducted ? 2 : 1 }}
        chips={invoice.employee_name || invoice.month_label ? (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
            {[invoice.employee_name, invoice.month_label].filter(Boolean).join(" · ")}
          </span>
        ) : undefined} />}
      footer={<DialogActions tone={answer === "part" ? "sky" : "amber"} icon={Receipt}
        label={label}
        busy={busy} disabled={!!problem} onCancel={onClose} onConfirm={() => void save()}
        hint={problem ? <span className="text-warning">{problem}</span> : "Ctrl + Enter to confirm"} />}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">
          {onSimple && (
            <button type="button" onClick={onSimple}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300">
              <ArrowLeft size={13} aria-hidden /> Back to the simple view
            </button>
          )}
          <DialogSection n={1} title="What did the customer pay?" tone={answer === "part" ? "sky" : "amber"} done>
            <div className={`grid gap-2 ${mode === "choose" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`} role="radiogroup" aria-label="What did the customer pay">
              <button type="button" role="radio" aria-checked={deducted} className={choiceCls(deducted)} onClick={() => setAnswer("tds")}>
                <span className="block font-semibold text-primary">Yes — the customer deducted TDS</span>
                <span className="block text-xs text-muted">They paid the balance less TDS</span>
              </button>
              <button type="button" role="radio" aria-checked={answer === "none"} className={choiceCls(answer === "none")} onClick={() => setAnswer("none")}>
                <span className="block font-semibold text-primary">No TDS</span>
                <span className="block text-xs text-muted">They pay the full balance</span>
              </button>
              {mode === "choose" && (
                <button type="button" role="radio" aria-checked={answer === "part"} className={choiceCls(answer === "part")} onClick={() => setAnswer("part")}>
                  <span className="block font-semibold text-primary">Part payment <span className="text-[11px] font-normal text-sky-700 dark:text-sky-300">· rest later</span></span>
                  <span className="block text-xs text-muted">Paid only part now — the rest stays due</span>
                </button>
              )}
            </div>
          </DialogSection>

          {answer === "part" && (
            <DialogSection n={2} title="How much was paid now" tone="sky" done={!part.problem}
              hint="Type exactly what hit the bank for this invoice. We split it into GST and value before GST from the invoice itself.">
              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-secondary">Paid now by {who} for {num} (₹) *</span>
                  <input type="text" inputMode="decimal" autoComplete="off" className={`${inputCls} text-lg font-bold tabular-nums`}
                    value={partText} placeholder={`less than ${inr(balance)}`}
                    onChange={(e) => setPartText(e.target.value)} aria-label="Amount paid now for this invoice" />
                </label>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fill the amount paid now">
                  {part.openGst > 0 && part.openGst < balance - 1 && (
                    <button type="button" className={pill(typedPart != null && Math.abs(typedPart - part.openGst) < 0.005)}
                      onClick={() => setPartText(part.openGst.toFixed(2))}>
                      {inr(part.openGst)} <span className="font-normal opacity-80">(just the GST)</span>
                    </button>
                  )}
                  {balance > 2 && (
                    <button type="button" className={pill(typedPart != null && Math.abs(typedPart - round2(balance / 2)) < 0.005)}
                      onClick={() => setPartText(round2(balance / 2).toFixed(2))}>
                      {inr(round2(balance / 2))} <span className="font-normal opacity-80">(half)</span>
                    </button>
                  )}
                </div>
                {part.received != null && !part.problem && <PartSplitTable part={part} invoice={invoice} />}
              </div>
            </DialogSection>
          )}

          {deducted && (
            <DialogSection n={2} title="How the TDS is worked out" tone="amber" done={!problem}
              hint="TDS is normally on the value before GST. If you know what the customer actually paid, type it instead — the rest is the TDS.">
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="TDS worked out on">
                  <button type="button" role="radio" aria-checked={base === "taxable"} className={choiceCls(base === "taxable")} onClick={() => setBase("taxable")}>
                    <span className="block font-semibold text-primary">Value before GST <span className="text-[11px] font-normal text-emerald-700 dark:text-emerald-300">· usual</span></span>
                    <span className="block text-xs text-muted tabular-nums">{inr(invoice.sub_total)} × rate</span>
                  </button>
                  <button type="button" role="radio" aria-checked={base === "total"} className={choiceCls(base === "total")} onClick={() => setBase("total")}>
                    <span className="block font-semibold text-primary">Invoice total (incl. GST)</span>
                    <span className="block text-xs text-muted tabular-nums">{inr(invoice.grand_total)} × rate</span>
                  </button>
                  <button type="button" role="radio" aria-checked={byReceived} className={choiceCls(byReceived)} onClick={() => setBase("received")}>
                    <span className="block font-semibold text-primary">Amount received <span className="text-[11px] font-normal text-sky-700 dark:text-sky-300">· you type it</span></span>
                    <span className="block text-xs text-muted">What hit the bank for this invoice; the rest is TDS</span>
                  </button>
                </div>

                {byReceived ? (
                  <div className="space-y-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Amount received from {who} for {num} (₹) *</span>
                      <input type="text" inputMode="decimal" autoComplete="off" className={`${inputCls} text-lg font-bold tabular-nums`}
                        value={receivedText} placeholder={`less than ${inr(balance)}`}
                        onChange={(e) => { setReceivedText(e.target.value); setBigTdsOk(false); }} aria-label="Amount received for this invoice" />
                    </label>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fill the amount received">
                      {[10, 2].map((p) => {
                        const v = round2(balance - round2((Number(invoice.sub_total || 0) * p) / 100));
                        return v > 0 ? (
                          <button key={p} type="button" className={pill(typedReceived != null && Math.abs(typedReceived - v) < 0.005)}
                            onClick={() => setReceivedText(v.toFixed(2))}>
                            {inr(v)} <span className="font-normal opacity-80">({p}% withheld)</span>
                          </button>
                        ) : null;
                      })}
                    </div>
                    {split.received != null && !split.problem && (
                      <p className="rounded-control bg-surface-2 px-3 py-2 text-xs text-secondary">
                        Open balance {inr(balance)} − received {inr(split.received)} = <b className="text-amber-700 dark:text-amber-300">TDS {inr(split.amount)}</b>
                        {split.pct != null && <> · that is <b>{split.pct}%</b> of the value before GST</>}.
                        {" "}{inr(split.received)} is mapped to this invoice as cash.
                      </p>
                    )}
                    {highTds && (
                      <div className="rounded-control border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
                        <p className="font-semibold">This looks like a part payment, not TDS.</p>
                        <p className="mt-0.5">
                          TDS is normally 1–10% of the value before GST; this would book <b>{split.pct}%</b> ({inr(split.amount)}) as TDS
                          and close the invoice. If {who} will pay the rest later, record it as a part payment — the rest stays due.
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <button type="button" onClick={toPart}
                            className="inline-flex h-8 items-center gap-1.5 rounded-control bg-sky-600 px-3 font-semibold text-[#fff] hover:bg-sky-700">
                            <Split size={13} aria-hidden /> Record {inr(split.received ?? 0)} as a part payment
                          </button>
                          <label className="inline-flex items-center gap-1.5">
                            <input type="checkbox" checked={bigTdsOk} onChange={(e) => setBigTdsOk(e.target.checked)} />
                            It really is TDS — save it anyway
                          </label>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                <>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common TDS rates">
                  {sections.map((s) => (
                    <button key={`${s.section}-${s.rate}`} type="button" title={s.label}
                      className={pill(Number(rate) === s.rate && section === s.section)}
                      onClick={() => { setRate(String(s.rate)); setSection(s.section); }}>
                      {s.rate}% · {s.section}
                    </button>
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-secondary">TDS rate (%) *</span>
                    <input type="number" min={0} max={30} step="0.01" className={`${inputCls} text-lg font-bold tabular-nums`}
                      value={rate} onChange={(e) => setRate(e.target.value)} aria-label="TDS rate percent" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-secondary">Section (optional)</span>
                    <input className={`${inputCls} font-mono uppercase`} value={section} maxLength={16}
                      placeholder="194J / 194C" onChange={(e) => setSection(e.target.value.toUpperCase())} />
                  </label>
                </div>
                </>
                )}
              </div>
            </DialogSection>
          )}

          {mode === "choose" && (
            <WhatHappens tone={answer === "part" ? "sky" : "amber"} items={answer === "part" ? [
              { icon: Landmark, text: <>Exactly <b>{inr(part.received ?? 0)}</b> of this received amount is mapped to {num} as cash — no TDS is booked now.</> },
              { icon: Receipt, text: <>{num} reads <b>Partially paid</b>; <b>{inr(part.after)}</b> stays due.</> },
              { icon: Split, text: <>The payment counts as GST {inr(part.gstNow)} + value before GST {inr(part.baseNow)} — the dashboards' Received / Due (Ex. Tax) follow it.</> },
              { icon: Hourglass, text: <>When the rest arrives, map it to {num} and say whether TDS was taken off{part.next[0] ? <> — at 10% expect about <b>{inr(part.next[0].cash)}</b></> : null}.</> },
            ] : deducted ? [
              ...(byReceived && split.received != null && !split.problem
                ? [{ icon: Landmark, text: <>Exactly <b>{inr(split.received)}</b> of this received amount is mapped to {num} — no more, no less.</> }]
                : []),
              { icon: Receipt, text: <>The invoice counts as settled by the cash <b>plus</b> the TDS.</> },
              { icon: Hourglass, text: <>TDS {inr(amount)} shows as <b>Pending from client</b> on this invoice and in the TDS register.</> },
              { icon: FileCheck2, text: "Mark it received when the Form 16A / 26AS shows it." },
            ] : [
              { icon: Receipt, text: "The full balance is expected in the bank." },
            ]} />
          )}
          {error && <DialogFailure message={error} />}
        </div>

        <aside className="h-max space-y-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised lg:sticky lg:top-0">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{num}</div>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Value before GST</dt><dd className="tabular-nums text-primary">{inr(invoice.sub_total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">GST</dt><dd className="tabular-nums text-primary">{inr(gst)}</dd></div>
            <div className="flex justify-between border-t border-subtle pt-1"><dt className="font-semibold text-secondary">Invoice total</dt><dd className="font-semibold tabular-nums text-primary">{inr(invoice.grand_total)}</dd></div>
            {Number(invoice.paid_amount || 0) > 0 && (
              <div className="flex justify-between"><dt className="text-muted">Already received</dt><dd className="tabular-nums text-primary">− {inr(invoice.paid_amount)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-muted">Open balance</dt><dd className="tabular-nums text-primary">{inr(balance)}</dd></div>
            {deducted && (
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <dt>{byReceived
                  ? <>TDS{split.pct != null && !split.problem ? ` (${split.pct}%)` : ""}<span className="block text-[11px]">rest after {inr(split.received ?? 0)} received</span></>
                  : <>TDS {rateOk ? `${r}%` : ""}<span className="block text-[11px]">on {inr(baseAmount)}</span></>}
                </dt><dd className="font-semibold tabular-nums">− {inr(amount)}</dd>
              </div>
            )}
          </dl>
          <div className="rounded-control bg-emerald-50 p-3 dark:bg-emerald-950/30">
            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              {answer === "part" ? "Mapped now" : "To receive from the customer"}
            </div>
            <div className="text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{inr(net)}</div>
          </div>
          {answer === "part" && (
            <div className="rounded-control bg-sky-50 p-3 dark:bg-sky-950/30">
              <div className="text-[11px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">Still due — invoice reads Partially paid</div>
              <div className="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-300">{inr(part.after)}</div>
              {!part.problem && (
                <p className="mt-0.5 text-[11px] text-sky-800/80 dark:text-sky-200/80">
                  Value before GST {inr(part.due.base)} · GST {inr(part.due.gst)}
                </p>
              )}
            </div>
          )}
          {deducted && (
            <div className="rounded-control bg-amber-50 p-3 dark:bg-amber-950/30">
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">TDS pending from client</div>
              <div className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">{inr(amount)}</div>
              <p className="mt-0.5 text-[11px] text-amber-800/80 dark:text-amber-200/80">Kept separately until Form 16A.</p>
            </div>
          )}
        </aside>
      </div>
    </Modal>
  );
}

/* ------------------------------------------- the simple pop-up (1 Dec 2026) */

type RestIs = "auto" | "tds" | "later";

/** PURE — the amount the box starts with. */
export function startAmount(inv: TdsInvoice, initial: TdsChoice | null | undefined, available?: number | null) {
  const balance = round2(Number(inv.balance_amount) || 0);
  if (initial?.received != null) return round2(initial.received);
  if (initial === null) return balance;
  if (initial && sendsTds(initial)) return Math.max(0, round2(balance - initial.amount));
  if (available != null && available > 0) return Math.min(round2(available), balance);
  return balance;
}

/**
 * "How much did HARMAN pay for INV-2026-006?" — one box. The amount that clears
 * the invoice is a full payment; anything less asks one question: is the rest
 * TDS, or will it come later? A rest equal to a usual TDS rate is picked as TDS
 * by itself, anything else as "comes later".
 */
function QuickPaymentModal({
  invoice, initial, sections = DEFAULT_SECTIONS, customerName, onClose, onSave, available, onDetailed,
}: TdsModalProps & { onDetailed: () => void }) {
  const [text, setText] = useState(() => startAmount(invoice, initial, available).toFixed(2));
  const [restIs, setRestIs] = useState<RestIs>(
    initial?.base === "part" ? "later" : initial && sendsTds(initial) ? "tds" : "auto");
  const [bigOk, setBigOk] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { box.current?.focus(); box.current?.select(); }, []);

  const typed = text.trim() === "" ? null : Number(text.replace(/[₹,\s]/g, ""));
  const rates = useMemo(() => [...new Set([...sections.map((s) => s.rate), ...USUAL_TDS_RATES])], [sections]);
  const read = useMemo(() => readPayment(invoice, typed, { available, rates }), [invoice, typed, available, rates]);
  const fills = useMemo(() => quickFills(invoice, available), [invoice, available]);
  const split = useMemo(() => partPayment(invoice, read.amount), [invoice, read.amount]);

  const autoPick: "tds" | "later" = read.tdsMatch != null ? "tds" : "later";
  const rest: "tds" | "later" = !read.tdsAllowed ? "later" : restIs === "auto" ? autoPick : restIs;
  const outcome: "full" | "tds" | "later" | null = read.problem ? null : read.kind === "full" ? "full" : rest;
  const highTds = outcome === "tds" && read.tdsMatch == null && (read.pct ?? 0) > HIGH_TDS_PCT;
  const problem = read.problem || (highTds && !bigOk
    ? `${read.pct}% as TDS is unusual — choose "Comes later", or tick that it really is TDS` : "");

  const num = invoice.invoice_number || `#${invoice.id}`;
  const who = customerName || "the customer";
  const balance = read.balance;
  const paidSoFar = round2((Number(invoice.paid_amount) || 0) + (Number(invoice.tds_deducted) || 0));
  const a = read.amount ?? 0;

  const save = () => {
    if (problem || !outcome) return;
    if (outcome === "full") { onSave?.({ rate: 0, base: "full", section: null, amount: 0, baseAmount: 0, received: a }); return; }
    if (outcome === "later") { onSave?.({ rate: 0, base: "part", section: null, amount: 0, baseAmount: 0, received: a }); return; }
    const section = read.tdsMatch != null ? sections.find((s) => s.rate === read.tdsMatch)?.section ?? null : null;
    onSave?.({ rate: read.tdsMatch ?? read.pct ?? 0, base: "received", section, amount: read.rest, baseAmount: a, received: a });
  };
  useCtrlEnter(save);

  const label = outcome === "full" ? `Map ${inr(a)} · invoice Paid`
    : outcome === "tds" ? `Map ${inr(a)} · ${inr(read.rest)} TDS`
    : outcome === "later" ? `Map ${inr(a)} · ${inr(read.rest)} still due`
    : "Map the payment";
  const tone = outcome === "later" ? "sky" : outcome === "tds" ? "amber" : "emerald";

  return (
    <Modal title={`Payment for ${num}`} onClose={onClose} xl
      hero={<DialogHero tone="emerald" icon={Wallet} eyebrow={`Map a payment · ${num}`}
        title={<>How much did {who} pay for {num}?</>}
        subtitle="Type what reached the bank for this invoice. We work out the rest — paid in full, TDS taken off, or more to come."
        chips={invoice.employee_name || invoice.month_label ? (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
            {[invoice.employee_name, invoice.month_label].filter(Boolean).join(" · ")}
          </span>
        ) : undefined} />}
      footer={<DialogActions tone={tone} icon={Landmark} label={label} disabled={!!problem} onCancel={onClose} onConfirm={save}
        hint={problem ? <span className="text-warning">{problem}</span> : (
          <button type="button" onClick={onDetailed} className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline dark:text-sky-300">
            <SlidersHorizontal size={12} aria-hidden /> Other ways (TDS rate, TDS on the invoice total)
          </button>
        )} />}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <Figure label="Invoice total" value={inr(invoice.grand_total)} />
            <Figure label="Received so far" value={inr(paidSoFar)} />
            <Figure label="Still due" value={inr(balance)} strong />
          </div>

          <DialogSection n={1} title={`Amount ${who} paid for ${num}`} tone="emerald" done={!read.problem}
            hint={available != null ? `This received amount has ${inr(available)} left to map.` : undefined}>
            <div className="space-y-2.5">
              <label className="flex items-center gap-2 rounded-card border-2 border-emerald-400 bg-surface-1 px-3 focus-within:ring-2 focus-within:ring-emerald-300 dark:border-emerald-700">
                <span className="text-2xl font-bold text-muted">₹</span>
                <input ref={box} type="text" inputMode="decimal" autoComplete="off" aria-label={`Amount paid for ${num}`}
                  className="h-14 w-full bg-transparent text-3xl font-extrabold tabular-nums text-primary outline-none"
                  value={text} onChange={(e) => { setText(e.target.value); setBigOk(false); }} />
              </label>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fill the amount">
                {fills.map((f) => {
                  const on = typed != null && Math.abs(typed - f.value) < 0.005;
                  return (
                    <button key={f.key} type="button" onClick={() => { setText(f.value.toFixed(2)); setBigOk(false); }}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${on
                        ? "border-emerald-600 bg-emerald-600 text-[#fff]"
                        : "border-subtle bg-surface-1 text-secondary hover:border-emerald-400 hover:text-primary"}`}>
                      {f.label} <span className="font-normal opacity-80">{inr(f.value)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </DialogSection>

          {read.kind === "short" && !read.problem && (
            <DialogSection n={2} title={`The other ${inr(read.rest)} is…`} tone={rest === "tds" ? "amber" : "sky"} done
              hint={restIs === "auto" ? "We picked the likely answer — change it if needed." : undefined}>
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="What the rest of the balance is">
                <RestCard on={rest === "later"} tone="sky" icon={Hourglass} onClick={() => setRestIs("later")}
                  title="Coming later" badge={rest === "later" && restIs === "auto" ? "Likely" : undefined}
                  body={<>{who} pays it later. The invoice reads <b>Partially paid</b> with {inr(read.rest)} due.</>} />
                <RestCard on={rest === "tds"} tone="amber" icon={Percent} disabled={!read.tdsAllowed}
                  onClick={() => setRestIs("tds")}
                  title="TDS taken off"
                  badge={read.tdsMatch != null ? `Matches ${read.tdsMatch}% TDS` : undefined}
                  body={!read.tdsAllowed
                    ? <>TDS is already booked on this invoice — the rest can only come later.</>
                    : <>{who} kept it as TDS ({read.pct}% of the value before GST). The invoice reads <b>Paid</b>; TDS waits for Form 16A.</>} />
              </div>
              {highTds && (
                <div className="mt-2.5 rounded-control border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-100">
                  TDS is normally 2% or 10%. {read.pct}% is almost always money still to come.
                  <label className="mt-1.5 flex items-center gap-1.5 font-semibold">
                    <input type="checkbox" checked={bigOk} onChange={(e) => setBigOk(e.target.checked)} />
                    {who} confirmed it really is TDS
                  </label>
                </div>
              )}
            </DialogSection>
          )}
        </div>

        <aside className="h-max space-y-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised lg:sticky lg:top-0" aria-live="polite">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">After you map it</div>
          {!outcome ? (
            <p className="text-sm text-muted">Type the amount to see the result.</p>
          ) : (
            <>
              <div className={`flex items-center gap-2 rounded-control px-3 py-2.5 font-bold ${outcome === "later"
                ? "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
                : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"}`}>
                {outcome === "later" ? <Hourglass size={18} aria-hidden /> : <CheckCircle2 size={18} aria-hidden />}
                {num} reads {outcome === "later" ? "Partially paid" : "Paid"}
              </div>
              <dl className="space-y-1.5 text-sm">
                <Row label="Mapped as cash now" value={inr(a)} tone="text-emerald-700 dark:text-emerald-300" bold />
                {outcome === "tds" && <Row label="TDS pending from client" value={inr(read.rest)} tone="text-amber-700 dark:text-amber-300" bold />}
                {outcome === "later" && <Row label="Still due" value={inr(read.rest)} tone="text-sky-700 dark:text-sky-300" bold />}
              </dl>
              {outcome !== "tds" && (
                <p className="rounded-control bg-surface-2 px-2.5 py-2 text-[11px] text-secondary">
                  This payment counts as GST {inr(split.gstNow)} + value before GST {inr(split.baseNow)}.
                  {outcome === "later" && <> Still due: value before GST {inr(split.due.base)} · GST {inr(split.due.gst)}.</>}
                </p>
              )}
              {outcome === "later" && split.next.length > 0 && (
                <p className="text-[11px] text-muted">
                  Next time, expect {split.next.map((n, i) => (
                    <span key={n.rate}>{i > 0 && " or "}<b className="text-primary">{inr(n.cash)}</b> (if {n.rate}% TDS)</span>
                  ))} or {inr(read.rest)} with no TDS.
                </p>
              )}
              {outcome === "tds" && <p className="text-[11px] text-muted">Mark the TDS received when the Form 16A / 26AS shows it.</p>}
            </>
          )}
        </aside>
      </div>
    </Modal>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`rounded-control border px-3 py-2 ${strong ? "border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/30" : "border-subtle bg-surface-1"}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className={`tabular-nums ${strong ? "text-lg font-extrabold text-emerald-800 dark:text-emerald-200" : "font-semibold text-primary"}`}>{value}</div>
    </div>
  );
}

function Row({ label, value, tone, bold }: { label: string; value: string; tone?: string; bold?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={`tabular-nums ${bold ? "text-base font-bold" : ""} ${tone || "text-primary"}`}>{value}</dd>
    </div>
  );
}

function RestCard({ on, tone, icon: Icon, title, body, badge, onClick, disabled }: {
  on: boolean; tone: "sky" | "amber"; icon: LucideIcon; title: string; body: ReactNode; badge?: string;
  onClick: () => void; disabled?: boolean;
}) {
  const ring = tone === "sky"
    ? "border-sky-500 bg-sky-50 ring-2 ring-sky-400 dark:bg-sky-950/30"
    : "border-amber-500 bg-amber-50 ring-2 ring-amber-400 dark:bg-amber-950/30";
  return (
    <button type="button" role="radio" aria-checked={on} disabled={disabled} onClick={onClick}
      className={`rounded-card border px-3 py-2.5 text-left text-sm transition-colors ${disabled ? "cursor-not-allowed opacity-60" : ""} ${on ? ring : "border-subtle bg-surface-1 hover:border-sky-300"}`}>
      <span className="flex items-center gap-1.5 font-semibold text-primary">
        <Icon size={15} aria-hidden /> {title}
        {badge && <span className="ml-auto rounded-full bg-emerald-100 px-1.5 py-px text-[10px] font-bold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">{badge}</span>}
      </span>
      <span className="mt-0.5 block text-xs text-secondary">{body}</span>
    </button>
  );
}

/** Where a part payment leaves the invoice: value before GST · GST · total. */
function PartSplitTable({ part, invoice }: { part: ReturnType<typeof partPayment>; invoice: TdsInvoice }) {
  const sub = round2(Number(invoice.sub_total) || 0);
  const gst = round2(Number(invoice.tax_amount) || 0);
  const earlier = part.earlier.total > 0 || part.tdsBooked > 0;
  const HOW: Record<string, string> = {
    gst_first: "It equals the GST still open, so it is counted as the GST — the value before GST stays due.",
    pro_rata: "Counted in the invoice's own ratio of GST to value before GST.",
    final: "It clears what is left, so it takes all the GST still open.",
    no_gst: "The GST is already paid, so all of it is value before GST.",
  };
  const cell = "px-3 py-1.5 text-right tabular-nums";
  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-control border border-subtle">
        <table className="w-full text-xs">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-muted">
            <tr><th className="px-3 py-1.5 text-left font-bold"> </th><th className={`${cell} font-bold`}>Value before GST</th>
              <th className={`${cell} font-bold`}>GST</th><th className={`${cell} font-bold`}>Total</th></tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            <tr><td className="px-3 py-1.5 text-secondary">Invoice</td><td className={cell}>{inr(sub)}</td><td className={cell}>{inr(gst)}</td>
              <td className={cell}>{inr(invoice.grand_total)}</td></tr>
            {earlier && (
              <tr><td className="px-3 py-1.5 text-secondary">Paid earlier{part.tdsBooked > 0 ? " + TDS" : ""}</td>
                <td className={cell}>{inr(round2(part.earlier.base + part.tdsBooked))}</td><td className={cell}>{inr(part.earlier.gst)}</td>
                <td className={cell}>{inr(round2(part.earlier.total + part.tdsBooked))}</td></tr>
            )}
            <tr className="bg-emerald-50/70 font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
              <td className="px-3 py-1.5">Paid now</td><td className={cell}>{inr(part.baseNow)}</td><td className={cell}>{inr(part.gstNow)}</td>
              <td className={cell}>{inr(part.received ?? 0)}</td></tr>
            <tr className="bg-sky-50/70 font-bold text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
              <td className="px-3 py-1.5">Still due</td><td className={cell}>{inr(part.due.base)}</td><td className={cell}>{inr(part.due.gst)}</td>
              <td className={cell}>{inr(part.after)}</td></tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted">
        {HOW[part.how] || ""}
        {Math.abs(part.roundOff) >= 0.01 && <> The invoice's round off ({inr(part.roundOff)}) sits in the total.</>}
      </p>
      {part.next.length > 0 && part.after > 0 && (
        <div className="rounded-control bg-surface-2 px-3 py-2 text-xs text-secondary">
          <span className="font-semibold text-primary">When the rest comes:</span>{" "}
          {part.next.map((n, i) => (
            <span key={n.rate}>{i > 0 && " · "}at {n.rate}% TDS ({inr(n.tds)} on the value before GST) expect <b className="text-primary">{inr(n.cash)}</b></span>
          ))}
          {" "}· with no TDS, {inr(part.after)}.
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------ the detail pop-up */

/** Same minimum as the server's `services/tds.MIN_UNDO_REASON`. */
const UNDO_MIN = 10;

type TdsReceipt = { id: number; payment_date: string | null; amount: number; transaction_id?: string | null; notes?: string | null };

/**
 * "TDS pending from client for this invoice" — the facts, the history, and
 * (for Finance) Mark received (Form 16A).
 */
export function TdsDetailModal({ tds, invoiceNumber, canMark, onClose, onChanged }: {
  tds: TdsInfo;
  invoiceNumber?: string | null;
  canMark: boolean;
  onClose: () => void;
  onChanged?: (message: string) => void;
}) {
  const [history, setHistory] = useState<TdsReceipt[] | null>(null);
  const [amount, setAmount] = useState(String(Number(tds.tds_balance || 0)));
  const [date, setDate] = useState(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });
  const [cert, setCert] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = Number(tds.tds_balance || 0);
  const num = invoiceNumber || tds.invoice_number || `#${tds.invoice_id}`;

  useEffect(() => {
    let alive = true;
    crmGet<TdsReceipt[]>(`/api/invoices/${tds.invoice_id}/tds-payments`)
      .then((r) => { if (alive) setHistory(r.data || []); })
      .catch(() => { if (alive) setHistory([]); });
    return () => { alive = false; };
  }, [tds.invoice_id]);

  const [undoReason, setUndoReason] = useState("");
  const received = Number(tds.tds_paid || 0) > 0 || (history?.length ?? 0) > 0;
  const undoReceived = async () => {
    if (undoReason.trim().length < UNDO_MIN) return;
    setBusy(true);
    setError("");
    try {
      const r = await crmPost(`/api/invoices/${tds.invoice_id}/tds-payments/undo`, { reason: undoReason.trim() });
      onChanged?.(r.message || `TDS received on ${num} undone`);
    } catch (e: any) {
      setError(e?.message || "Could not undo");
      setBusy(false);
    }
  };

  const amt = Number(amount);
  const problem = !(amt > 0) ? "Enter the TDS amount received" : amt > pending + 0.001 ? `More than the pending ${inr(pending)}` : "";
  const mark = async () => {
    if (problem) return;
    setBusy(true);
    setError("");
    try {
      await crmPost(`/api/invoices/${tds.invoice_id}/tds-payment`, {
        amount: amt, payment_date: date || null, transaction_id: cert.trim() || null, notes: notes.trim() || null,
      });
      onChanged?.(amt >= pending ? `TDS on ${num} marked received` : `Part of the TDS on ${num} marked received`);
    } catch (e: any) {
      setError(e?.message || "Could not save");
      setBusy(false);
    }
  };

  const rateLine = tdsBasisText(tds);
  return (
    <Modal title={`TDS on ${num}`} onClose={onClose} medium
      hero={<DialogHero tone={pending > 0 ? "amber" : "emerald"} icon={pending > 0 ? Hourglass : BadgeCheck}
        eyebrow={pending > 0 ? "TDS pending from client" : "TDS received"}
        title={<>{inr(tds.tds_amount)} TDS on {num}</>}
        subtitle={pending > 0
          ? "The customer withheld this from the payment. It stays pending until the Form 16A / 26AS shows it."
          : "The certificate is in — nothing pending on this invoice."} />}
      footer={canMark && pending > 0 ? (
        <DialogActions tone="emerald" icon={FileCheck2} label={`Mark ${inr(amt || 0)} received`} busy={busy}
          disabled={!!problem} onCancel={onClose} onConfirm={() => void mark()}
          hint={problem ? <span className="text-warning">{problem}</span> : "When the Form 16A / 26AS shows this TDS"} />
      ) : undefined}
    >
      <div className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          <Fact icon={Percent} label="Deducted">{rateLine}</Fact>
          <Fact icon={Landmark} label="Section">{tds.section || "—"}</Fact>
          <Fact icon={CalendarClock} label="Deducted on">
            {tds.deducted_on || tds.created_at ? new Date(tds.deducted_on || tds.created_at || "").toLocaleDateString() : "—"}
            {tds.pending_days != null && pending > 0 && <span className="ml-1 text-amber-700 dark:text-amber-300">· pending {tds.pending_days} d</span>}
          </Fact>
          <Fact icon={Hourglass} label="Status">
            <span className={pending > 0 ? "font-semibold text-amber-700 dark:text-amber-300" : "font-semibold text-emerald-700 dark:text-emerald-300"}>{tdsStatusLabel(tds)}</span>
            {Number(tds.tds_paid || 0) > 0 && pending > 0 && <span className="text-muted"> · {inr(tds.tds_paid)} received, {inr(pending)} pending</span>}
          </Fact>
        </div>

        <section>
          <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted">Received so far</h3>
          {history == null ? <p className="text-xs text-muted">Loading…</p>
            : history.length === 0 ? <p className="text-xs text-muted">Nothing marked received yet.</p> : (
              <ul className="space-y-1 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-2 rounded-control bg-surface-2 px-3 py-1.5">
                    <span>{h.payment_date ? new Date(h.payment_date).toLocaleDateString() : "—"}
                      {h.transaction_id && <span className="ml-1.5 font-mono text-xs text-muted">{h.transaction_id}</span>}
                      {h.notes && <span className="ml-1.5 text-xs text-muted">{h.notes}</span>}</span>
                    <span className="font-semibold tabular-nums">{inr(h.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
        </section>

        {canMark && pending > 0 && (
          <section className="rounded-card border border-subtle bg-surface-1 p-3">
            <h3 className="mb-2 text-sm font-bold text-primary">Mark received (Form 16A)</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Amount (₹)</span>
                <input type="number" min={0} step="0.01" className={`${inputCls} tabular-nums`} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Received on</span>
                <input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Form 16A / certificate no.</span>
                <input className={`${inputCls} font-mono`} value={cert} maxLength={64} onChange={(e) => setCert(e.target.value)} />
              </label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Note</span>
                <input className={inputCls} value={notes} maxLength={255} placeholder="e.g. Q2 FY26-27, seen in 26AS" onChange={(e) => setNotes(e.target.value)} />
              </label>
            </div>
          </section>
        )}
        {canMark && received && (
          <section className="rounded-card border border-rose-200 bg-rose-50 p-3 dark:border-rose-900 dark:bg-rose-950/40">
            <h3 className="mb-1 flex items-center gap-1.5 text-sm font-bold text-rose-800 dark:text-rose-200">
              <RotateCcw size={14} aria-hidden /> Undo “received”
            </h3>
            <p className="mb-2 text-xs text-secondary">
              Marked received by mistake, or you need to unmap / delete this invoice? This takes back every
              “received” entry above — the TDS reads <b>Pending from client</b> again. The TDS deduction itself stays.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input className={`${inputCls} !w-auto min-w-0 flex-1`} value={undoReason} maxLength={500}
                placeholder="Why? e.g. marked on the wrong invoice" aria-label="Reason for undoing"
                onChange={(e) => setUndoReason(e.target.value)} />
              <button type="button" disabled={busy || undoReason.trim().length < UNDO_MIN}
                onClick={() => void undoReceived()}
                className="inline-flex h-9 items-center gap-1.5 rounded-control bg-rose-600 px-3 text-sm font-semibold text-[#fff] hover:bg-rose-700 disabled:opacity-50">
                <RotateCcw size={14} aria-hidden /> Undo received
              </button>
            </div>
            {undoReason.trim().length > 0 && undoReason.trim().length < UNDO_MIN && (
              <p className="mt-1 text-[11px] text-warning">At least {UNDO_MIN} characters</p>
            )}
          </section>
        )}
        {error && <DialogFailure message={error} />}
        <p className="text-xs">
          <CrmLink to={`invoices/${tds.invoice_id}`} className="font-semibold text-sky-600 hover:underline">Open invoice {num}</CrmLink>
        </p>
      </div>
    </Modal>
  );
}

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-2 rounded-control bg-surface-2 px-3 py-2">
      <Icon size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />
      <div className="min-w-0">
        <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{label}</div>
        <div className="text-sm text-primary">{children}</div>
      </div>
    </div>
  );
}
