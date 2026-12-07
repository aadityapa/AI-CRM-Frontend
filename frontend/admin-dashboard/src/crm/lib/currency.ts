/** Rupees and dollars (4 Dec 2026, B-V2 migration 0173).
 *
 * A PO is raised in ONE currency and every invoice drawn on it carries the same
 * currency; a dollar tax invoice carries the rupee rate Finance typed when it was
 * generated. GST 0 % = export of services under LUT (no tax at all). PURE. */

export type CurrencyCode = "INR" | "USD";

export const CURRENCIES: { code: CurrencyCode; symbol: string; label: string; hint: string }[] = [
  { code: "INR", symbol: "₹", label: "₹ Rupees", hint: "Indian customers — GST as usual" },
  { code: "USD", symbol: "$", label: "$ Dollars", hint: "PO received in US dollars; invoices in $" },
];

export function currencyOf(v: string | null | undefined): CurrencyCode {
  return String(v || "INR").toUpperCase() === "USD" ? "USD" : "INR";
}

export function symbolOf(code: string | null | undefined): string {
  return currencyOf(code) === "USD" ? "$" : "₹";
}

export function isForeign(code: string | null | undefined): boolean {
  return currencyOf(code) !== "INR";
}

/** ₹3,39,820.00 (Indian grouping) · $40,000.00 (western grouping). */
export function fmtMoney(v: number | null | undefined, code: string | null | undefined = "INR",
                         opts: { decimals?: number } = {}): string {
  if (v == null || Number.isNaN(Number(v))) return "—";
  const c = currencyOf(code);
  const d = opts.decimals ?? 2;
  const n = Number(v);
  const body = Math.abs(n).toLocaleString(c === "INR" ? "en-IN" : "en-US",
    { minimumFractionDigits: d, maximumFractionDigits: d });
  return `${n < 0 ? "-" : ""}${symbolOf(c)}${body}`;
}

/** The rupee figure of a foreign amount at its rate; null when no rate yet. */
export function toInr(amount: number | null | undefined, code: string | null | undefined,
                      rate: number | null | undefined): number | null {
  if (amount == null) return null;
  if (!isForeign(code)) return Number(amount);
  if (!rate || rate <= 0) return null;
  return Math.round(Number(amount) * Number(rate) * 100) / 100;
}

/** "Type the rate" problem for a dollar invoice — the server's own rule. */
export function rateProblem(code: string | null | undefined, raw: string): string | null {
  if (!isForeign(code)) return null;
  const t = raw.trim();
  if (!t) return `Type the ${currencyOf(code)} → INR exchange rate`;
  const n = Number(t);
  if (!Number.isFinite(n) || n <= 0) return "The exchange rate must be a number more than 0";
  if (n > 100000) return "That exchange rate looks wrong";
  return null;
}

export function isZeroRated(slab: number | string | null | undefined): boolean {
  if (slab === null || slab === undefined || slab === "") return false;
  return Number(slab) === 0;
}

export type ShareRow = { employee_id: string; amount: string };

/** Problems with a PO divided between employees — the server's rule. */
export function sharesProblem(rows: ShareRow[], poTotal: number | undefined): string | null {
  const filled = rows.filter((r) => r.employee_id || r.amount.trim());
  const seen = new Set<string>();
  let sum = 0;
  for (const r of filled) {
    if (!r.employee_id) return "Pick the employee for each share";
    if (seen.has(r.employee_id)) return "The same employee is listed twice";
    seen.add(r.employee_id);
    const n = Number(r.amount);
    if (!Number.isFinite(n) || n <= 0) return "Each employee's share must be more than 0";
    sum += n;
  }
  if (filled.length && poTotal !== undefined && sum - poTotal > 0.005) {
    return `The shares add up to ${sum.toFixed(2)}, more than the PO value ${poTotal.toFixed(2)}`;
  }
  return null;
}

/** Split the PO value equally between the people, the last one taking the paise. */
export function splitEqually(total: number, count: number): string[] {
  if (count <= 0 || !(total > 0)) return [];
  const each = Math.floor((total / count) * 100) / 100;
  const out = Array.from({ length: count }, () => each.toFixed(2));
  out[count - 1] = (Math.round((total - each * (count - 1)) * 100) / 100).toFixed(2);
  return out;
}

/** The shares filled in by themselves (5 Dec 2026): the PO value split equally
 *  between the rows that name an employee (every row while nobody is picked yet).
 *  A row without an employee gets nothing once someone is picked. */
export function autoShares(rows: ShareRow[], total: number | undefined): ShareRow[] {
  if (!rows.length || !(total !== undefined && total > 0)) return rows;
  const picked = rows.map((r, i) => (r.employee_id ? i : -1)).filter((i) => i >= 0);
  const targets = picked.length ? picked : rows.map((_r, i) => i);
  const parts = splitEqually(total, targets.length);
  return rows.map((r, i) => {
    const k = targets.indexOf(i);
    return { ...r, amount: k >= 0 ? parts[k] : "" };
  });
}

/** Two share lists that would print the same — avoids a render loop. */
export function sameShares(a: ShareRow[], b: ShareRow[]): boolean {
  return a.length === b.length && a.every((r, i) => r.employee_id === b[i].employee_id && r.amount === b[i].amount);
}
