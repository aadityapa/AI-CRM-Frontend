/** PO billing plan — SOW / fixed-price billing (30 Nov 2026). PURE helpers the
 * Billing plan card and the invoice dialogs share; the server keeps the rules
 * (`services/po_billing_plan.py`, `services/manual_invoice.py`). */

export type PlanState = "overdue" | "due" | "upcoming" | "unplanned" | "invoiced";

export type PlanInvoice = {
  id: number;
  invoice_number: string;
  invoice_date: string | null;
  sub_total: number;
  grand_total: number;
  balance: number;
  stage: string;
  stage_label: string;
};

export type PlanItem = {
  id: number;
  s_no: number;
  description: string;
  planned_date: string | null;
  amount: number;
  percent: number | null;
  project_id: number | null;
  notes: string | null;
  state: PlanState;
  state_label: string;
  invoice: PlanInvoice | null;
};

export type BillingPlan = {
  po: {
    id: number; po_number: string; customer_id: number; total_value: number; consumed: number;
    balance: number; start_date: string | null; end_date: string | null; tax_slab: number | null; status: string;
    currency?: string | null;
  };
  items: PlanItem[];
  summary: {
    po_value: number; planned: number; not_planned: number; raised: number; to_raise: number;
    counts: Record<PlanState, number>; next: PlanItem | null;
    other_invoices: number; other_invoiced: number;
  };
  projects: { id: number; name: string }[];
  project_linked: boolean;
  credit_days: number;
  credit_days_source: string;
  next_invoice_number: string;
};

/** A row being edited (amount as text so a half-typed number stays). */
export type DraftRow = {
  key: string;
  id?: number;
  description: string;
  planned_date: string;
  amount: string;
  percent: string;
  project_id: number | null;
  locked?: boolean;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const round2 = (v: number) => Math.round(v * 100) / 100;

export function num(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/[₹,\s]/g, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export function iso(d: Date): string {
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function parseIso(s: string | null | undefined): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

const monthEnd = (y: number, m: number) => new Date(y, m + 1, 0);

/** Split `total` into equal parts; the last part takes the rounding paise. */
export function splitEven(total: number, n: number): number[] {
  if (n <= 0) return [];
  const each = Math.floor((total / n) * 100) / 100;
  const out = Array.from({ length: n }, () => each);
  out[n - 1] = round2(total - each * (n - 1));
  return out;
}

/** One row per calendar month from `start` to `end`, dated the month end. */
export function monthlyRows(start: string, end: string, total: number, label = "Monthly fee"): Omit<DraftRow, "key">[] {
  const s = parseIso(start);
  const e = parseIso(end);
  if (!s || !e || e < s || total <= 0) return [];
  const months: [number, number][] = [];
  let y = s.getFullYear();
  let m = s.getMonth();
  while (y < e.getFullYear() || (y === e.getFullYear() && m <= e.getMonth())) {
    months.push([y, m]);
    m += 1;
    if (m > 11) { m = 0; y += 1; }
    if (months.length > 60) break;
  }
  const parts = splitEven(total, months.length);
  return months.map(([yy, mm], i) => ({
    description: `${label} — ${MONTHS[mm]} ${yy}`,
    planned_date: iso(monthEnd(yy, mm)),
    amount: parts[i].toFixed(2),
    percent: "",
    project_id: null,
  }));
}

/** "30, 40, 30" → numbers; null when unreadable or not adding up to 100. */
export function parsePercents(raw: string): number[] | null {
  const parts = raw.split(/[,/+\s]+/).map((p) => p.replace("%", "").trim()).filter(Boolean);
  if (!parts.length) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n <= 0)) return null;
  const sum = round2(nums.reduce((a, b) => a + b, 0));
  return Math.abs(sum - 100) < 0.01 ? nums : null;
}

/** Milestone rows by percentage of `total`, dates spread evenly over the PO. */
export function milestoneRows(total: number, percents: number[], start?: string | null,
                              end?: string | null): Omit<DraftRow, "key">[] {
  if (total <= 0 || !percents.length) return [];
  const s = parseIso(start || null);
  const e = parseIso(end || null);
  let used = 0;
  return percents.map((p, i) => {
    const last = i === percents.length - 1;
    const amt = last ? round2(total - used) : round2((total * p) / 100);
    used = round2(used + amt);
    let date = "";
    if (s && e && e >= s) {
      const t = s.getTime() + ((e.getTime() - s.getTime()) * (i + 1)) / percents.length;
      date = iso(new Date(t));
    }
    return {
      description: `Milestone ${i + 1} (${p}%)`,
      planned_date: date,
      amount: amt.toFixed(2),
      percent: String(p),
      project_id: null,
    };
  });
}

/** What the open rows add up to, plus the raised ones' invoiced value. */
export function planTotal(rows: DraftRow[]): number {
  return round2(rows.reduce((a, r) => a + (num(r.amount) || 0), 0));
}

/** The first thing wrong with the plan, in words (null = can save). */
export function planProblem(rows: DraftRow[], poValue: number): string | null {
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (r.locked) continue;
    if (!r.description.trim()) return `Row ${i + 1}: write what this invoice is for`;
    const a = num(r.amount);
    if (a === null || a <= 0) return `Row ${i + 1}: the amount must be more than ₹0`;
  }
  const t = planTotal(rows);
  if (t > poValue + 0.001) return `The plan adds up to ${rupees(t)} — more than the PO value ${rupees(poValue)}`;
  return null;
}

export type LineDraft = { key: string; description: string; qty: string; rate: string };

export function lineAmount(l: LineDraft): number {
  return round2((num(l.qty) ?? 0) * (num(l.rate) ?? 0));
}

export function linesTotal(lines: LineDraft[]): number {
  return round2(lines.reduce((a, l) => a + lineAmount(l), 0));
}

/** The first reason the invoice cannot be generated yet (null = ready). */
export function invoiceProblem(o: {
  number: string; numberTaken: boolean; date: string; dueDate?: string; projectId: number | null;
  lines: LineDraft[]; poBalance?: number | null;
}): string | null {
  if (!o.number.trim()) return "Type the invoice number";
  if (o.numberTaken) return "This invoice number is already present in the tool";
  if (!o.projectId) return "Pick the project";
  if (!o.date) return "Pick the invoice date";
  if (o.dueDate && o.dueDate < o.date) return "The due date cannot be before the invoice date";
  if (!o.lines.length) return "Add at least one line";
  for (let i = 0; i < o.lines.length; i += 1) {
    const l = o.lines[i];
    if (!l.description.trim()) return `Line ${i + 1}: write what it is for`;
    const q = num(l.qty);
    const r = num(l.rate);
    if (q === null || q <= 0) return `Line ${i + 1}: quantity must be more than 0`;
    if (r === null || r <= 0) return `Line ${i + 1}: enter the amount`;
  }
  const t = linesTotal(o.lines);
  if (t <= 0) return "The invoice amount must be more than ₹0";
  if (o.poBalance !== null && o.poBalance !== undefined && t > o.poBalance + 0.001) {
    return `The PO has ${rupees(o.poBalance)} left — this invoice is ${rupees(t)} before GST`;
  }
  return null;
}

export function rupees(v: number | null | undefined): string {
  const n = Number(v || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function addDaysIso(d: string, days: number): string {
  const x = parseIso(d);
  if (!x) return "";
  x.setDate(x.getDate() + days);
  return iso(x);
}

export const STATE_LOOK: Record<PlanState, string> = {
  overdue: "bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300",
  due: "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300",
  upcoming: "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300",
  unplanned: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  invoiced: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
};
