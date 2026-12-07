/** SOW projects billed by milestone (30 Nov 2026) — the client half of
 *  B-V2 services/project_milestones.py. PURE helpers + the payload types. */
import { num, parsePercents, round2, rupees, splitEven, type PlanItem } from "./billingPlan";

export type BillingModel = "TM" | "SOW";

export const BILLING_MODELS: { key: BillingModel; title: string; short: string; sub: string; points: string[] }[] = [
  {
    key: "TM",
    title: "T&M project",
    short: "T&M",
    sub: "Time & material — billed from timesheets",
    points: ["Employees fill a timesheet every month", "GM raises the Proforma, Finance the tax invoice",
      "Rate per hour / day / month"],
  },
  {
    key: "SOW",
    title: "SOW project",
    short: "SOW",
    sub: "Fixed scope — billed by milestone, no timesheets",
    points: ["Sales adds the milestones and their amounts", "Finance generates the invoice from a milestone",
      "No rate, no quantity, no timesheet"],
  },
];

export const billingModelOf = (v?: string | null): BillingModel => (v === "SOW" ? "SOW" : "TM");
export const billingModelLabel = (v?: string | null) =>
  BILLING_MODELS.find((m) => m.key === billingModelOf(v))!.short;

export type PoOption = {
  id: number; po_number: string; status: string; total_value: number; balance: number;
  start_date: string | null; end_date: string | null; expired: boolean; tax_slab: number | null; linked: boolean;
  currency?: string | null;
};

export type Milestone = PlanItem & {
  po_id: number | null;
  po_number?: string | null;
  suggested_po_id?: number | null;
};

export type MilestonesData = {
  project: { id: number; name: string; customer_id: number; billing_model: string };
  items: Milestone[];
  summary: {
    milestones: number; total: number; invoiced: number; to_raise: number; collected: number;
    po_value: number; progress_pct: number;
    counts: Record<string, number>;
    next: Milestone | null;
  };
  pos: PoOption[];
  credit_days: number;
  credit_days_source: string;
  next_invoice_number: string;
  /** INR | USD — the project's currency (0174). */
  currency?: string;
  can: { edit: boolean; raise: boolean };
};

/** One editable milestone row (wizard + dialog). */
export type MilestoneDraft = { key: string; description: string; planned_date: string; amount: string; po_id?: string };

export const MILESTONE_PICKS = [
  "Kick-off / mobilisation", "Requirements sign-off", "Design sign-off", "Development complete",
  "UAT sign-off", "Go-live", "Final handover",
];

let seq = 0;
export const newDraft = (p: Partial<MilestoneDraft> = {}): MilestoneDraft => ({
  key: `m${(seq += 1)}`, description: "", planned_date: "", amount: "", po_id: "", ...p,
});

/** The first reason a milestone cannot be saved (the server's rule), else null. */
export function milestoneProblem(d: { description: string; amount: string | number }): string | null {
  if (!d.description.trim()) return "Write what the milestone is for";
  if (d.description.trim().length > 512) return "The description is too long";
  const a = num(d.amount);
  if (a === null) return "Enter the amount before GST";
  if (a <= 0) return "The amount must be more than ₹0";
  return null;
}

/** The wizard's list: blank rows are skipped, a half-filled row is a problem. */
export function draftsProblem(rows: MilestoneDraft[]): string | null {
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    if (!r.description.trim() && !r.amount.trim() && !r.planned_date) continue;
    const p = milestoneProblem(r);
    if (p) return `Milestone ${i + 1}: ${p.charAt(0).toLowerCase()}${p.slice(1)}`;
  }
  return null;
}

export const filledDrafts = (rows: MilestoneDraft[]) =>
  rows.filter((r) => r.description.trim() || r.amount.trim() || r.planned_date);

export const draftsTotal = (rows: MilestoneDraft[]) =>
  round2(rows.reduce((a, r) => a + (num(r.amount) ?? 0), 0));

/** Quick fill: a contract value split equally (n parts) or by "30, 40, 30" %. */
export function splitContract(total: number, how: string, names?: string[]): MilestoneDraft[] | null {
  if (!(total > 0)) return null;
  const trimmed = how.trim();
  let amounts: number[];
  if (/^\d+$/.test(trimmed)) {
    const n = Number(trimmed);
    if (n < 1 || n > 24) return null;
    amounts = splitEven(total, n);
  } else {
    const pcts = parsePercents(trimmed);
    if (!pcts) return null;
    const raw = pcts.map((p) => round2((total * p) / 100));
    const diff = round2(total - raw.reduce((a, b) => a + b, 0));
    raw[raw.length - 1] = round2(raw[raw.length - 1] + diff);
    amounts = raw;
  }
  return amounts.map((a, i) => newDraft({
    description: names?.[i] || `Milestone ${i + 1}`, amount: a.toFixed(2),
  }));
}

/** GST preview at the PO slab (the server decides CGST + SGST or IGST). */
export function gstPreview(amount: number, slab: number | null, roundOff: boolean): { gst: number; grand: number } {
  const rate = slab ?? 18;
  const gst = round2((amount * rate) / 100);
  const grand = roundOff ? Math.round(amount + gst) : round2(amount + gst);
  return { gst, grand };
}

/** The first reason the milestone's invoice cannot be generated, else null. */
export function milestoneInvoiceProblem(o: {
  number: string; numberTaken: boolean; date: string; dueDate?: string; po: PoOption | null; amount: number;
}): string | null {
  if (!o.number.trim()) return "Type the invoice number";
  if (o.numberTaken) return "This invoice number is already present in the tool";
  if (!o.date) return "Pick the invoice date";
  if (o.dueDate && o.dueDate < o.date) return "The due date cannot be before the invoice date";
  if (!o.po) return "Pick the purchase order it draws from";
  if (o.po.status !== "Active") return `PO ${o.po.po_number} is not active`;
  if (o.amount > o.po.balance + 0.001) {
    return `PO ${o.po.po_number} has ${rupees(o.po.balance)} left — this milestone is ${rupees(o.amount)}`;
  }
  return null;
}

export const poLine = (p: PoOption) =>
  `${p.po_number} · ${rupees(p.balance)} left${p.expired ? " · expired" : ""}${p.linked ? "" : " · other PO"}`;
