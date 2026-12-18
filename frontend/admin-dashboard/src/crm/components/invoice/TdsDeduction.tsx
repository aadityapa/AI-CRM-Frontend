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
  SlidersHorizontal, Split, Wallet, Banknote, Check, Undo2,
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
  /** 16 Dec 2026 — "Partially Paid": the TDS (rate on the Basic Amount) is
   * recorded now AND only `received` comes as cash; the rest of
   * Basic + GST − TDS stays due. */
  partial?: boolean;
  /** 16 Dec 2026 — "TDS received": the Form 16A is in, so the TDS is marked
   * received at once — from a Received TDS entry already recorded (`id`) or a
   * new one recorded now (date · certificate · quarter · reference). */
  tdsIn?: { id?: number | null; date?: string; certificate?: string; quarter?: string; reference?: string; label?: string } | null;
  /** The TDS amount was typed (the customer deducted a different / extra
   * amount) — sent as the amount, not the rate. */
  exact?: boolean;
};

/** A Received TDS entry offered in the "TDS received" choice. */
export type TdsReceiptOption = {
  id: number; received_date?: string | null; amount: number; unallocated_amount: number;
  certificate_number?: string | null; quarter?: string | null; section?: string | null;
};

/** PURE — Indian-FY quarter of a date, as Received TDS writes it ("Q3 FY26-27"). */
export function fyQuarter(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  const m = d.getMonth() + 1;
  const fy = m >= 4 ? d.getFullYear() : d.getFullYear() - 1;
  const q = m >= 4 && m <= 6 ? 1 : m >= 7 && m <= 9 ? 2 : m >= 10 ? 3 : 4;
  return `Q${q} FY${String(fy).slice(2)}-${String(fy + 1).slice(2)}`;
}

/** Same ceiling as the server's `services/tds.MAX_RATE`. */
export const MAX_TDS_RATE = 30;
/** TDS above this % of the value before GST is almost always a part payment
 * (30 Nov 2026) — the pop-up asks before saving it as TDS. */
export const HIGH_TDS_PCT = 20;

/** "part" (30 Nov 2026): a part payment — the typed amount is cash, no TDS now.
 * "full" (1 Dec 2026): the typed amount clears the invoice, no TDS. */
export const sendsTds = (c: TdsChoice | null | undefined): c is TdsChoice => !!c && c.base !== "part" && c.base !== "full";
/** The invoice's cash is set by the pop-up (amount received / part payment / paid in full). */
export const locksCash = (c: TdsChoice | null | undefined) => !!c && (c.base === "received" || c.base === "part" || c.base === "full" || !!c.partial);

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
  const core = c.base === "received"
    ? { tds_rate: null, tds_base: "received", received_amount: c.received ?? null, section: c.section || null }
    : c.exact
      ? { tds_rate: null, tds_base: "taxable", tds_amount: c.amount, section: c.section || null }
      : { tds_rate: c.rate, tds_base: c.base, section: c.section || null };
  if (!c.tdsIn) return core;
  return c.tdsIn.id
    ? { ...core, tds_receipt_id: c.tdsIn.id }
    : { ...core, new_tds_receipt: {
        received_date: c.tdsIn.date, certificate_number: c.tdsIn.certificate || null,
        quarter: c.tdsIn.quarter || null, reference_number: c.tdsIn.reference || null } };
}

/** PURE — the chip on a ticked invoice before saving. */
export function tdsChipText(c: TdsChoice) {
  if (c.base === "full") return `Paid in full ${inr(c.received ?? 0)} · cash, no new TDS`;
  if (c.tdsIn) return `TDS ${inr(c.amount)} received${c.tdsIn.id ? ` · Received TDS #${c.tdsIn.id}` : ` · Form 16A${c.tdsIn.certificate ? ` ${c.tdsIn.certificate}` : ""}`} · bank pays the rest`;
  if (c.partial) return `Partially paid ${inr(c.received ?? 0)} · TDS ${c.rate}% ${inr(c.amount)} pending from client`;
  if (c.base === "part") return `Partially paid ${inr(c.received ?? 0)} · no TDS · the rest stays due`;
  return c.base === "received"
    ? `Received ${inr(c.received ?? 0)} · TDS ${inr(c.amount)} (${c.rate}%) pending from client`
    : `TDS ${c.rate}% · ${inr(c.amount)} pending from client`;
}

/** PURE — words for how a booked TDS was worked out. */
export function tdsBasisText(t: Pick<TdsInfo, "tds_rate" | "tds_base" | "base_amount">) {
  if (t.tds_base === "received") return `Rest of the balance after ${t.base_amount != null ? inr(t.base_amount) : "the amount"} received`;
  if (t.tds_rate != null) return `${t.tds_rate}% on ${t.tds_base === "total" ? "the invoice total" : "the Basic Amount"}${t.base_amount != null ? ` (${inr(t.base_amount)})` : ""}`;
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

/** The invoice as the TDS dialog works on it (17 Dec 2026, Finance report): the
 * cash to receive is the INVOICE TOTAL less the money really in (cash, TDS
 * already booked) less the TDS now — never less a "Settle in full" adjustment
 * left behind after its money was unmapped (KRSW26-27-5-VTK: ₹3,040 stale
 * settlement made 10% TDS read ₹1,61,120 instead of ₹1,64,160). The server
 * clears such a settlement the moment the invoice is refreshed. PURE. */
export function fromInvoiceTotal<T extends Pick<TdsInvoice, "grand_total" | "balance_amount" | "paid_amount" | "tds_deducted" | "settled_adjustment">>(inv: T): T {
  const paid = Number(inv.paid_amount) || 0;
  const tds = Number(inv.tds_deducted) || 0;
  const open = Math.max(0, round2((Number(inv.grand_total) || 0) - paid - tds));
  return { ...inv, balance_amount: open, settled_adjustment: 0 };
}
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

const pill = (on: boolean) => `rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${on
  ? "border-amber-500 bg-amber-500 text-[#fff] shadow-raised"
  : "border-subtle bg-surface-1 text-secondary hover:border-amber-300 hover:text-primary"}`;

/** 16 Dec 2026 — the TDS dialog's option card: icon tile, title, a short line,
 * a check ring; `tone` colours the chosen card (amber for TDS, sky for part). */
const CARD_TONE = {
  amber: { on: "border-amber-400 bg-gradient-to-br from-amber-50 to-orange-50 ring-2 ring-amber-300/70 shadow-raised dark:from-amber-950/40 dark:to-orange-950/30 dark:ring-amber-700", tile: "bg-gradient-to-br from-amber-400 to-orange-500 text-[#fff]", tag: "text-amber-700 dark:text-amber-300", dot: "bg-amber-500 border-amber-500" },
  sky: { on: "border-sky-400 bg-gradient-to-br from-sky-50 to-indigo-50 ring-2 ring-sky-300/70 shadow-raised dark:from-sky-950/40 dark:to-indigo-950/30 dark:ring-sky-700", tile: "bg-gradient-to-br from-sky-500 to-indigo-500 text-[#fff]", tag: "text-sky-700 dark:text-sky-300", dot: "bg-sky-500 border-sky-500" },
  emerald: { on: "border-emerald-400 bg-gradient-to-br from-emerald-50 to-teal-50 ring-2 ring-emerald-300/70 shadow-raised dark:from-emerald-950/40 dark:to-teal-950/30 dark:ring-emerald-700", tile: "bg-gradient-to-br from-emerald-500 to-teal-500 text-[#fff]", tag: "text-emerald-700 dark:text-emerald-300", dot: "bg-emerald-500 border-emerald-500" },
} as const;

function ChoiceCard({ on, onClick, icon: Icon, title, tag, sub, tone = "amber", compact = false }: {
  on: boolean; onClick: () => void; icon: LucideIcon; title: ReactNode; tag?: ReactNode; sub: ReactNode;
  tone?: keyof typeof CARD_TONE; compact?: boolean;
}) {
  const t = CARD_TONE[tone];
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick}
      className={`group relative flex w-full items-start gap-3 rounded-card border text-left transition-all ${compact ? "p-3" : "p-3.5"} ${on
        ? t.on : "border-subtle bg-surface-1 hover:-translate-y-px hover:border-strong hover:shadow-raised"}`}>
      <span className={`grid shrink-0 place-items-center rounded-control transition-colors ${compact ? "h-9 w-9" : "h-10 w-10"} ${on
        ? t.tile : "bg-surface-2 text-secondary group-hover:text-primary"}`}>
        <Icon size={compact ? 17 : 19} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold leading-snug text-primary">
          {title}{tag && <span className={`ml-1 text-[11px] font-medium ${t.tag}`}>· {tag}</span>}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-muted">{sub}</span>
      </span>
      <span aria-hidden className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${on
        ? `${t.dot} text-[#fff]` : "border-subtle bg-surface-1"}`}>
        {on && <Check size={12} strokeWidth={3} />}
      </span>
    </button>
  );
}

/**
 * "Did the customer deduct TDS on this invoice?" — or did they pay only part of
 * it now (30 Nov 2026)?
 * `onSave(choice)` — a choice, or null for "no TDS". A part payment comes back as
 * `{base: "part", received}`: the typed amount is cash, no TDS is booked, the rest
 * stays due. `mode="record"` posts to the invoice's record-tds itself (invoice
 * page) and calls `onSaved`; it offers no part payment (there is no cash there).
 */
type Answer = "tds" | "none" | "part" | "received" | "full";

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
  /** The customer — "TDS received" lists its Received TDS entries. */
  customerId?: number | null;
};

/**
 * Opens the SIMPLE pop-up (1 Dec 2026, Finance: "too confusing") — one amount,
 * the app works out the rest. "Record TDS" on the invoice page, and a TDS on the
 * invoice total, still use the detailed view.
 */
// 16 Dec 2026 (user ask): ticking an invoice opens the TDS dialog (Yes TDS ·
// No TDS · Part payment) straight away — the green "How much did … pay"
// pop-up (QuickPaymentModal) is no longer shown; it is kept exported, unused.
export function TdsDeductionModal(props: TdsModalProps) {
  return <TdsDetailedModal {...props} />;
}

function TdsDetailedModal({
  invoice: invoiceIn, initial, defaultRate = 10, sections = DEFAULT_SECTIONS, customerName, onClose, onSave, mode = "choose", onSaved, onSimple,
  customerId,
}: TdsModalProps & { onSimple?: () => void }) {
  const invoice = useMemo(() => fromInvoiceTotal(invoiceIn), [invoiceIn]);
  const staleSettled = round2(Number(invoiceIn.settled_adjustment || 0));
  const paidIn = round2(Number(invoice.paid_amount || 0));
  // 17 Dec 2026 (Finance, Aptiv): an invoice whose TDS is already on record (put in
  // from Received TDS) used to be ticked with no dialog, so Finance could not say
  // whether this payment clears it or pays only part. Now the dialog opens with
  // two choices: Paid in full (cash = the open balance) or Partially Paid (cash only).
  const tdsOnRecord = mode === "choose" && Number(invoice.tds_deducted || 0) > 0;
  const [answer, setAnswer] = useState<Answer>(tdsOnRecord
    ? (initial?.base === "part" || initial?.partial ? "part" : "full")
    : initial === null || initial?.base === "full" ? "none" : initial?.base === "part" || initial?.partial ? "part" : "tds");
  // Partially Paid (16 Dec 2026): the TDS is recorded with the first payment —
  // the customer deducts it on the whole invoice when it books it (194J / 194C:
  // at credit or payment, whichever is earlier). Off when TDS is already booked.
  const tdsAlready = Number(invoice.tds_deducted || 0) > 0;
  const [partTds, setPartTds] = useState<boolean>(!tdsAlready && initial?.base !== "part");
  const deducted = answer === "tds" || answer === "received";
  const gotTds = answer === "received";
  // "TDS received" (16 Dec 2026): where the Form 16A goes in Received TDS.
  const todayIso = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const [tdsSrc, setTdsSrc] = useState<"new" | "existing">(initial?.tdsIn?.id ? "existing" : "new");
  const [tdsExisting, setTdsExisting] = useState<number | null>(initial?.tdsIn?.id ?? null);
  const [tdsDate, setTdsDate] = useState<string>(initial?.tdsIn?.date || todayIso);
  const [tdsCert, setTdsCert] = useState<string>(initial?.tdsIn?.certificate || "");
  const [tdsQuarterText, setTdsQuarterText] = useState<string>(initial?.tdsIn?.quarter || "");
  const [tdsRef, setTdsRef] = useState<string>(initial?.tdsIn?.reference || "");
  const [tdsAmtText, setTdsAmtText] = useState<string>(initial?.exact ? String(initial.amount) : "");
  const [tdsList, setTdsList] = useState<TdsReceiptOption[] | null>(null);
  useEffect(() => {
    if (!gotTds || !customerId || tdsList !== null) return;
    let live = true;
    crmGet<TdsReceiptOption[]>(`/api/tds-receipts?customer_id=${customerId}&limit=100`)
      .then((r) => { if (live) setTdsList((r.data || []).filter((t) => Number(t.unallocated_amount) > 0.004)); })
      .catch(() => { if (live) setTdsList([]); });
    return () => { live = false; };
  }, [gotTds, customerId, tdsList]);
  const [rate, setRate] = useState<string>(initial?.base === "part" ? "0" : String(sendsTds(initial) && initial.rate > 0 ? initial.rate : defaultRate));
  // 16 Dec 2026 (user rule, CBDT circular 23/2017): TDS is always worked out on
  // the Basic Amount — never on the invoice total (GST is shown separately) and
  // never as "whatever is left after the cash" (that is a part payment, not TDS).
  // The Invoice total / Amount received choices are gone from this dialog.
  const base = "taxable" as TdsBase;
  const [section, setSection] = useState<string>(initial?.section ?? (sections.find((s) => s.rate === (initial?.rate ?? defaultRate))?.section || ""));
  const receivedText = "";
  const [partText, setPartText] = useState<string>((initial?.base === "part" || initial?.partial) && initial.received != null ? String(initial.received) : "");
  const bigTdsOk = false;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const byReceived = base === "received";
  const r = Number(rate);
  // 0 % = the customer deducts no TDS (16 Dec 2026, user ask).
  const zeroTds = rate.trim() !== "" && Number(rate) === 0;
  const partWithTds = answer === "part" && !tdsAlready && partTds && !zeroTds;
  const rateOk = (deducted && !byReceived) || partWithTds ? r > 0 && r <= MAX_TDS_RATE : true;
  const typedReceived = receivedText.trim() === "" ? null : Number(receivedText.replace(/[₹,\s]/g, ""));
  const typedPart = partText.trim() === "" ? null : Number(partText.replace(/[₹,\s]/g, ""));
  const split = useMemo(() => receivedSplit(invoice, typedReceived), [invoice, typedReceived]);
  // The TDS recorded with a Partially Paid payment, and the invoice as it reads
  // once that TDS is booked (the server books TDS first, then the cash).
  const partTdsAmt = partWithTds && rateOk ? computeTds(invoice, r, "taxable").amount : 0;
  const partInv = useMemo<TdsInvoice>(() => partTdsAmt > 0
    ? { ...invoice, tds_deducted: round2(Number(invoice.tds_deducted || 0) + partTdsAmt), balance_amount: round2(Number(invoice.balance_amount || 0) - partTdsAmt) }
    : invoice, [invoice, partTdsAmt]);
  const cashDue = round2(Number(partInv.balance_amount) || 0);
  const part = useMemo(() => partPayment(partInv, typedPart), [partInv, typedPart]);
  // 18 Dec 2026 (Finance, Visteon ₹38,016): an amount typed under Partially Paid that
  // clears what is left is ACCEPTED and settles the invoice in full — no ₹1 left due.
  // More than what is left maps what is left; the extra stays on the received amount.
  const partClears = answer === "part" && typedPart != null && Number.isFinite(typedPart) && cashDue > 0.004 && typedPart >= cashDue - 0.005;
  const partOver = partClears ? round2((typedPart as number) - cashDue) : 0;
  const byRate = useMemo(
    () => computeTds(invoice, deducted && rateOk && !byReceived ? r : 0, byReceived ? "taxable" : base),
    [invoice, deducted, rateOk, r, base, byReceived]);
  const typedTds = gotTds && tdsAmtText.trim() !== "" ? Number(tdsAmtText.replace(/[₹,\s]/g, "")) : null;
  const exactTds = typedTds != null && Number.isFinite(typedTds) && typedTds > 0 && Math.abs(typedTds - byRate.amount) > 0.004;
  const amount = byReceived ? split.amount : exactTds ? round2(typedTds as number) : byRate.amount;
  const pickedTr = tdsSrc === "existing" ? (tdsList || []).find((t) => t.id === tdsExisting) || null : null;
  const tdsInProblem = !gotTds ? ""
    : typedTds != null && !(typedTds > 0) ? "Type the TDS the customer deducted"
    : tdsSrc === "new" ? (!tdsDate ? "Pick the date the Form 16A / 26AS shows the TDS" : "")
    : !pickedTr ? "Pick the Received TDS entry"
    : Number(pickedTr.unallocated_amount) + 0.004 < amount ? `Received TDS #${pickedTr.id} has only ${inr(pickedTr.unallocated_amount)} left — the TDS here is ${inr(amount)}` : "";
  const baseAmount = byReceived ? (split.received ?? 0) : byRate.baseAmount;
  const balance = Number(invoice.balance_amount || 0);
  const tooMuch = deducted && !byReceived && amount > balance + 0.001;
  const highTds = deducted && byReceived && !split.problem && (split.pct ?? 0) > HIGH_TDS_PCT;
  const net = partClears ? cashDue : answer === "part" ? (part.received ?? 0)
    : deducted && byReceived ? (split.received ?? 0) : netDue(balance, deducted ? amount : 0);
  const gst = round2(Number(invoice.tax_amount || 0));
  const problem = answer === "none" ? ""
    : answer === "full" ? (balance > 0.004 ? "" : `Nothing is left to pay on ${invoice.invoice_number || "this invoice"}`)
    : answer === "part" ? (partWithTds && !rateOk ? `Enter a TDS rate between 0 and ${MAX_TDS_RATE} %`
      : partTdsAmt > balance + 0.001 ? `TDS is more than the open balance ${inr(balance)}`
      : partClears ? ""
      : part.problem)
    : byReceived ? (split.problem || (highTds && !bigTdsOk ? `TDS of ${split.pct}% is unusually high — record a part payment, or tick that it really is TDS` : ""))
    : zeroTds ? `0% means no TDS — press "0% · No TDS" to map the full balance`
    : !rateOk && !exactTds ? `Enter a TDS rate between 0 and ${MAX_TDS_RATE} %` : tooMuch ? `TDS is more than the open balance ${inr(balance)}` : tdsInProblem;


  const save = async () => {
    if (problem) return;
    const choice: TdsChoice | null = answer === "none" ? null
      : answer === "full" ? { rate: 0, base: "full", section: null, amount: 0, baseAmount: 0, received: round2(balance) }
      : partClears ? (partWithTds
        ? { rate: r, base: "taxable", section: section || null, amount: partTdsAmt, baseAmount: round2(Number(invoice.sub_total) || 0) }
        : { rate: 0, base: "full", section: null, amount: 0, baseAmount: 0, received: cashDue })
      : answer === "part" ? (partWithTds
        ? { rate: r, base: "taxable", section: section || null, amount: partTdsAmt, baseAmount: round2(Number(invoice.sub_total) || 0), received: part.received, partial: true }
        : { rate: 0, base: "part", section: null, amount: 0, baseAmount: 0, received: part.received })
      : byReceived
        ? { rate: split.pct ?? 0, base: "received", section: section || null, amount, baseAmount, received: split.received }
        : { rate: r, base, section: section || null, amount, baseAmount,
            ...(exactTds ? { exact: true } : {}),
            ...(gotTds ? { tdsIn: tdsSrc === "existing" && pickedTr
              ? { id: pickedTr.id, label: pickedTr.certificate_number || `#${pickedTr.id}` }
              : { date: tdsDate, certificate: tdsCert.trim(), quarter: (tdsQuarterText.trim() || fyQuarter(tdsDate)), reference: tdsRef.trim() } } : {}) };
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
    : answer === "full" ? `Map ${inr(balance)} from the bank · invoice reads Paid`
    : partClears ? `Map ${inr(net)} from the bank · invoice reads Paid`
    : answer === "part" ? `Map ${inr(net)} from the bank · rest stays due`
    : gotTds ? `Map ${inr(net)} from the bank · TDS ${inr(amount)} received`
    : deducted ? `Map ${inr(net)} from the bank` : "No TDS — receive in full";
  const tdsApart = mode === "choose" && !problem && gotTds
    ? `TDS ${inr(amount)} goes into Received TDS${tdsSrc === "existing" && pickedTr ? ` (#${pickedTr.id})` : " as a new Form 16A entry"} and is marked received on the invoice — not taken from this received amount.`
    : mode === "choose" && !problem && ((deducted && amount > 0) || partTdsAmt > 0)
    ? `TDS ${inr(deducted ? amount : partTdsAmt)} is recorded on the invoice — not taken from this received amount. Map it later in Received TDS.` : "";
  return (
    <Modal title={`TDS on ${num}`} onClose={onClose} xl
      hero={<DialogHero tone={answer === "part" ? "sky" : gotTds || answer === "full" ? "emerald" : "amber"} icon={answer === "part" ? Split : answer === "full" ? CheckCircle2 : gotTds ? FileCheck2 : Percent}
        eyebrow={tdsOnRecord ? `TDS already recorded · ${inr(Number(invoice.tds_deducted))}` : answer === "part" ? "Partially paid" : gotTds ? "TDS received · Form 16A in hand" : "Tax deducted at source"}
        title={answer === "full" ? <>{who} paid {num} in full</> : answer === "part" ? <>{who} paid part of {num} now</> : gotTds ? <>{who} paid {num} less TDS — and the TDS is already in</> : <>Did {who} deduct TDS on {num}?</>}
        subtitle={answer === "full"
          ? `The TDS on ${num} is already recorded, so the bank pays the rest — ${inr(balance)}. That amount is mapped as cash and ${num} reads Paid.`
          : answer === "part"
          ? (partWithTds
            ? "The customer deducts TDS on the whole invoice when it books it, so the TDS is recorded now and the cash due is Basic + GST − TDS. What was paid now is mapped as cash; the rest stays due and the invoice reads Partially paid."
            : "What was paid now is mapped as cash and the invoice reads Partially paid. The rest stays due — map it here again when it arrives.")
          : gotTds ? "The bank pays the invoice less TDS; the TDS itself is already shown on the Form 16A / 26AS. It is recorded in Received TDS and marked received on this invoice now — nothing stays pending."
          : "Customers usually pay the invoice less TDS and deposit the TDS with the government. We count it as settled and follow it as pending from client until the Form 16A comes in."}
        flow={answer === "full"
          ? { steps: ["Invoice", "TDS recorded", "Rest paid in the bank", "Paid"], current: 2 }
          : answer === "part"
          ? { steps: partWithTds ? ["Invoice", "TDS recorded", "Part paid now", "Rest paid → Paid"] : ["Invoice", "Part paid now", "Rest due", "Rest paid → Paid"], current: partWithTds ? 2 : 1 }
          : { steps: ["Invoice", "Customer deducts TDS", "Pays the net amount", "Form 16A received"], current: gotTds ? 3 : deducted ? 2 : 1 }}
        chips={invoice.employee_name || invoice.month_label ? (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
            {[invoice.employee_name, invoice.month_label].filter(Boolean).join(" · ")}
          </span>
        ) : undefined} />}
      footer={<DialogActions tone={answer === "part" ? "sky" : gotTds || answer === "full" ? "emerald" : "amber"} icon={Receipt}
        label={label}
        busy={busy} disabled={!!problem} onCancel={onClose} onConfirm={() => void save()}
        hint={problem ? <span className="text-warning">{problem}</span> : tdsApart ? <span className={gotTds ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"}>{tdsApart}</span> : "Ctrl + Enter to confirm"} />}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-4">
          {onSimple && (
            <button type="button" onClick={onSimple}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline dark:text-sky-300">
              <ArrowLeft size={13} aria-hidden /> Back to the simple view
            </button>
          )}
          <DialogSection n={1} title="What did the customer pay?" tone={answer === "part" ? "sky" : answer === "full" ? "emerald" : "amber"} done>
            {tdsOnRecord ? (
              <>
                <p className="mb-2.5 rounded-control bg-surface-2 px-3 py-2 text-xs text-secondary">
                  TDS <b className="text-primary">{inr(Number(invoice.tds_deducted))}</b> is already recorded on {num}
                  {Number(paidIn) > 0 ? <> and <b className="text-primary">{inr(paidIn)}</b> cash came in earlier</> : null} — this payment is cash only.
                  Still open: <b className="tabular-nums text-primary">{inr(balance)}</b>.
                </p>
                <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="What did the customer pay">
                  <ChoiceCard on={answer === "full"} onClick={() => setAnswer("full")} icon={CheckCircle2} tone="emerald"
                    title="Paid in full" tag="TDS already recorded"
                    sub={<>The bank paid the whole <b className="font-semibold tabular-nums">{inr(balance)}</b> still open — {num} reads <b className="font-semibold">Paid</b>.</>} />
                  <ChoiceCard on={answer === "part"} onClick={() => setAnswer("part")} icon={Split} tone="sky"
                    title="Partially Paid" tag="rest later"
                    sub={<>Only part of the <b className="font-semibold tabular-nums">{inr(balance)}</b> came now — type it; {num} reads <b className="font-semibold">Partially paid</b> and the rest stays due.</>} />
                </div>
              </>
            ) : (<>
            <div className={`grid gap-3 ${mode === "choose" ? "sm:grid-cols-2" : ""}`} role="radiogroup" aria-label="What did the customer pay">
              <ChoiceCard on={answer === "tds"} onClick={() => setAnswer("tds")} icon={Percent} tone="amber"
                title="Paid Amount (TDS pending)" tag="Form 16A awaited"
                sub={<>Full bill paid less TDS; the Form 16A has not come yet — the TDS is followed as <b className="font-semibold">pending from client</b>.</>} />
              {/* 17 Dec 2026 (Finance): the "TDS received · Form 16A in hand" card is removed —
                  received TDS is recorded on the Received TDS page. */}
              {mode === "choose" && (
                <ChoiceCard on={answer === "part"} onClick={() => setAnswer("part")} icon={Split} tone="sky"
                  title="Partially Paid" tag="rest later"
                  sub={<>Only part of Basic + GST − TDS came now — the TDS is recorded, the invoice reads <b className="font-semibold">Partially paid</b> and the rest stays due.</>} />
              )}
            </div>
            {answer === "none" ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100">
                <Banknote size={15} aria-hidden className="text-emerald-600" />
                <span><b>No TDS</b> — {mode === "choose" ? <>the full balance <b className="tabular-nums">{inr(balance)}</b> is expected in the bank.</> : "nothing is recorded."}</span>
                <button type="button" onClick={() => setAnswer("tds")}
                  className="ml-auto inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-300">
                  <Undo2 size={12} aria-hidden /> Undo
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setAnswer("none")}
                className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-emerald-700 hover:underline dark:hover:text-emerald-300">
                <Banknote size={13} aria-hidden /> Customer paid the full balance with no TDS? <span className="font-semibold">Map without TDS</span>
              </button>
            )}
            </>)}
          </DialogSection>

          {answer === "part" && (
            <>
            <DialogSection n={2} title="TDS on this invoice" tone="sky" done={!partWithTds || rateOk}
              hint="The customer deducts TDS on the whole invoice's Basic Amount when it books the invoice (194J / 194C — at credit or payment, whichever is earlier). It is recorded now, once, and followed as pending from client until the Form 16A.">
              {tdsAlready ? (
                <p className="rounded-control bg-surface-2 px-3 py-2 text-xs text-secondary">
                  TDS <b className="text-primary">{inr(Number(invoice.tds_deducted))}</b> is already recorded on {num} — this payment is cash only.
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="TDS on this invoice">
                    {sections.map((sec) => (
                      <button key={`${sec.section}-${sec.rate}`} type="button" title={sec.label}
                        className={pill(partTds && Number(rate) === sec.rate && section === sec.section)}
                        onClick={() => { setPartTds(true); setRate(String(sec.rate)); setSection(sec.section); }}>
                        {sec.rate}% · {sec.section}
                      </button>
                    ))}
                    <button type="button" className={pill(!partTds || zeroTds)} title="This customer deducts no TDS"
                      onClick={() => { setPartTds(true); setRate("0"); setSection(""); }}>0% · No TDS</button>
                  </div>
                  {(
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-secondary">TDS rate on the Basic Amount (%) * <span className="font-normal text-muted">0 = no TDS</span></span>
                        <input type="number" min={0} max={30} step="0.01" className={`${inputCls} font-bold tabular-nums`}
                          value={rate} onChange={(e) => setRate(e.target.value)} aria-label="TDS rate percent" />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-xs font-semibold text-secondary">Section (optional)</span>
                        <input className={`${inputCls} font-mono uppercase`} value={section} maxLength={16}
                          placeholder="194J / 194C" onChange={(e) => setSection(e.target.value.toUpperCase())} />
                      </label>
                    </div>
                  )}
                  <div className="rounded-control border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs text-sky-900 tabular-nums dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
                    Invoice total {inr(invoice.grand_total)}{paidIn > 0 && <> − received {inr(paidIn)}</>}
                    {partTdsAmt > 0 && <> − TDS {r}% {inr(partTdsAmt)}</>}
                    {" "}= <b>{inr(cashDue)}</b> to receive in cash
                  </div>
                </div>
              )}
            </DialogSection>
            <DialogSection n={3} title="How much was paid now" tone="sky" done={!part.problem}
              hint="Type exactly what hit the bank for this invoice. It is split into GST and Basic Amount from the invoice itself.">
              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-secondary">Paid now by {who} for {num} (₹) *</span>
                  <input type="text" inputMode="decimal" autoComplete="off" className={`${inputCls} text-lg font-bold tabular-nums`}
                    value={partText} placeholder={`less than ${inr(cashDue)}`}
                    onChange={(e) => setPartText(e.target.value)} aria-label="Amount paid now for this invoice" />
                </label>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fill the amount paid now">
                  {part.openGst > 0 && part.openGst < cashDue - 1 && (
                    <button type="button" className={pill(typedPart != null && Math.abs(typedPart - part.openGst) < 0.005)}
                      onClick={() => setPartText(part.openGst.toFixed(2))}>
                      {inr(part.openGst)} <span className="font-normal opacity-80">(just the GST)</span>
                    </button>
                  )}
                  {cashDue > 2 && (
                    <button type="button" className={pill(typedPart != null && Math.abs(typedPart - round2(cashDue / 2)) < 0.005)}
                      onClick={() => setPartText(round2(cashDue / 2).toFixed(2))}>
                      {inr(round2(cashDue / 2))} <span className="font-normal opacity-80">(half)</span>
                    </button>
                  )}
                </div>
                {part.received != null && !part.problem && <PartSplitTable part={part} invoice={invoice} tdsNow={partTdsAmt} />}
              </div>
            </DialogSection>
            </>
          )}

          {deducted && (
            <DialogSection n={2} title="TDS on the Basic Amount" tone="amber" done={!problem}
              hint="TDS is always worked out on the Basic Amount — GST is shown separately on the invoice, so it is not part of the TDS base (CBDT circular 23/2017).">
              <div className="space-y-3">
                <div className="rounded-control border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 tabular-nums dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
                  TDS = Basic {inr(invoice.sub_total)} × {rateOk ? `${r}%` : "rate"}{rateOk && <> = <b>{inr(amount)}</b></>}
                  {" "}· cash to receive = Invoice total {inr(invoice.grand_total)}{paidIn > 0 && <> − received {inr(paidIn)}</>} − TDS = <b>{inr(net)}</b>
                  <span className="mt-0.5 block text-[11px] opacity-80">Customer paying only part of this now? Choose <b>Partially Paid</b> above — the TDS is recorded and the rest stays due.</span>
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common TDS rates">
                  {sections.map((s) => (
                    <button key={`${s.section}-${s.rate}`} type="button" title={s.label}
                      className={pill(Number(rate) === s.rate && section === s.section)}
                      onClick={() => { setRate(String(s.rate)); setSection(s.section); }}>
                      {s.rate}% · {s.section}
                    </button>
                  ))}
                  <button type="button" className={pill(false)} title="This customer deducts no TDS — map the full balance"
                    onClick={() => setAnswer("none")}>0% · No TDS</button>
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
                {gotTds && (
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-secondary">
                      TDS the customer actually deducted (₹) <span className="font-normal text-muted">— as on the Form 16A; leave blank to use {rateOk ? `${r}%` : "the rate"} = {inr(byRate.amount)}</span>
                    </span>
                    <input inputMode="decimal" className={`${inputCls} text-lg font-bold tabular-nums`} value={tdsAmtText}
                      placeholder={byRate.amount ? String(byRate.amount) : "0.00"} aria-label="TDS amount"
                      onChange={(e) => setTdsAmtText(e.target.value)} />
                    {exactTds && (
                      <span className="mt-1 block text-[11px] text-emerald-700 dark:text-emerald-300 tabular-nums">
                        {amount > byRate.amount ? `${inr(round2(amount - byRate.amount))} more` : `${inr(round2(byRate.amount - amount))} less`} than {rateOk ? `${r}%` : "the rate"} of the Basic Amount — the Form 16A figure is used.
                      </span>
                    )}
                  </label>
                )}
              </div>
            </DialogSection>
          )}

          {gotTds && (
            <DialogSection n={3} title="Where the received TDS goes" tone="emerald" done={!tdsInProblem}
              hint="The TDS is recorded in Received TDS and marked received on this invoice now — it never comes out of the bank amount.">
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Received TDS entry">
                  <ChoiceCard compact on={tdsSrc === "new"} onClick={() => setTdsSrc("new")} icon={FileCheck2} tone="emerald"
                    title="Record the Form 16A now" tag="new entry"
                    sub="Adds a Received TDS entry for this TDS and maps it to the invoice." />
                  <ChoiceCard compact on={tdsSrc === "existing"} onClick={() => setTdsSrc("existing")} icon={BadgeCheck} tone="emerald"
                    title="Already in Received TDS" tag="map it"
                    sub="The Form 16A was recorded before — take this TDS from that entry." />
                </div>
                {tdsSrc === "new" ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Date on the Form 16A / 26AS *</span>
                      <input type="date" className={inputCls} value={tdsDate} max={todayIso}
                        onChange={(e) => setTdsDate(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Form 16A certificate no.</span>
                      <input className={`${inputCls} font-mono`} value={tdsCert} maxLength={64} placeholder="e.g. ABCDE1234F"
                        onChange={(e) => setTdsCert(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Quarter</span>
                      <input className={inputCls} value={tdsQuarterText} maxLength={16} placeholder={fyQuarter(tdsDate) || "Q3 FY26-27"}
                        onChange={(e) => setTdsQuarterText(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Reference (challan / 26AS line)</span>
                      <input className={inputCls} value={tdsRef} maxLength={128}
                        onChange={(e) => setTdsRef(e.target.value)} />
                    </label>
                  </div>
                ) : !customerId ? (
                  <p className="text-xs text-warning">Pick the customer first.</p>
                ) : tdsList === null ? (
                  <p className="text-xs text-muted">Loading this customer's Received TDS…</p>
                ) : tdsList.length === 0 ? (
                  <p className="rounded-control border border-dashed border-subtle px-3 py-2 text-xs text-muted">
                    No Received TDS with money left for {who}. Choose <b>Record the Form 16A now</b>.
                  </p>
                ) : (
                  <div className="max-h-56 space-y-1.5 overflow-y-auto" role="radiogroup" aria-label="Pick a Received TDS entry">
                    {tdsList.map((t) => {
                      const on = tdsExisting === t.id;
                      const short = Number(t.unallocated_amount) + 0.004 < amount;
                      return (
                        <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => setTdsExisting(t.id)}
                          className={`flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left text-xs transition ${on ? "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300/70 dark:bg-emerald-950/30" : "border-subtle bg-surface-1 hover:border-emerald-300"}`}>
                          <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-emerald-500 bg-emerald-500 text-[#fff]" : "border-subtle"}`}>{on && <Check size={10} />}</span>
                          <span className="min-w-0 flex-1">
                            <b className="text-primary">#{t.id}{t.certificate_number ? ` · ${t.certificate_number}` : ""}</b>
                            <span className="block text-muted">{[t.received_date, t.quarter, t.section].filter(Boolean).join(" · ")}</span>
                          </span>
                          <span className="text-right tabular-nums">
                            <b className={short ? "text-warning" : "text-emerald-700 dark:text-emerald-300"}>{inr(t.unallocated_amount)}</b>
                            <span className="block text-muted">left of {inr(t.amount)}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </DialogSection>
          )}

          {mode === "choose" && (
            <WhatHappens tone={answer === "part" ? "sky" : answer === "full" ? "emerald" : "amber"} items={answer === "full" ? [
              { icon: Landmark, text: <>Exactly <b>{inr(balance)}</b> of this received amount is mapped to {num} as cash.</> },
              { icon: Percent, text: <>The TDS <b>{inr(Number(invoice.tds_deducted))}</b> already on {num} stays as it is — nothing new is booked.</> },
              { icon: Receipt, text: <>{num} reads <b>Paid</b>: cash {inr(round2(paidIn + balance))} + TDS {inr(Number(invoice.tds_deducted))} = {inr(invoice.grand_total)}.</> },
            ] : answer === "part" ? [
              ...(partTdsAmt > 0 ? [{ icon: Percent, text: <>TDS <b>{inr(partTdsAmt)}</b> ({r}% of the Basic Amount) is recorded on {num} as <b>Pending from client</b> — not taken from this received amount; map it in <b>Received TDS</b> when the Form 16A comes.</> }] : []),
              { icon: Landmark, text: <>Exactly <b>{inr(part.received ?? 0)}</b> of this received amount is mapped to {num} as cash.</> },
              { icon: Receipt, text: <>{num} reads <b>Partially paid</b>; <b>{inr(part.after)}</b> stays due in cash — when it arrives, map it here and {num} reads <b>Paid</b>.</> },
              { icon: Split, text: <>The payment counts as GST {inr(part.gstNow)} + Basic Amount {inr(part.baseNow)} — the dashboards' Received / Due (Ex. Tax) follow it.</> },
              ...(partTdsAmt > 0 || tdsAlready ? [] : [{ icon: Hourglass, text: <>No TDS recorded{part.next[0] ? <> — if the customer later takes 10% off, expect about <b>{inr(part.next[0].cash)}</b></> : null}.</> }]),
            ] : gotTds ? [
              { icon: Landmark, text: <>Only <b>{inr(net)}</b> is taken from this received amount (bank) and mapped to {num} as cash.</> },
              { icon: FileCheck2, text: <>TDS <b>{inr(amount)}</b> goes into <b>Received TDS</b>{tdsSrc === "existing" && pickedTr ? <> from entry #{pickedTr.id}</> : <> as a new Form 16A entry{tdsCert.trim() ? ` (${tdsCert.trim()})` : ""}</>} and is marked <b>received</b> on {num} — nothing stays pending.</> },
              { icon: Receipt, text: <>{num} reads <b>Paid</b>: bank {inr(net)} + TDS {inr(amount)} = {inr(balance)} — the TDS register shows it as Received (Form 16A).</> },
            ] : deducted ? [
              ...(byReceived && split.received != null && !split.problem
                ? [{ icon: Landmark, text: <>Exactly <b>{inr(split.received)}</b> of this received amount is mapped to {num} — no more, no less.</> }]
                : []),
              { icon: Landmark, text: <>Only <b>{inr(net)}</b> is taken from this received amount (bank) and mapped to {num} as cash.</> },
              { icon: Hourglass, text: <>TDS <b>{inr(amount)}</b> is <b>not</b> taken from the received amount — it is recorded on {num} as <b>Pending from client</b> (TDS register).</> },
              { icon: FileCheck2, text: <>When the Form 16A / 26AS shows it, map it in <b>Received TDS</b> (sidebar, or the customer's Received TDS tab) — the TDS then reads Received.</> },
              { icon: Receipt, text: <>{num} reads <b>Paid</b>: bank {inr(net)} + TDS {inr(amount)} = {inr(balance)}.</> },
            ] : [
              { icon: Receipt, text: "The full balance is expected in the bank." },
            ]} />
          )}
          {error && <DialogFailure message={error} />}
        </div>

        <aside className="h-max space-y-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised lg:sticky lg:top-0">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">{num}</div>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Basic Amount</dt><dd className="tabular-nums text-primary">{inr(invoice.sub_total)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">GST</dt><dd className="tabular-nums text-primary">{inr(gst)}</dd></div>
            <div className="flex justify-between border-t border-subtle pt-1"><dt className="font-semibold text-secondary">Invoice total</dt><dd className="font-semibold tabular-nums text-primary">{inr(invoice.grand_total)}</dd></div>
            {Number(invoice.paid_amount || 0) > 0 && (
              <div className="flex justify-between"><dt className="text-muted">Already received</dt><dd className="tabular-nums text-primary">− {inr(invoice.paid_amount)}</dd></div>
            )}
            {tdsAlready && (
              <div className="flex justify-between"><dt className="text-muted">TDS already booked</dt><dd className="tabular-nums text-primary">− {inr(invoice.tds_deducted)}</dd></div>
            )}
            {(paidIn > 0 || tdsAlready) && (
              <div className="flex justify-between"><dt className="text-muted">Still open</dt><dd className="tabular-nums text-primary">{inr(balance)}</dd></div>
            )}
            {partTdsAmt > 0 && (
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <dt>TDS {r}%<span className="block text-[11px]">on {inr(invoice.sub_total)}</span></dt>
                <dd className="font-semibold tabular-nums">− {inr(partTdsAmt)}</dd>
              </div>
            )}
            {partTdsAmt > 0 && (
              <div className="flex justify-between border-t border-subtle pt-1"><dt className="font-semibold text-secondary">Cash due</dt><dd className="font-semibold tabular-nums text-primary">{inr(cashDue)}</dd></div>
            )}
            {deducted && (
              <div className="flex justify-between text-amber-700 dark:text-amber-300">
                <dt>{byReceived
                  ? <>TDS{split.pct != null && !split.problem ? ` (${split.pct}%)` : ""}<span className="block text-[11px]">rest after {inr(split.received ?? 0)} received</span></>
                  : <>TDS {rateOk ? `${r}%` : ""}<span className="block text-[11px]">on {inr(baseAmount)}</span></>}
                </dt><dd className="font-semibold tabular-nums">− {inr(amount)}</dd>
              </div>
            )}
          </dl>
          {staleSettled > 0 && (
            <p className="rounded-control border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
              An old &ldquo;Settle in full&rdquo; of <b className="tabular-nums">{inr(staleSettled)}</b> on this invoice no longer applies —
              the payment it went with was removed. It is cleared when you save, so the cash is worked out from the invoice total.
            </p>
          )}
          <div className="rounded-control bg-emerald-50 p-3 dark:bg-emerald-950/30">
            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
              {answer === "part" ? "From the received amount (bank) — now" : deducted ? "From the received amount (bank)" : "To receive from the customer"}
            </div>
            <div className="text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{inr(net)}</div>
            {deducted && !problem && (
              <p className="mt-1 text-[11px] leading-snug tabular-nums text-emerald-800/80 dark:text-emerald-200/80">
                {byReceived
                  ? <>The amount you typed — mapped as cash</>
                  : <>Invoice total {inr(invoice.grand_total)}{paidIn > 0 && <> − received {inr(paidIn)}</>} − TDS {inr(amount)}</>}
              </p>
            )}
          </div>
          {answer === "part" && (
            <div className="rounded-control bg-sky-50 p-3 dark:bg-sky-950/30">
              <div className="text-[11px] font-bold uppercase tracking-wide text-sky-800 dark:text-sky-300">{partClears ? "Nothing left due — invoice reads Paid" : "Cash still due — invoice reads Partially paid"}</div>
              <div className="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-300">{inr(partClears ? 0 : part.after)}</div>
              {partClears && (
                <p className="mt-0.5 text-[11px] text-sky-800/80 dark:text-sky-200/80">
                  This clears what was left{partOver > 0.004 ? <> — the extra {inr(partOver)} stays on the received amount</> : null}.
                </p>
              )}
              {!partClears && !part.problem && (
                <p className="mt-0.5 text-[11px] text-sky-800/80 dark:text-sky-200/80">
                  Basic Amount {inr(part.due.base)} · GST {inr(part.due.gst)}
                </p>
              )}
            </div>
          )}
          {gotTds && (
            <div className="rounded-control bg-teal-50 p-3 dark:bg-teal-950/30">
              <div className="text-[11px] font-bold uppercase tracking-wide text-teal-800 dark:text-teal-300">TDS received — into Received TDS</div>
              <div className="text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300">{inr(amount)}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-teal-800/80 dark:text-teal-200/80">
                {tdsSrc === "existing" && pickedTr ? <>From Received TDS #{pickedTr.id} — {inr(round2(Number(pickedTr.unallocated_amount) - amount))} left on it after this.</> : <>A new Form 16A entry, marked received on the invoice — not taken from the bank amount.</>}
              </p>
            </div>
          )}
          {!gotTds && (deducted || partTdsAmt > 0) && (
            <div className="rounded-control bg-amber-50 p-3 dark:bg-amber-950/30">
              <div className="text-[11px] font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">TDS — not in the received amount</div>
              <div className="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">{inr(deducted ? amount : partTdsAmt)}</div>
              <p className="mt-0.5 text-[11px] leading-snug text-amber-800/80 dark:text-amber-200/80">Pending from client on the invoice. Map it in <b>Received TDS</b> when the Form 16A / 26AS shows it.</p>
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
export function QuickPaymentModal({
  invoice, initial, sections = DEFAULT_SECTIONS, customerName, onClose, onSave, available, onDetailed,
}: TdsModalProps & { onDetailed?: () => void }) {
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
                    : <>{who} kept it as TDS ({read.pct}% of the Basic Amount). The invoice reads <b>Paid</b>; TDS waits for Form 16A.</>} />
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
                  This payment counts as GST {inr(split.gstNow)} + Basic Amount {inr(split.baseNow)}.
                  {outcome === "later" && <> Still due: Basic Amount {inr(split.due.base)} · GST {inr(split.due.gst)}.</>}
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
function PartSplitTable({ part, invoice, tdsNow = 0 }: { part: ReturnType<typeof partPayment>; invoice: TdsInvoice; tdsNow?: number }) {
  const sub = round2(Number(invoice.sub_total) || 0);
  const gst = round2(Number(invoice.tax_amount) || 0);
  const tdsBefore = round2(part.tdsBooked - tdsNow);
  const earlier = part.earlier.total > 0 || tdsBefore > 0;
  const HOW: Record<string, string> = {
    gst_first: "It equals the GST still open, so it is counted as the GST — the Basic Amount stays due.",
    pro_rata: "Counted in the invoice's own ratio of GST to Basic Amount.",
    final: "It clears what is left, so it takes all the GST still open.",
    no_gst: "The GST is already paid, so all of it is Basic Amount.",
  };
  const cell = "px-3 py-1.5 text-right tabular-nums";
  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-control border border-subtle">
        <table className="w-full text-xs">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wide text-muted">
            <tr><th className="px-3 py-1.5 text-left font-bold"> </th><th className={`${cell} font-bold`}>Basic Amount</th>
              <th className={`${cell} font-bold`}>GST</th><th className={`${cell} font-bold`}>Total</th></tr>
          </thead>
          <tbody className="divide-y divide-subtle">
            <tr><td className="px-3 py-1.5 text-secondary">Invoice</td><td className={cell}>{inr(sub)}</td><td className={cell}>{inr(gst)}</td>
              <td className={cell}>{inr(invoice.grand_total)}</td></tr>
            {earlier && (
              <tr><td className="px-3 py-1.5 text-secondary">Paid earlier{tdsBefore > 0 ? " + TDS" : ""}</td>
                <td className={cell}>{inr(round2(part.earlier.base + tdsBefore))}</td><td className={cell}>{inr(part.earlier.gst)}</td>
                <td className={cell}>{inr(round2(part.earlier.total + tdsBefore))}</td></tr>
            )}
            {tdsNow > 0 && (
              <tr className="bg-amber-50/70 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                <td className="px-3 py-1.5">TDS recorded now <span className="text-[10px]">(pending from client)</span></td>
                <td className={cell}>{inr(tdsNow)}</td><td className={cell}>—</td><td className={cell}>{inr(tdsNow)}</td></tr>
            )}
            <tr className="bg-emerald-50/70 font-semibold text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-200">
              <td className="px-3 py-1.5">Paid now</td><td className={cell}>{inr(part.baseNow)}</td><td className={cell}>{inr(part.gstNow)}</td>
              <td className={cell}>{inr(part.received ?? 0)}</td></tr>
            <tr className="bg-sky-50/70 font-bold text-sky-900 dark:bg-sky-950/30 dark:text-sky-100">
              <td className="px-3 py-1.5">Cash still due</td><td className={cell}>{inr(part.due.base)}</td><td className={cell}>{inr(part.due.gst)}</td>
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
            <span key={n.rate}>{i > 0 && " · "}at {n.rate}% TDS ({inr(n.tds)} on the Basic Amount) expect <b className="text-primary">{inr(n.cash)}</b></span>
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

type TdsReceipt = { id: number; payment_date: string | null; amount: number; transaction_id?: string | null; notes?: string | null;
  /** TDS typed above this invoice's TDS — kept with the customer as TDS in plus (17 Dec 2026). */
  extra_amount?: number | null };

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
                    <span className="text-right tabular-nums"><span className="font-semibold">{inr(h.amount)}</span>
                      {Number(h.extra_amount || 0) > 0 && (
                        <span className="block text-[11px] font-semibold text-purple-700 dark:text-purple-300"
                          title="Typed for this invoice above its TDS — kept with the customer as TDS in plus">
                          + extra TDS {inr(h.extra_amount)} · in plus</span>)}</span>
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
