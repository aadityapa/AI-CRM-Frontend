/** The rupee copy of a dollar invoice (18 Dec 2026).
 *
 *  A dollar invoice is sent to the customer in USD. Our own books — the
 *  Customer Ledger, revenue, due — count it in rupees at the exchange rate
 *  Finance typed when the tax invoice was generated. This builds the SAME sheet
 *  with every amount in rupees at that rate, so Finance can open and download
 *  the rupee copy beside the dollar one. PURE — nothing is saved. */
import type { InvoiceData } from "./types";

export type InvoiceCopy = "usd" | "inr";

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** A tax invoice in another currency with its exchange rate on record. A
 *  Proforma has no rate yet, and a rupee invoice needs no second copy. */
export function canShowRupeeCopy(data: InvoiceData | null | undefined): boolean {
  if (!data) return false;
  const code = String(data.currency || "INR").toUpperCase();
  return code !== "INR" && data.kind !== "Proforma" && Number(data.exchange_rate || 0) > 0;
}

function relabel(text: string | null | undefined, from: string): string | null | undefined {
  if (!text) return text;
  return text.split(`(${from})`).join("(INR)").split(` ${from}`).join(" INR");
}

/** Every amount × the invoice's rate, rounded to the paisa. The grand total is
 *  the server's `grand_total_inr` when sent (the figure the ledger and the
 *  dashboards count); the last line absorbs any paisa left by rounding so the
 *  lines still add up to the sub-total. */
export function toRupeeInvoice(data: InvoiceData): InvoiceData {
  if (!canShowRupeeCopy(data)) return data;
  const rate = Number(data.exchange_rate);
  const from = String(data.currency).toUpperCase();
  const x = (v: number | null | undefined) => (v == null ? v : round2(Number(v) * rate));
  const g = data.gst;
  const sub = round2(Number(g.sub_total) * rate);
  const cgst = round2(Number(g.cgst || 0) * rate);
  const sgst = round2(Number(g.sgst || 0) * rate);
  const igst = round2(Number(g.igst || 0) * rate);
  const totalGst = round2(cgst + sgst + igst);
  const roundOff = g.round_off == null ? g.round_off : round2(Number(g.round_off) * rate);
  const grand = data.grand_total_inr != null && Number.isFinite(Number(data.grand_total_inr))
    ? round2(Number(data.grand_total_inr))
    : round2(sub + totalGst + Number(roundOff || 0));

  const lines = data.lines.map((l) => ({
    ...l,
    rate: x(l.rate) as number,
    amount: x(l.amount) as number,
    rate_per_hour: x(l.rate_per_hour),
    monthly_cost: x(l.monthly_cost),
    rate_per_day: x(l.rate_per_day),
  }));
  if (lines.length) {
    const sum = round2(lines.reduce((s, l) => s + Number(l.amount || 0), 0));
    const drift = round2(sub - sum);
    if (drift !== 0 && Math.abs(drift) < 1) {
      const last = lines[lines.length - 1];
      lines[lines.length - 1] = { ...last, amount: round2(Number(last.amount || 0) + drift) };
    }
  }
  const b = data.billing;
  return {
    ...data,
    currency: "INR",
    sub_total: sub,
    tax_amount: totalGst,
    grand_total: grand,
    rate_label: relabel(data.rate_label, from),
    qty_label: relabel(data.qty_label, from),
    lines,
    billing: b ? {
      ...b,
      monthly_cost: x(b.monthly_cost) as number,
      rate_per_day: x(b.rate_per_day) as number | null,
      rate_per_unit: x(b.rate_per_unit) as number,
      amount: x(b.amount) as number,
      columns: b.columns ? {
        cost: relabel(b.columns.cost, from) as string,
        qty: relabel(b.columns.qty, from) as string,
        leave: relabel(b.columns.leave, from) as string,
        per_day: relabel(b.columns.per_day, from) as string,
        amount: relabel(b.columns.amount, from) as string,
      } : b.columns,
    } : b,
    gst: { ...g, sub_total: sub, cgst, sgst, igst, total_gst: totalGst, round_off: roundOff, grand_total: grand },
    converted_from: { currency: from, rate, grand_total: Number(g.grand_total) },
  };
}

/** File name of a copy: the rupee one carries `_INR` so the two never clash. */
export function copyStem(stem: string, copy: InvoiceCopy): string {
  return copy === "inr" ? `${stem}_INR` : stem;
}
