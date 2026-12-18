/**
 * The money words of the CEO dashboard (6 Nov 2026, CEO ask):
 * Revenue (Ex. Tax) · Revenue (Inc Tax) · Receivable Bank · Receivable TDS ·
 * Received Bank · Received TDS · Due Bank · Due TDS · Total Due ·
 * Predicted revenue (project count).
 *
 * The server builds the figures per invoice WORK month (B-V2
 * services/money_split.py); this module only names, groups and links them. PURE.
 */
import type { BarSeries } from "../../components/controlTower";

export type MoneyKey =
  | "revenue_ex" | "revenue_inc" | "received_ex" | "due_ex" | "receivable_bank" | "receivable_tds" | "received_bank"
  | "received_tds" | "due_bank" | "due_tds" | "total_due" | "predicted";

export type MoneyRow = {
  key: string; label: string; future?: boolean;
  billed?: number; collected?: number;
  predicted?: number | null; predicted_projects?: number; predicted_heads?: number; predicted_customers?: number;
  /** 18 Dec 2026 — invoice counts and the revenue of customer-approved invoices. */
  invoices?: number; approved_invoices?: number; approved_ex?: number; approved_inc?: number;
  /** 18 Dec 2026 — Due as the Customer Ledger counts it, and TDS certificates still to come. */
  due_balance?: number; tds_cert_pending?: number;
  /** 18 Dec 2026 (evening) — approved invoices the ledger's way: Grand Total − received = balance. */
  approved_received?: number; approved_cash?: number; approved_tds?: number; approved_due?: number;
  approved_tds_received?: number;
} & Partial<Record<MoneyKey, number>>;

/** Every series, in the CEO's order. Ten distinct colours (the theme palette
 *  has eight) — each reads on the light and the dark surface. */
export type MoneyGroup = "revenue" | "receivable" | "received" | "due" | "forecast";

export const MONEY_SERIES: { key: MoneyKey; label: string; color: string; hint: string; group: MoneyGroup; short: string }[] = [
  { key: "revenue_ex", label: "Revenue (Ex. Tax)", short: "Ex. Tax", color: "#2563eb", group: "revenue", hint: "invoice value before GST" },
  { key: "revenue_inc", label: "Revenue (Inc Tax)", short: "Inc Tax", color: "#6366f1", group: "revenue", hint: "invoice value with GST" },
  // 20 Nov 2026 (CEO ask) — on Revenue (Ex. Tax)'s own basis: Received + Due = Revenue (Ex. Tax);
  // a paid invoice counts its whole value before GST, a partly paid one its share.
  { key: "received_ex", label: "Received (Ex. Tax)", short: "Ex. Tax", color: "#059669", group: "received", hint: "paid / partly paid invoices, value before GST — moves with Revenue (Ex. Tax)" },
  { key: "due_ex", label: "Due (Ex. Tax)", short: "Ex. Tax", color: "#dc2626", group: "due", hint: "still open, value before GST — Received + Due = Revenue (Ex. Tax)" },
  { key: "receivable_bank", label: "Receivable Bank", short: "Bank", color: "#06b6d4", group: "receivable", hint: "Inc Tax − TDS: the cash the customer should send" },
  { key: "receivable_tds", label: "Receivable TDS", short: "TDS", color: "#8b5cf6", group: "receivable", hint: "TDS the customer deducts (booked, else expected at the Settings rate)" },
  { key: "received_bank", label: "Received Bank", short: "Bank", color: "#10b981", group: "received", hint: "cash recorded against the invoices" },
  { key: "received_tds", label: "Received TDS", short: "TDS", color: "#84cc16", group: "received", hint: "TDS certificates received (Form 16A)" },
  { key: "due_bank", label: "Due Bank", short: "Bank", color: "#f59e0b", group: "due", hint: "cash still to come" },
  { key: "due_tds", label: "Due TDS", short: "TDS", color: "#f97316", group: "due", hint: "TDS pending from the client" },
  { key: "total_due", label: "Total Due", short: "Total", color: "#ef4444", group: "due", hint: "Due Bank + Due TDS" },
  { key: "predicted", label: "Predicted revenue (project count)", short: "Predicted", color: "#d946ef", group: "forecast", hint: "deployed team × the rate in force that month" },
];

/** The chip groups of the chart, in reading order (7 Nov 2026). */
export const MONEY_GROUPS: { key: MoneyGroup; label: string }[] = [
  { key: "revenue", label: "Revenue" }, { key: "receivable", label: "Receivable" },
  { key: "received", label: "Received" }, { key: "due", label: "Due" }, { key: "forecast", label: "Forecast" },
];

export const MONEY_KEYS = MONEY_SERIES.map((s) => s.key);
export const moneySeriesOf = (k: string) => MONEY_SERIES.find((s) => s.key === k) ?? null;

export type MoneyPreset = "overview" | "revenue" | "receivable" | "received" | "due" | "all";

export const MONEY_PRESETS: { key: MoneyPreset; label: string; keys: MoneyKey[] }[] = [
  { key: "overview", label: "Overview", keys: ["revenue_ex", "received_ex", "due_ex", "predicted"] },
  { key: "revenue", label: "Revenue", keys: ["revenue_ex", "revenue_inc", "predicted"] },
  { key: "receivable", label: "Receivable", keys: ["revenue_inc", "receivable_bank", "receivable_tds"] },
  { key: "received", label: "Received", keys: ["revenue_ex", "received_ex", "received_bank", "received_tds"] },
  { key: "due", label: "Due", keys: ["due_ex", "due_bank", "due_tds", "total_due"] },
  { key: "all", label: "All", keys: MONEY_SERIES.map((s) => s.key) },
];

/** The chart series for a preset — every series is listed (so any can be
 *  ticked), the preset decides which start ticked. `withPredicted` false drops
 *  the prediction (the Customer tab has none). */
export function presetSeries(preset: MoneyPreset, withPredicted = true): BarSeries[] {
  const on = new Set((MONEY_PRESETS.find((p) => p.key === preset) ?? MONEY_PRESETS[0]).keys);
  return MONEY_SERIES.filter((s) => withPredicted || s.key !== "predicted")
    .map((s) => ({ key: s.key, label: s.label, color: s.color, defaultOff: !on.has(s.key) }));
}

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** 12 Nov 2026 — true when the server sent month rows WITHOUT the bank / TDS split
 *  (a backend older than 6 Nov 2026). The chart then must not pretend: Inc Tax is
 *  not known, nor TDS or Due. PURE. */
export function moneySplitMissing(rows: MoneyRow[]): boolean {
  return rows.length > 0 && rows.every((r) => r.revenue_inc === undefined && r.total_due === undefined);
}

/** The series an older server can still fill (Revenue Ex. Tax = billed,
 *  Received Bank = cash collected, the prediction). */
export const FALLBACK_MONEY_KEYS: MoneyKey[] = ["revenue_ex", "received_ex", "due_ex", "received_bank", "predicted"];

/** Rows ready for the chart. An older server without the split keys still
 *  draws Revenue (Ex. Tax) = billed and Received Bank = collected; every other
 *  money word reads 0 and `moneySplitMissing` tells the chart to hide them
 *  (12 Nov 2026 — it used to copy Ex. Tax into Inc Tax, which read as a bug). */
export function moneyRows<T extends MoneyRow>(rows: T[]): (T & Record<MoneyKey, number>)[] {
  return rows.map((r) => {
    const ex = r.revenue_ex ?? n(r.billed);
    const out = {
      ...r,
      revenue_ex: ex,
      revenue_inc: n(r.revenue_inc),
      received_ex: n(r.received_ex),
      // An older server sends received_ex only — the rest of the value before GST is due.
      due_ex: r.due_ex !== undefined ? n(r.due_ex) : Math.max(0, ex - n(r.received_ex)),
      receivable_bank: n(r.receivable_bank), receivable_tds: n(r.receivable_tds),
      received_bank: n(r.received_bank ?? r.collected),
      received_tds: n(r.received_tds),
      due_bank: n(r.due_bank), due_tds: n(r.due_tds), total_due: n(r.total_due),
      predicted: n(r.predicted),
    };
    return out as T & Record<MoneyKey, number>;
  });
}

/** The drill page a money bar opens. */
export function moneyDrill(series: string): string {
  if (series.startsWith("received")) return "collected";
  if (series.startsWith("due") || series === "total_due") return "outstanding";
  return "billed";
}

/** The tooltip's extra words — the predicted bar names its projects and people. */
export function moneyTooltipNote(row: Record<string, unknown>, series: string): string | null {
  if (series !== "predicted") return null;
  const p = n(row.predicted_projects), h = n(row.predicted_heads);
  if (!p && !h) return null;
  return `${p} project${p === 1 ? "" : "s"} · ${h} ${h === 1 ? "person" : "people"}`;
}

/** The keys a preset ticks (`withPredicted` false drops the prediction). PURE. */
export function presetKeys(preset: MoneyPreset, withPredicted = true): MoneyKey[] {
  const keys = (MONEY_PRESETS.find((p) => p.key === preset) ?? MONEY_PRESETS[0]).keys;
  return withPredicted ? [...keys] : keys.filter((k) => k !== "predicted");
}

/** The preset a set of ticks is exactly, else null (a custom pick). PURE. */
export function presetOf(keys: MoneyKey[], withPredicted = true): MoneyPreset | null {
  const want = [...new Set(keys)].sort().join(",");
  const hit = MONEY_PRESETS.find((p) => presetKeys(p.key, withPredicted).sort().join(",") === want);
  return hit ? hit.key : null;
}

/** `?series=` → the ticked keys, in the CEO's order; null when absent / nothing valid. PURE. */
export function parseSeriesParam(raw: string | null | undefined): MoneyKey[] | null {
  if (!raw) return null;
  const asked = new Set(raw.split(",").map((s) => s.trim()));
  const keys = MONEY_KEYS.filter((k) => asked.has(k));
  return keys.length ? keys : null;
}

/** The ticked keys → `?series=` (CEO's order). PURE. */
export function seriesParam(keys: Iterable<MoneyKey>): string {
  const on = new Set(keys);
  return MONEY_KEYS.filter((k) => on.has(k)).join(",");
}

/** A money series key, else null (the `?bar=` the dashboard sends). PURE. */
export function asMoneyKey(raw: unknown): MoneyKey | null {
  return typeof raw === "string" && (MONEY_KEYS as string[]).includes(raw) ? (raw as MoneyKey) : null;
}

/** Sum of each money key over rows (predicted over every row, the rest over months
 *  already started). PURE. */
export function moneyTotals(rows: (MoneyRow & { future?: boolean })[]): Record<MoneyKey, number> {
  const out = Object.fromEntries(MONEY_KEYS.map((k) => [k, 0])) as Record<MoneyKey, number>;
  for (const r of rows) {
    for (const k of MONEY_KEYS) {
      if (k !== "predicted" && r.future) continue;
      out[k] += n(r[k]);
    }
  }
  return out;
}

/** Invoice counts and customer-approved revenue over the months shown (months
 *  still to come hold no invoices). `approved` is null when the server does not
 *  send it (older backend). PURE. */
export function approvedTotals(rows: (MoneyRow & { future?: boolean })[]): {
  invoices: number; approvedInvoices: number; approvedEx: number; approvedInc: number; sent: boolean;
  /** The Customer Ledger's balance (cash still to collect) — null on an older server. */
  dueBalance: number | null; certPending: number;
  /** Cash + TDS deducted + adjustments on approved invoices (null on an older server),
   *  its bank and TDS parts, and what is left: approvedInc − approvedReceived = approvedDue. */
  approvedReceived: number | null; approvedCash: number; approvedTds: number; approvedDue: number;
  /** Form 16A received on approved invoices — the ledger's "TDS received". */
  approvedTdsReceived: number;
} {
  const out: ReturnType<typeof approvedTotals> = { invoices: 0, approvedInvoices: 0, approvedEx: 0, approvedInc: 0, sent: false, dueBalance: null, certPending: 0,
    approvedReceived: null, approvedCash: 0, approvedTds: 0, approvedDue: 0, approvedTdsReceived: 0 };
  for (const r of rows) {
    if (r.future) continue;
    if (r.approved_ex !== undefined) out.sent = true;
    out.invoices += n(r.invoices);
    out.approvedInvoices += n(r.approved_invoices);
    out.approvedEx += n(r.approved_ex);
    out.approvedInc += n(r.approved_inc);
    if (r.due_balance !== undefined) out.dueBalance = (out.dueBalance ?? 0) + n(r.due_balance);
    out.certPending += n(r.tds_cert_pending);
    if (r.approved_received !== undefined) out.approvedReceived = (out.approvedReceived ?? 0) + n(r.approved_received);
    out.approvedCash += n(r.approved_cash);
    out.approvedTds += n(r.approved_tds);
    out.approvedDue += n(r.approved_due);
    out.approvedTdsReceived += n(r.approved_tds_received);
  }
  return out;
}

/** Share of `part` in `whole` as a whole percent (null when whole is 0). PURE. */
export function shareOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}
