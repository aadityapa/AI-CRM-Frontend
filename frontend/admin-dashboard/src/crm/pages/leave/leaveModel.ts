/**
 * Company leave — the shapes the leave pages read and the PURE helpers they share
 * (11 Dec 2026). Server: B-V2 `services/company_leave.py`, `routers/crm/leave_desk.py`.
 */

export type LeaveCard = {
  leave_type_id: number;
  name: string;
  unlimited: boolean;
  is_paid: boolean;
  allow_half_day: boolean;
  credit_frequency: string;
  credit_amount: number | null;
  max_per_month: number | null;
  year_end: string;
  carry_max: number | null;
  accrued: number;
  carried: number;
  taken: number;
  pending: number;
  balance: number;
  available: number | null;
  this_month: number;
  month_left: number | null;
  note?: string | null;
};

export type Stage = { key: string; label: string; waiting_for: string | null };

export type LeaveApp = {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_code?: string | null;
  leave_type_id: number;
  leave_type_name: string;
  leave_period_type: string;
  half_day_part?: string | null;
  from_date: string;
  to_date: string;
  days: number | null;
  reason?: string | null;
  status: string;
  is_paid?: boolean | null;
  project_id?: number | null;
  applied_at?: string | null;
  approval_mode: string;
  rm?: { id: number; name: string } | null;
  rm_decision?: string | null;
  rm_note?: string | null;
  rm_decided_at?: string | null;
  rm_decided_by_name?: string | null;
  hr_decision?: string | null;
  hr_note?: string | null;
  hr_decided_at?: string | null;
  hr_decided_by_name?: string | null;
  rejection_reason?: string | null;
  stage: Stage;
  can?: { rm: boolean; hr: boolean; reason: string | null };
};

export type LeaveSummary = {
  policy: { id: number; name: string; description?: string | null; approval_mode: string; approval_words: string } | null;
  cards: LeaveCard[];
  year: number;
  holidays: { date: string; name: string; optional: boolean; kind?: string }[];
  office?: string | null;
  reporting_manager: { id: number; name: string } | null;
  count_weekends: boolean;
  applications?: LeaveApp[];
  project_leave?: { project_employee_id: number; project_id: number; project_name: string;
    types: { leave_type_id: number; name: string; balance: number }[] }[];
  is_manager?: boolean;
  employee?: { id: number; name: string; code?: string | null };
  ledger?: { id: number; leave_type_name: string; kind: string; amount: number | null; balance_after: number | null; note: string | null; at: string | null }[];
};

export type Period = "Full_Day" | "Half_Day" | "Multi_Day";

/* ------------------------------------------------------------------ pure */

const pad = (n: number) => String(n).padStart(2, "0");
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };

/** Days one request takes, by month — the server's `days_by_month` twin (weekends and
 * company holidays not counted unless the policy counts weekends; a half day = 0.5). */
export function daysByMonth(from: string, to: string | null, period: Period,
  opts: { countWeekends?: boolean; holidays?: Set<string> } = {}): Record<string, number> {
  const out: Record<string, number> = {};
  if (!from) return out;
  const end = period === "Multi_Day" ? (to || from) : from;
  const a = parseIso(from);
  const b = parseIso(end);
  if (b < a) return out;
  for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
    const wd = d.getDay();
    if (!opts.countWeekends && (wd === 0 || wd === 6)) continue;
    const key = isoOf(d);
    if (opts.holidays?.has(key)) continue;
    const mk = key.slice(0, 7);
    out[mk] = (out[mk] || 0) + (period === "Half_Day" ? 0.5 : 1);
  }
  return out;
}

export const sumDays = (m: Record<string, number>) => Object.values(m).reduce((s, v) => s + v, 0);

/** What the request does to this balance, or why it cannot go — mirrors the server. */
export function applyCheck(card: LeaveCard | undefined, byMonth: Record<string, number>, thisMonthKey: string): {
  problem: string | null; after: number | null;
} {
  if (!card) return { problem: "Pick a leave type", after: null };
  const days = sumDays(byMonth);
  if (days <= 0) return { problem: "Those days are weekends or holidays — no leave needed", after: null };
  if (card.max_per_month != null) {
    for (const [mk, v] of Object.entries(byMonth)) {
      const used = mk === thisMonthKey ? card.this_month : 0;
      if (used + v > card.max_per_month + 1e-9) {
        return { problem: `${card.name} is limited to ${fmtDays(card.max_per_month)} a month`
          + (used ? ` — ${fmtDays(used)} already applied or taken this month` : ""), after: null };
      }
    }
  }
  if (card.unlimited) return { problem: null, after: null };
  const avail = card.available ?? 0;
  if (days > avail + 1e-9) return { problem: `Only ${fmtDays(avail)} of ${card.name} available`, after: null };
  return { problem: null, after: avail - days };
}

export function fmtDays(v: number | null | undefined): string {
  const n = Number(v) || 0;
  const s = Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, "");
  return `${s} day${n === 1 ? "" : "s"}`;
}

/** The trainees' no-limit, unpaid leave is called "Unapproved Absence" and shown in red
 * so people think before applying (user ask, 11 Dec 2026). A database that still has the
 * old name "Additional Leaves" (before B-V2 migration 0177) is shown with the new one. */
export const ABSENCE_NAME = "Unapproved Absence";
export function leaveLabel(name: string | null | undefined): string {
  const n = (name || "").trim();
  return /^additional leaves?$/i.test(n) ? ABSENCE_NAME : n;
}
export const isAbsence = (name: string | null | undefined) => leaveLabel(name).toLowerCase() === ABSENCE_NAME.toLowerCase();
/** Red text for the absence type's name, nothing for any other type. */
export const absenceText = (name: string | null | undefined) => (isAbsence(name) ? "text-rose-600 dark:text-rose-400" : "");

/** "1 credited each month · at most 1 a month · lapses 31 Dec" */
export function ruleWords(c: Pick<LeaveCard, "unlimited" | "credit_frequency" | "credit_amount" | "max_per_month" | "year_end" | "carry_max" | "is_paid">): string {
  if (c.unlimited) return `No limit · ${c.is_paid ? "paid" : "unpaid"}`;
  const parts: string[] = [];
  const amt = c.credit_amount || 0;
  if (c.credit_frequency === "monthly") parts.push(`${amt} credited each month`);
  else if (c.credit_frequency === "quarterly") parts.push(`${amt} credited each quarter`);
  else if (c.credit_frequency === "yearly") parts.push(`${amt} credited each January`);
  else parts.push("Given by HR");
  if (c.max_per_month != null) parts.push(`at most ${c.max_per_month} a month`);
  if (c.year_end === "lapse") parts.push("lapses 31 Dec");
  else if (c.year_end === "carry_all") parts.push("carries forward");
  else parts.push(`up to ${c.carry_max ?? 0} carry forward`);
  return parts.join(" · ");
}

export function whenText(a: Pick<LeaveApp, "from_date" | "to_date" | "leave_period_type" | "half_day_part">): string {
  const f = parseIso(a.from_date);
  const t = parseIso(a.to_date);
  const day = (d: Date, year = true) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) });
  let s = a.from_date === a.to_date ? day(f) : `${day(f, f.getFullYear() !== t.getFullYear())} – ${day(t)}`;
  if (a.leave_period_type === "Half_Day") s += a.half_day_part === "Second_Half" ? " · 2nd half" : a.half_day_part === "First_Half" ? " · 1st half" : " · half day";
  return s;
}

export const STATUS_LOOK: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  Approved: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  Rejected: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  Cancelled: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

/** Can the applicant still cancel it? A pending one, or an approved one not started. */
export function canCancel(a: Pick<LeaveApp, "status" | "from_date">, todayIso: string): boolean {
  return a.status === "Pending" || (a.status === "Approved" && a.from_date > todayIso);
}

export const TARGET_KIND_LABEL: Record<string, string> = {
  trainee: "Every trainee", employment_type: "Employment type", designation: "Designation",
  department: "Department", employee: "Employee",
};
