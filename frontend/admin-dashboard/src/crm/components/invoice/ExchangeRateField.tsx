/** The $ → ₹ rate a dollar tax invoice carries (4 Dec 2026, B-V2 0173).
 *  Shown only for a foreign-currency invoice; the server refuses without it. */
import { fmtMoney, isForeign, rateProblem, toInr } from "../../lib/currency";
import { inputCls } from "../ui";

export function ExchangeRateField({ currency, value, onChange, amount, label = "Exchange rate" }: {
  currency: string | null | undefined;
  value: string;
  onChange: (v: string) => void;
  /** The invoice's grand total in its own currency — for the ₹ preview. */
  amount?: number | null;
  label?: string;
}) {
  if (!isForeign(currency)) return null;
  const problem = value.trim() ? rateProblem(currency, value) : null;
  const inr = toInr(amount ?? null, currency, Number(value) || null);
  return (
    <div className="rounded-card border border-sky-200 bg-sky-50 px-3 py-2.5 dark:border-sky-900 dark:bg-sky-950/40">
      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-sky-900 dark:text-sky-200">
          {label} — rupees for 1 {currency?.toUpperCase()} <span className="text-danger">*</span>
        </span>
        <div className="relative max-w-[14rem]">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">₹</span>
          <input type="number" min={0} step="0.0001" className={`${inputCls} !pl-7 tabular-nums`}
            value={value} onChange={(e) => onChange(e.target.value)} placeholder="e.g. 84.50"
            aria-invalid={!!problem || undefined} aria-label={`${label} (rupees for 1 ${currency})`} />
        </div>
      </label>
      <p className={`mt-1 text-[11px] ${problem ? "font-semibold text-danger" : "text-sky-900/80 dark:text-sky-200/80"}`}>
        {problem
          ?? (inr != null && amount != null
            ? `${fmtMoney(amount, currency)} = ${fmtMoney(inr, "INR")} — the dashboards and revenue count it in ₹ at this rate.`
            : "The invoice prints in dollars; this rate turns it into ₹ for the dashboards and revenue.")}
      </p>
    </div>
  );
}
