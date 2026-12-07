/** The currency of the timesheet on screen (5 Dec 2026).
 *
 * Reported: a VinFast project bills in US dollars, yet the timesheet's Invoice
 * Details, the Payment breakdown and the Raise Proforma dialog printed ₹. The
 * server sends the project's currency with the sheet (`currency`) and with the
 * PO options (`project_currency`); the page sets it here while it renders, and
 * every money figure on those screens reads it. One timesheet is open at a time,
 * and leaving the page puts it back to rupees. */
import { currencyOf, symbolOf, type CurrencyCode } from "./currency";

let current: CurrencyCode = "INR";

export function setSheetCurrency(code: string | null | undefined): void {
  current = currencyOf(code);
}

export function sheetCurrency(): CurrencyCode {
  return current;
}

export function isSheetForeign(): boolean {
  return current !== "INR";
}

/** PURE given the code — "₹8,400" / "$8,400" (paise / cents only when there are some). */
export function sheetMoney(v: number | null | undefined, code: string | null | undefined = current): string {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return "—";
  const c = currencyOf(code);
  const n = Number(v);
  const whole = Math.abs(n % 1) < 0.005;
  const body = Math.abs(n).toLocaleString(c === "INR" ? "en-IN" : "en-US",
    { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  return `${n < 0 ? "-" : ""}${symbolOf(c)}${body}`;
}
