/** Timesheets — list (filters + create) and detail entry page ("Tab 9: TimeSheet"):
 * header info card, daily entries grid with server-computed billables, collapsible
 * invoice-preview section (Finance/Admin can generate the invoice), summary rollup,
 * submit/approve/reject workflow. */
import { isSheetForeign, setSheetCurrency, sheetCurrency, sheetMoney } from "../lib/sheetCurrency";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, Bell, BellRing, CalendarDays, CalendarClock, Check, ChevronDown, Clock, FilePlus2, RefreshCw, History, MessageSquare, Plus, Receipt, Save, Send, ShieldCheck, Undo2, Upload, X } from "lucide-react";
import { HERO_BTN, HERO_BTN_SOLID, PageHeader } from "../components/PageHeader";
import { crmDelete, crmGet, crmPatch, crmPost, crmPut, qs } from "../api";
import type { Meta } from "../api";
import { useHasRole, useMe } from "../CrmApp";
import { crmTabVisibleFromMe, useCanAct, useCanApprove, useSubTabs } from "../useAccess";
import { PayrollPage } from "./Payroll";
import { MyLeavePage } from "./MyLeave";
import { LeaveApplicationsPage } from "./LeaveApplications";
import { CrmLink, crmNavigate, useCrmParams } from "../routerHooks";
import { DataTable } from "../components/DataTable";
import type { Column } from "../components/DataTable";
import { CustomerGroupedList, ViewToggle, useGroupView } from "../components/CustomerGroupedList";
import { fetchAllMaster } from "../lib/fetchAllMaster";
import { RowActions, afterListDelete } from "../components/RowActions";
import { FileLink, FileUploadButton } from "../components/FileUpload";
import {
  ActionError, ConfirmModal, ErrorBox, Field, Modal, Spinner, StatusBadge,
  btnDanger, btnPrimary, btnSecondary, inputCls, useToast,
} from "../components/ui";
import { TeachingEmpty } from "../components/TeachingEmpty";
import { SectionHeaderBanner, WizardField, InfoChip } from "../components/wizard";
import { applyHoursAttendanceRule } from "../lib/timesheetAttendance";
import { fmtDateTime12 } from "../../lib/datetime";
import {
  InvoiceFormatPicker, PROFORMA_COLOR, RoundOffToggle, RoundPerDayToggle, normalizeFormat, roundPerDay,
} from "../components/invoice/ProformaActions";
import type { InvoiceFormat } from "../components/invoice/types";
import { BILLING_UNITS, unitWord } from "../lib/billingUnits";
import { toDateKey } from "../lib/calendarDates";
import { usePageTab } from "../lib/pageState";
import { PoPicker, type PoOption } from "../components/PoPicker";
import {
  TimesheetHero, TsIdentityCell, TsInvoiceCell, TsMiniRail, TsSectionHead, TsStatusPills, TsTabStrip,
  TS_TOOL_BTN, type TsBilling,
} from "./timesheets/TimesheetChrome";
import {
  SplitAcrossPos, dateProblems, fillByDates, fillToBalances, fmtShort, newSplitRow, partAmount,
  splitByQty, splitProblems, type SplitBy, type SplitDays,
  type BillingProgress, type SplitRow,
} from "../components/invoice/SplitAcrossPos";
import { DecisionDialog, DialogActions, DialogFailure, DialogHero, DialogSection, ReasonBox, WhatHappens, useCtrlEnter } from "../components/dialogKit";
import { REOPEN_SPEC } from "./dashboard/ReturnedProformasPanel";
import { TimesheetPeriodModal, fmtDay as fmtPeriodDay, type ApplyPeriodOptions } from "../components/TimesheetPeriodModal";
import { WorkMonth, monthName, periodText } from "../components/WorkMonth";
import { PaymentBreakdownModal, type BreakdownSheet } from "../components/PaymentBreakdownModal";

/** The sheet's invoice as every timesheet payload prints it (B-V2 `services.timesheets.invoice_ref`). */
type InvoiceRef = {
  id: number; invoice_number: string; payment_status: string;
  kind?: "Proforma" | "Tax"; returned_at?: string | null; returned_reason?: string | null;
  /** Split across POs (0141): part number, its hours / days, its PO and amounts. */
  split_no?: number | null; split_qty?: number | null; po_id?: number | null;
  po_number?: string | null; sub_total?: number | null; grand_total?: number | null;
  /** 0142 — the days a part bills when the sheet was split by dates. */
  split_start?: string | null; split_end?: string | null;
};

/** Local single-screen shell — applies the shared New Opportunity wizard look
 * (theme-aware body + SectionHeaderBanner) inside the existing Modal.
 * Visual-only wrapper: no field, state, or submit logic lives here. */
function WizFormShell({
  title, subtitle, icon, children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="crm-wizard wiz-noise min-h-full w-full bg-[color:var(--wiz-bg)] px-4 py-6 sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-3xl">
        <SectionHeaderBanner title={title} description={subtitle} icon={icon} />
        {children}
      </div>
    </div>
  );
}

/* Shared footer container for the reskinned single-screen dialogs. */
const wizFooterRow = "mt-6 flex items-center gap-3 border-t border-[color:var(--wiz-border)] pt-5";

/* ------------------------------------------------------------ types & consts */

type Timesheet = {
  /** "May 2026" + the window of a cross-month sheet (20 Oct 2026). */
  month_label?: string | null;
  period_label?: string | null;
  id: number;
  project_id: number;
  employee_id: number;
  month: number;
  year: number;
  status: string;
  employee_name?: string | null;
  project_name?: string | null;
  customer_id?: number | null;
  customer_name?: string | null;
  rejection_reason: string | null;
  submitted_at: string | null;
  approved_by: number | null;
  approved_at: string | null;
  file_attachment_url: string | null;
  /** List rows (20 Oct 2026): the sheet's document and, when split across POs, its parts. */
  invoice?: InvoiceRef | null;
  billing?: TsBilling;
};

type Entry = {
  id?: number;
  entry_date: string;
  day_of_week: string | null;
  day_type?: string | null;
  is_working: boolean;
  hours_worked: number | null;
  attendance_status: string | null;
  leave_type: string | null;
  leave_period: string | null;
  leave_reason?: string | null;
  location: string | null;
  billable_hours: number | null;
  billable_days: number | null;
  billable_day?: number | null;
  view_flag?: boolean;
  entry_project_id?: number | null;
};

type BillingPolicy = {
  week_off_billable: boolean;
  leave_billable: boolean;
  holidays_billable: boolean;
  comp_off_billable: boolean;
  comp_off_covers_lop?: boolean;
  min_hours_full_day: number;
  min_hours_half_day: number;
  /** The customer's working day (project → branch → customer "Normal hours per day"). */
  working_hours_per_day?: number | null;
};

type TimesheetDetail = Timesheet & {
  /** INR | USD — the project's currency (0174). */
  currency?: string | null;
  /** Linked invoice (3 Sep 2026, invoice undo) — null until generated. */
  invoice?: InvoiceRef | null;
  can_reject?: boolean;
  can_generate_invoice?: boolean;
  created_at?: string | null;
  project_title?: string | null;
  customer_id?: number | null;
  customer_name?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
  /** True when opportunity.branch_id points at another customer and was suppressed. */
  branch_unlinked?: boolean;
  branch_link_message?: string | null;
  project_type?: string | null;
  timesheet_period?: string | null;
  period_start_date?: string | null;
  period_end_date?: string | null;
  employee_name?: string | null;
  employee_code?: string | null;
  project_employee_id?: number | null;
  billing_policy?: BillingPolicy | null;
  /** Project-scoped leave-type → billable; same for every employee on the project. */
  leave_billable_by_type?: Record<string, boolean>;
  /** Leave balances by type: PE pool when mapped, else employee yearly balances. */
  leave_balances_by_type?: Record<string, number>;
  /** Max billable hrs/day — sent only when the cap's switch is ON. */
  max_billable_hours_day?: number | null;
  /** The hours a working day starts with — the server's own rule (12 Oct 2026):
   *  the customer's working day, never below the full-day threshold. */
  default_hours_per_day?: number | null;
  holiday_dates?: string[];
  entries: Entry[];
  summary?: Summary | null;
};

type Summary = {
  total_days: number;
  working_days: number;
  comp_off_days: number;
  hours_worked: number;
  total_hours_worked?: number | null;
  billable_hours: number;
  billable_days: number;
  leave_days: number;
  holidays: number;
  present_days: number;
  absent_days: number;
  half_days: number;
  total_week_off?: number | null;
  total_no_of_days_worked?: number | null;
  total_billable_hours?: number | null;
  total_billable_days?: number | null;
  /* The customer's monthly cap (3 Sep 2026): worked_* is before the cap,
     cap_excess_* the part above it, comp_off_from_cap its leave credit. */
  worked_billable_hours?: number | null;
  worked_billable_days?: number | null;
  cap_excess_hours?: number | null;
  cap_excess_days?: number | null;
  comp_off_from_cap?: number | null;
  billable_cap_hours_month?: number | null;
  billable_cap_days_month?: number | null;
  actual_billable_hours?: number | null;
  actual_billable_days?: number | null;
  actual_billable_day?: number | null;
  total_leave_days?: number | null;
  total_leave_billable_days?: number | null;
  loss_of_pay_from_leave?: number | null;
  loss_of_pay_from_absent?: number | null;
  loss_of_pay_from_half_day?: number | null;
  total_loss_of_pay_days?: number | null;
  comp_off_earned?: number | null;
  comp_off_earned_gross?: number | null;
  comp_off_used?: number | null;
  lop_covered_days?: number | null;
  comp_off_billed?: number | null;
  comp_off_billed_hours?: number | null;
  comp_off_credited?: number | null;
  approved_time?: { approved_at: string | null; approver_name: string | null } | null;
  reason_for_rejection?: string | null;
  attachment_url?: string | null;
};

type InvoiceLineItem = {
  s_no: number;
  description: string;
  monthly_cost: number | null;
  total_billed_qty: number;
  rate_per_unit: number;
  leave_billable_days: number;
  comp_off_billable_qty?: number | null;
  /** Leave excess + Absent + unworked Half_Day. Since Aug 2026 this REDUCES a
      Monthly bill: each LOP day deducts one working day's value (rate × lop /
      working-days), and qty becomes the billed fraction so Qty × Rate always
      equals Amount. Hourly/Daily paths were already zero for LOP days. */
  loss_of_pay_days?: number | null;
  /** "Harman rule": LOP day-fractions made up by worked week-off/holiday days
      (credit mode). Net loss_of_pay_days above already excludes these. */
  lop_covered_days?: number | null;
  /** Initial no-billing period (26 Aug 2026): days of this sheet inside the
      employee's free ramp-up window — they bill zero, this says how many. */
  no_billing_days_excluded?: number | null;
  no_billing_until?: string | null;
  /** Rate basis, from the Project Employee record: Hourly|Daily|Monthly|Yearly.
      For Yearly, rate_per_unit is already the monthly equivalent (annual ÷ 12). */
  billing_unit?: string | null;
  working_days_in_period?: number | null;
  hours_per_full_day?: number | null;
  /** Derived: what one day / one hour of this employee costs in THIS period.
      Monthly → rate ÷ working days (same denominator as the LOP deduction). */
  per_day_charge?: number | null;
  per_hour_charge?: number | null;
  /** Server's rate/unit sanity check (25 Sep 2026) — e.g. an hourly rate saved
      "per Month". Plain language; null when the pair looks right. */
  rate_unit_warning?: string | null;
  project_employee_id?: number | null;
  amount: number;
};

/** The server's "this rate looks typed against the wrong unit" note, with a
 * link to where the unit is corrected. Never blocks anything. */
function RateUnitWarning({ line }: { line?: InvoiceLineItem | null }) {
  if (!line?.rate_unit_warning) return null;
  return (
    <div role="alert"
      className="flex items-start gap-2 rounded-control border border-warning bg-warning-soft px-3 py-2 text-xs text-warning">
      <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />
      <span>
        {line.rate_unit_warning}
        {line.project_employee_id != null && (
          <>
            {" "}
            <CrmLink to={`project-employees/${line.project_employee_id}`} className="font-semibold underline">
              Open Commercial Details
            </CrmLink>
          </>
        )}
      </span>
    </div>
  );
}

type InvoicePreview = {
  line_items: InvoiceLineItem[];
  totals: { sub_total: number };
  linked_invoice: InvoiceRef | null;
  can_generate: boolean;
  /** Every Proforma / invoice raised on this sheet — several when it is split across POs (0141). */
  invoices?: InvoiceRef[];
  billing_progress?: BillingProgress | null;
};

/** Editable local row (string inputs for hours). */
type EntryRow = {
  entry_date: string;
  day_of_week: string;
  day_type: string;
  is_working: boolean;
  hours_worked: string;
  attendance_status: string;
  leave_type: string;
  leave_period: string;
  leave_reason: string;
  location: string;
  view_flag: boolean;
  entry_project_id: string;
  billable_hours: number | null;
  billable_days: number | null;
  billable_day: number | null;
};

const MONTHS = ["January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"];
const LOCATIONS: { value: string; label: string }[] = [
  { value: "Onsite", label: "On Site" },
  { value: "Remote", label: "Offshore/Remote" },
];

const round2 = (v: number) => Math.round(v * 100) / 100;
/** Day figure from hours — the SERVER rule (`_days_from_hours`): a full day
 *  at or above the policy's full-day hours, half a day at or above the
 *  half-day hours, else 0. Used to be hours ÷ 8, which showed 1.19 days for a
 *  9.5-hour customer (11 Sep 2026, user report) while the invoice said 1.0. */
const billableDayFromHours = (hours: number, policy?: Pick<BillingPolicy, "min_hours_full_day" | "min_hours_half_day"> | null) => {
  if (!(hours > 0)) return 0;
  const full = Number(policy?.min_hours_full_day || 0) || 8;
  const half = Number(policy?.min_hours_half_day || 0) || full / 2;
  if (hours >= full) return 1;
  if (hours >= half) return 0.5;
  return 0;
};

/** Client-side mirror of server compute_billables (thresholds for both hours and days). */
function computeBillables(
  row: Pick<EntryRow, "day_type" | "is_working" | "hours_worked" | "attendance_status" | "leave_period" | "leave_type">,
  policy: BillingPolicy,
  maxDayHours?: number | null,
  leaveBillableByType?: Record<string, boolean> | null,
  paidLeaveDays?: number | null,
): { billable_hours: number; billable_day: number } {
  let hours = Number(row.hours_worked || 0);
  if (maxDayHours != null && hours > maxDayHours) hours = maxDayHours;
  const att = row.attendance_status;
  const lp = row.leave_period;
  const working = row.day_type === "Working" && row.is_working;

  if (!working && row.day_type !== "Working") {
    // 11 Sep 2026 (mirror server): Holidays/Week Off Billable = the DAY counts
    // in the billed month; hours WORKED on it are billed only when Comp Off
    // Billable is on — otherwise the employee earns comp-off leave.
    if (att === "Holiday") {
      if (hours > 0 && policy.comp_off_billable) {
        return { billable_hours: hours, billable_day: billableDayFromHours(hours, policy) };
      }
      return policy.holidays_billable
        ? {
            billable_hours: policy.min_hours_full_day,
            billable_day: 1,
          }
        : { billable_hours: 0, billable_day: 0 };
    }
    if (hours > 0 && policy.comp_off_billable) {
      return { billable_hours: hours, billable_day: billableDayFromHours(hours, policy) };
    }
    // Pure week-off (0 hours): Week Off Billable bills the day itself, same
    // as Holidays Billable does for an unworked holiday (mirror server) —
    // with both flags on, a 31-day month bills all 31 days.
    if (policy.week_off_billable) {
      return {
        billable_hours: policy.min_hours_full_day,
        billable_day: 1,
      };
    }
    return { billable_hours: 0, billable_day: 0 };
  }
  if (att === "Present") {
    return { billable_hours: hours, billable_day: billableDayFromHours(hours, policy) };
  }
  if (att === "Half_Day") {
    return { billable_hours: hours, billable_day: billableDayFromHours(hours, policy) };
  }
  if (att === "Leave") {
    const typeName = (row.leave_type || "").trim();
    // Half-day leave on a WORKED day (server mirror, 11 Sep 2026): the worked
    // half bills on its own; the leave half follows the leave rules.
    if ((lp === "Half_AM" || lp === "Half_PM") && hours > 0) {
      const workedH = Math.min(hours, policy.min_hours_half_day);
      const workedD = Math.min(billableDayFromHours(hours, policy), 0.5);
      const perTypeH = leaveBillableByType && typeName ? leaveBillableByType[typeName] : undefined;
      const leaveBillable = !/loss.*pay/i.test(typeName)
        && (perTypeH !== undefined ? perTypeH : policy.leave_billable)
        && !(paidLeaveDays != null && paidLeaveDays <= 0);
      return {
        billable_hours: workedH + (leaveBillable ? policy.min_hours_half_day : 0),
        billable_day: workedD + (leaveBillable ? 0.5 : 0),
      };
    }
    if (/loss.*pay/i.test(typeName)) {
      return { billable_hours: 0, billable_day: 0 };
    }
    const perType = leaveBillableByType && typeName
      ? leaveBillableByType[typeName]
      : undefined;
    const isLeaveBillable = perType !== undefined ? perType : policy.leave_billable;
    if (!isLeaveBillable) {
      return { billable_hours: 0, billable_day: 0 };
    }
    // Bill only the paid portion when LOP split is known.
    if (paidLeaveDays != null) {
      if (paidLeaveDays <= 0) return { billable_hours: 0, billable_day: 0 };
      const half = paidLeaveDays <= 0.5;
      const bh = half ? policy.min_hours_half_day : policy.min_hours_full_day;
      return { billable_hours: bh, billable_day: billableDayFromHours(bh, policy) };
    }
    const half = lp === "Half_AM" || lp === "Half_PM";
    const bh = half ? policy.min_hours_half_day : policy.min_hours_full_day;
    return { billable_hours: bh, billable_day: billableDayFromHours(bh, policy) };
  }
  if (att === "Holiday") {
    if (hours > 0 && policy.comp_off_billable) {
      return { billable_hours: hours, billable_day: billableDayFromHours(hours, policy) };
    }
    return policy.holidays_billable
      ? {
          billable_hours: policy.min_hours_full_day,
          billable_day: 1,
        }
      : { billable_hours: 0, billable_day: 0 };
  }
  return { billable_hours: 0, billable_day: 0 };
}

/** Live mirror of server comp_off_earned / comp_off_billed (day fractions). */
function liveCompOffDayFraction(
  entries: EntryRow[],
  policy: BillingPolicy,
  mode: "earned" | "billed",
): number {
  return round2(entries.reduce((s, e) => {
    const hours = Number(e.hours_worked || 0);
    if (hours <= 0) return s;
    const isHoliday = e.day_type === "Holiday" || e.attendance_status === "Holiday";
    const isWeekOff = e.day_type === "Week_Off" || e.attendance_status === "Week_Off";
    if (!isHoliday && !isWeekOff) return s;
    // 11 Sep 2026: only Comp Off Billable bills worked weekend/holiday hours.
    const billed = !!policy.comp_off_billable;
    if (mode === "billed" ? !billed : billed) return s;
    if (hours >= policy.min_hours_full_day) return s + 1;
    if (hours >= policy.min_hours_half_day) return s + 0.5;
    return s;
  }, 0));
}

const isCompOffName = (name: string) => /comp.*off/i.test(name || "");
const isLopName = (name: string) => /loss.*pay/i.test(name || "");

/** Per-row paid vs LOP split mirroring server classify_timesheet_leave_paid_vs_lop. */
function classifyLeavePaidVsLop(
  entries: EntryRow[],
  leaveBalances: Record<string, number>,
): { paidDays: number[]; lopDays: number[]; totalLop: number } {
  const runningUsed: Record<string, number> = {};
  const paidDays: number[] = [];
  const lopDays: number[] = [];
  let totalLop = 0;
  entries.forEach((e) => {
    if (e.attendance_status !== "Leave" || !e.leave_type) {
      paidDays.push(0);
      lopDays.push(0);
      return;
    }
    const half = e.leave_period === "Half_AM" || e.leave_period === "Half_PM";
    const req = half ? 0.5 : 1;
    const name = e.leave_type;
    if (isLopName(name)) {
      paidDays.push(0);
      lopDays.push(req);
      totalLop += req;
      return;
    }
    // Comp-Off capped like other paid types (no overdraft → excess is LOP).
    // Match balances case-insensitively (server LeavePolicyType names).
    const balKey = Object.keys(leaveBalances).find((k) => k.toLowerCase() === name.toLowerCase()) || name;
    const avail = Math.max(Number(leaveBalances[balKey] ?? 0), 0);
    const usedKey = balKey;
    const used = runningUsed[usedKey] || 0;
    const remaining = Math.max(avail - used, 0);
    const paid = Math.min(req, remaining);
    const lop = round2(req - paid);
    paidDays.push(paid);
    lopDays.push(lop);
    totalLop += lop;
    runningUsed[usedKey] = used + paid;
  });
  return { paidDays, lopDays, totalLop: round2(totalLop) };
}

const dayTypeLabel = (v: string) => {
  if (v === "Week_Off") return "Week Off";
  if (v === "Holiday") return "Holiday";
  return "Working";
};

const fmtPeriod = (start?: string | null, end?: string | null) => {
  if (!start || !end) return "—";
  const s = new Date(`${start}T00:00:00`).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  const e = new Date(`${end}T00:00:00`).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
  return `${s} to ${e}`;
};

const tsStatusLabel = (status?: string | null) => {
  switch (status) {
    case "Draft": return "Pending for Submission";
    case "Submitted": return "Pending for Approval";
    case "Approved": return "Approved";
    case "Rejected": return "Rejected";
    case "Due": return "Due";
    default: return status ? String(status).replace(/_/g, " ") : "—";
  }
};
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString() : "—");
const pretty = (s?: string | null) => (s ? String(s).replace(/_/g, " ") : "—");
const leavePeriodLabel = (p?: string | null) => {
  if (!p) return "—";
  if (p === "Half_AM") return "Half AM";
  if (p === "Half_PM") return "Half PM";
  if (p === "Full") return "Full Day";
  return pretty(p);
};
const weekday = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, { weekday: "long" });
const entryDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString();
/** Money in the open sheet's currency — $ on a dollar project (5 Dec 2026). */
const inr = (v?: number | null) => sheetMoney(v);
const num = (v?: number | null): React.ReactNode => (v ?? "—");
/* Mirrors the shared :focus-visible ring used across CRM UI primitives. */
const focusRing = "focus-visible:outline-none focus-visible:shadow-focus-ring";

/* ================================================================ LIST PAGE */

/** Read CRM list-filter query params set by crmUrl / crmNavigate("path?…"). */
function readListFilter(name: string): string {
  try {
    return new URLSearchParams(window.location.search).get(name) || "";
  } catch {
    return "";
  }
}

type ReportRow = {
  id?: number;
  timesheet_id?: number | null;
  project_employee_id?: number | null;
  project_id: number;
  employee_id: number;
  month: number;
  year: number;
  status?: string;
  status_label?: string;
  project_title?: string | null;
  project_type?: string | null;
  customer_name?: string | null;
  project_employee_name?: string | null;
  period_start?: string | null;
  period_end?: string | null;
  period_start_date?: string | null;
  period_end_date?: string | null;
  timesheet_period?: string | null;
  /** "May 2026" and, for a cross-month sheet, "21 Apr – 30 May 2026" (20 Oct 2026). */
  month_label?: string | null;
  period_label?: string | null;
  date?: string | null;
  created_at?: string | null;
  actual_billable_hours?: number | null;
  actual_billable_day?: number | null;
  total_hours_worked?: number | null;
  total_leave_billable_days?: number | null;
  total_leave_days?: number | null;
  reason_for_rejection?: string | null;
  rejection_reason?: string | null;
  can_generate_invoice?: boolean;
  invoice?: InvoiceRef | null;
  attachments?: AttachmentRow[];
};

type AttachmentRow = {
  id: number | null;
  file_url: string;
  file_name?: string | null;
};

const REPORT_TABS = [
  { key: "due", label: "Timesheet Due" },
  { key: "submission", label: "Submit for Approval" },
  { key: "approvals", label: "Timesheet Approvals" },
  { key: "all", label: "All Timesheets" },
  // Payroll, My Leave and Leave Applications live INSIDE Timesheets since
  // Aug 2026 (no standalone sidebar pages) — this page is the attendance hub.
  // Payroll: Admin/HR/Finance. My Leave: every CRM role (incl. TA, who sees
  // ONLY this tab). Leave Applications: Admin/HR.
  { key: "payroll", label: "Payroll" },
  { key: "myleave", label: "My Leave" },
  { key: "leaveApps", label: "Leave Applications" },
] as const;

type ReportTab = typeof REPORT_TABS[number]["key"];

/** `embedded` — rendered as a tab of the Projects hub: the hub already carries
 *  the page header, so the tabs and actions sit in a compact row instead. */
export function TimesheetsListPage({ embedded = false }: { embedded?: boolean } = {}) {
  /* Sales fills and submits the sheets (23 Sep 2026 flow), so the working
     tabs (Due · Submit for Approval) include them for untemplated users too. */
  const isStaff = useCanAct("timesheets", "edit", useHasRole("HR", "Finance", "RMG", "Sales", "Sales_Head"));
  /* The approver (GM) needs the Approvals tab whatever their tab grants —
     `me.approvals` is the one answer (25 Sep 2026). Both hooks always run. */
  const mayApproveTs = useCanApprove("timesheet.approve");
  const mayRaiseProforma = useCanApprove("timesheet.generate_invoice");
  const isApprover = mayApproveTs || mayRaiseProforma;
  // Inner tabs mirror their old sidebar entries' gating (roles + Access
  // Templates), so nobody gains or loses access in the move (Aug 2026):
  //  - core timesheet tabs: the page's original roles (TA never had them)
  //  - Payroll: Admin/HR/Finance   - My Leave: every CRM role
  //  - Leave Applications: Admin/HR
  const me = useMe();
  const tsRoleOk = useCanAct("timesheets", "view", useHasRole("HR", "Finance", "RMG", "Sales", "Sales_Head"))
    || isApprover;
  const payrollRoleOk = useCanAct("payroll", "view", useHasRole("HR", "Finance"));
  const myLeaveRoleOk = useCanAct("my-leave", "view", useHasRole("Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"));
  const leaveAppsRoleOk = useCanAct("leave-applications", "view", useHasRole("HR"));
  const showPayroll = crmTabVisibleFromMe(me, "payroll", payrollRoleOk, false);
  const showMyLeave = crmTabVisibleFromMe(me, "my-leave", myLeaveRoleOk, false);
  const showLeaveApps = crmTabVisibleFromMe(me, "leave-applications", leaveAppsRoleOk, false);
  const canManage = useCanAct("timesheets", "edit", useHasRole("HR", "Finance", "RMG", "Sales", "Sales_Head"));
  // Force delete (also removes the linked invoice) — Sales/Sales_Head/RMG + Admin/CEO.
  const canForceDelete = useCanAct("timesheets", "create", useHasRole("Sales", "Sales_Head", "RMG", "Admin", "CEO"));
  const tsSub = useSubTabs("timesheets");
  const [tab, setTab] = usePageTab<ReportTab>("tab",
    isStaff ? "due" : isApprover ? "approvals" : tsRoleOk ? "all" : "myleave");
  const [rows, setRows] = useState<Timesheet[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [page, setPage] = useState(1);
  const [projectId, setProjectId] = useState(() => readListFilter("project_id"));
  const [employeeId, setEmployeeId] = useState(() => readListFilter("employee_id"));
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [prefill, setPrefill] = useState<{
    project_id?: number; employee_id?: number; project_employee_id?: number;
    month?: number; year?: number;
  } | null>(null);
  const [toast, showToast] = useToast();

  // Customer-wise view (14 Sep 2026, like Purchase Orders): fetch every page
  // of the current filters so each customer's section is complete.
  const [view, setView] = useGroupView();
  /** Status pill counts (20 Oct 2026): over every filter except the status. */
  const [statusCounts, setStatusCounts] = useState<Record<string, number> | null>(null);
  const load = useCallback(async () => {
    if (tab !== "all") return;
    setLoading(true);
    setError("");
    try {
      const params = { project_id: projectId, employee_id: employeeId, month, year, status };
      if (view === "customer") {
        const all = await fetchAllMaster<Timesheet>("/api/timesheets", params);
        setRows(all);
        setMeta(undefined);
        // Every page was fetched: with no status chosen the rows ARE the counts;
        // with one chosen, the pills keep the last full picture.
        if (!status) {
          const c: Record<string, number> = {};
          all.forEach((r) => { c[r.status] = (c[r.status] || 0) + 1; });
          setStatusCounts(c);
        }
      } else {
        const res = await crmGet<Timesheet[]>(`/api/timesheets${qs({ ...params, page, limit: 20 })}`);
        setRows(res.data || []);
        setMeta(res.meta);
        const c = (res.meta as any)?.status_counts;
        if (c) setStatusCounts(c);
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load timesheets");
    } finally {
      setLoading(false);
    }
  }, [projectId, employeeId, month, year, status, page, tab, view]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    crmGet<any[]>("/api/projects?limit=100").then((r) => setProjects(r.data || [])).catch(() => {});
    /* ALL employees, paged at the server's 100-cap (31 Aug 2026): one page
       left everyone past #100 out of the filter dropdown and the name map. */
    import("../lib/fetchAllMaster").then(({ fetchAllMaster }) =>
      fetchAllMaster<any>("/api/employees").then(setEmployees)).catch(() => {});
  }, []);

  const projectName = useMemo(() => {
    const m = new Map<number, string>();
    projects.forEach((p) => m.set(p.id, p.name));
    return (id: number) => m.get(id) || `#${id}`;
  }, [projects]);
  const employeeName = useMemo(() => {
    const m = new Map<number, string>();
    employees.forEach((e) => m.set(e.id, e.full_name || `${e.first_name || ""} ${e.last_name || ""}`.trim()));
    return (id: number) => m.get(id) || `#${id}`;
  }, [employees]);

  /* Redesigned 20 Oct 2026: who + where in one cell, the month, where the
     sheet stands on its road, the invoice (or the parts of a split one), and
     the two dates as one timeline. Server-sent names first (31 Aug 2026): the
     client map came from /api/employees clamped at 100 rows. */
  const columns: Column<Timesheet>[] = [
    { key: "employee", label: "Employee · project", render: (r) => (
      <TsIdentityCell employee={(r as any).employee_name || employeeName(r.employee_id)}
        project={(r as any).project_name || projectName(r.project_id)}
        customer={view === "customer" ? null : r.customer_name} />
    ) },
    { key: "period", label: "Month", render: (r) => <WorkMonth label={r.month_label || `${MONTHS[(r.month || 1) - 1]} ${r.year ?? ""}`} period={r.period_label} /> },
    { key: "status", label: "Where it stands", render: (r) => (
      <span className="inline-flex flex-col gap-1">
        <StatusBadge status={r.status} label={tsStatusLabel(r.status)} />
        <TsMiniRail status={r.status} invoice={r.invoice} />
      </span>
    ) },
    { key: "invoice", label: "Invoice", render: (r) => <TsInvoiceCell invoice={r.invoice} billing={r.billing} status={r.status} /> },
    { key: "timeline", label: "Submitted · approved", render: (r) => (
      <span className="inline-flex flex-col text-xs">
        <span className="text-secondary">{r.submitted_at ? `Submitted ${fmtDate(r.submitted_at)}` : <span className="text-muted">Not submitted</span>}</span>
        {r.approved_at && <span className="text-success">Approved {fmtDate(r.approved_at)}</span>}
      </span>
    ) },
  ];

  const openNew = (p?: {
    project_id?: number; employee_id?: number; project_employee_id?: number;
    month?: number; year?: number;
  }) => {
    setPrefill(p || null);
    setShowNew(true);
  };

  const visibleTabs = REPORT_TABS.filter((t) => {
    if (t.key === "payroll") return showPayroll;
    if (t.key === "myleave") return showMyLeave;
    if (t.key === "leaveApps") return showLeaveApps;
    // The four timesheet lists are sub-tabs a template can switch off or on
    // (22 Oct 2026); Payroll / My Leave / Leave Applications have their own tabs.
    if (t.key === "all") return tsSub.allowed("all", tsRoleOk);
    if (t.key === "approvals") return tsSub.allowed("approvals", tsRoleOk && (isStaff || isApprover));
    return tsSub.allowed(t.key, tsRoleOk && isStaff); // due / submission
  });
  // If the current tab is not visible for this user (e.g. an Access Template
  // hides it), snap to the first tab they CAN see instead of a blank page.
  useEffect(() => {
    if (visibleTabs.length && !visibleTabs.some((t) => t.key === tab)) {
      setTab(visibleTabs[0].key, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, visibleTabs.map((t) => t.key).join(",")]);

  return (
    <div className="space-y-4">
      {(() => {
        const tabStrip = visibleTabs.length > 1 ? (
          <TsTabStrip tabs={visibleTabs} active={tab} onChange={(k) => setTab(k as ReportTab)} />
        ) : null;
        if (embedded) {
          return (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {tabStrip ?? <span />}
              <div className="flex flex-wrap items-center gap-2">
                {canManage && (
                  <button className={btnSecondary} onClick={() => setShowImport(true)}
                    title="Excel is read into the grid; a PDF or any other file is attached to the month's sheet">
                    Import / Upload
                  </button>
                )}
                {canManage && (
                  <button className={btnPrimary} onClick={() => openNew()}>
                    <Plus size={15} /> New Timesheet
                  </button>
                )}
              </div>
            </div>
          );
        }
        return (
          <PageHeader
            icon={CalendarClock}
            accent="ocean"
            eyebrow="Attendance"
            title="Timesheets"
            subtitle="Fill and submit the month's sheets, approve them, raise the Proforma — and the leave and payroll that hang off them."
            stats={tab === "all" && meta ? [{ label: meta.total === 1 ? "timesheet" : "timesheets", value: meta.total }] : undefined}
            actions={canManage ? (
              <>
                <button className={HERO_BTN} onClick={() => setShowImport(true)}
                  title="Excel is read into the grid; a PDF or any other file is attached to the month's sheet">
                  <Upload size={15} /> Import / Upload
                </button>
                <button className={HERO_BTN_SOLID} onClick={() => openNew()}>
                  <Plus size={15} /> New Timesheet
                </button>
              </>
            ) : undefined}
          >
            {tabStrip}
          </PageHeader>
        );
      })()}

      {tab === "due" && isStaff && (
        <TimesheetDueReport showToast={showToast} onAdd={(r) => openNew({
          project_id: r.project_id,
          employee_id: r.employee_id,
          project_employee_id: r.project_employee_id ?? undefined,
          month: r.month,
          year: r.year,
        })} />
      )}
      {tab === "submission" && isStaff && (
        <SubmitForApprovalReport showToast={showToast} />
      )}
      {tab === "approvals" && (isStaff || isApprover) && (
        <TimesheetApprovalsReport showToast={showToast} />
      )}
      {tab === "payroll" && showPayroll && <PayrollPage embedded />}
      {tab === "myleave" && showMyLeave && <MyLeavePage embedded />}
      {tab === "leaveApps" && showLeaveApps && <LeaveApplicationsPage embedded />}
      {tab === "all" && (
        <>
          {isStaff && <TimesheetDuePanel showToast={showToast} />}
          {/* Status as pills with counts (20 Oct 2026) — the status select is gone. */}
          <TsStatusPills value={status} onChange={(v) => { setStatus(v); setPage(1); }} counts={statusCounts} />
          {error ? (
            <ErrorBox error={error} onRetry={load} />
          ) : view === "customer" ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select className={`${inputCls} !w-44`} value={projectId} onChange={(e) => setProjectId(e.target.value)} aria-label="Project">
                  <option value="">All projects</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select className={`${inputCls} !w-44`} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} aria-label="Employee">
                  <option value="">All employees</option>
                  {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name || `#${e.id}`}</option>)}
                </select>
                <select className={`${inputCls} !w-36`} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month">
                  <option value="">All months</option>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <input type="number" placeholder="Year" className={`${inputCls} !w-28`} value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" />
                <ViewToggle view={view} onChange={setView} />
                <span className="ml-auto text-xs text-muted">{rows.length} timesheet{rows.length === 1 ? "" : "s"}</span>
              </div>
              <CustomerGroupedList<Timesheet>
                rows={rows}
                loading={loading}
                columns={columns}
                customerId={(r) => r.customer_id}
                customerName={(r) => r.customer_name}
                noun="timesheet"
                summary={(rs) => (
                  <>
                    <span>Pending approval <span className="font-semibold text-primary tnum">{rs.filter((r) => r.status === "Submitted").length}</span></span>
                    <span>Approved <span className="font-semibold text-primary tnum">{rs.filter((r) => r.status === "Approved").length}</span></span>
                    <span>Draft <span className="font-semibold text-primary tnum">{rs.filter((r) => r.status === "Draft").length}</span></span>
                  </>
                )}
                onRowClick={(r) => crmNavigate(`timesheets/${r.id}`)} rowHref={(r: any) => `timesheets/${r.id}`}
                rowKey={(r) => r.id}
                empty={<TeachingEmpty page="timesheets" />}
                rowActions={canManage ? (r) => (
                  <RowActions
                    entity="timesheet"
                    itemLabel={`${projectName(r.project_id)} · ${MONTHS[(r.month || 1) - 1]} ${r.year}`}
                    onView={() => crmNavigate(`timesheets/${r.id}`)}
                    onEdit={() => crmNavigate(`timesheets/${r.id}`)}
                    deleteUrl={`/api/timesheets/${r.id}`}
                    onDeleted={() => afterListDelete(r.id, setRows, load)}
                    notify={showToast}
                    canEdit
                    canDelete
                  colored />
                ) : undefined}
              />
            </div>
          ) : (
            <DataTable<Timesheet>
              columns={columns}
              rows={rows}
              meta={meta}
              headerRight={meta ? <span className="whitespace-nowrap text-xs font-medium text-muted">{meta.total} {meta.total === 1 ? "timesheet" : "timesheets"}, page {meta.page}/{Math.max(1, meta.pages || 1)}</span> : undefined}
              loading={loading}
              onPage={setPage}
              onRowClick={(r) => crmNavigate(`timesheets/${r.id}`)} rowHref={(r: any) => `timesheets/${r.id}`}
              emptyMessage={<TeachingEmpty page="timesheets" />}
              filters={
                <>
                  <select className={`${inputCls} !w-44`} value={projectId} onChange={(e) => { setProjectId(e.target.value); setPage(1); }}>
                    <option value="">All projects</option>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <select className={`${inputCls} !w-44`} value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setPage(1); }}>
                    <option value="">All employees</option>
                    {employees.map((e) => <option key={e.id} value={e.id}>{e.full_name || `#${e.id}`}</option>)}
                  </select>
                  <select className={`${inputCls} !w-36`} value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }}>
                    <option value="">All months</option>
                    {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                  </select>
                  <input
                    type="number" placeholder="Year" className={`${inputCls} !w-28`}
                    value={year} onChange={(e) => { setYear(e.target.value); setPage(1); }}
                  />
                  <ViewToggle view={view} onChange={setView} />
                </>
              }
              rowActions={canManage ? (r) => (
                <RowActions
                  entity="timesheet"
                  itemLabel={`${projectName(r.project_id)} · ${MONTHS[(r.month || 1) - 1]} ${r.year}`}
                  onView={() => crmNavigate(`timesheets/${r.id}`)}
                  onEdit={() => crmNavigate(`timesheets/${r.id}`)}
                  deleteUrl={`/api/timesheets/${r.id}`}
                  onDeleted={() => afterListDelete(r.id, setRows, load)}
                  notify={showToast}
                  canEdit
                  canDelete
                  {...(canForceDelete ? {
                    // Force delete: also removes the linked invoice (reverses its
                    // PO consumption) in one server transaction.
                    deactivateLabel: "Force delete (also delete invoice)",
                    deactivateSuccessMessage: "Timesheet and linked invoice deleted",
                    onDeactivate: async () => {
                      await crmDelete(`/api/timesheets/${r.id}?force=true`);
                    },
                  } : {})}
                colored />
              ) : undefined}
            />
          )}
        </>
      )}

      {showNew && (
        <NewTimesheetModal
          projects={projects}
          fallbackEmployees={employees}
          initial={prefill || undefined}
          onClose={() => { setShowNew(false); setPrefill(null); }}
          onDone={(ts) => { setShowNew(false); setPrefill(null); showToast("Timesheet created"); crmNavigate(`timesheets/${ts.id}`); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {showImport && (
        <TimesheetImportModal
          projects={projects}
          onClose={() => setShowImport(false)}
          onDone={() => load()}
          notify={showToast}
        />
      )}
      {toast}
    </div>
  );
}

/* =====================================================================
 * Bulk Excel import — pick project + employee, upload day rows
 * =================================================================== */

type TsImportResult = {
  months: { period: string; timesheet_id: number | null; applied: number; skipped: string | null
    counts?: Record<string, number>;
    /** Non-Excel upload (23 Sep 2026): the file was attached to the month's sheet, not parsed. */
    attached?: boolean;
  }[];
  failed_rows: { row: number; error: string }[];
  summary: string;
};

export function TimesheetImportModal({ projects, initialProjectId, onClose, onDone, notify }: {
  projects: any[];
  /** Pre-scope to one project (the project-detail Timesheet tab). */
  initialProjectId?: string;
  onClose: () => void;
  onDone: () => void;
  notify: (msg: string, kind?: "ok" | "err") => void;
}) {
  const [projectId, setProjectId] = useState(initialProjectId || "");
  const [pes, setPes] = useState<any[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<TsImportResult | null>(null);
  // An .xlsx or a PDF is READ into the day grid (25 Sep 2026). Any other file
  // (image, Word…) — or a PDF with nothing readable, e.g. a scan — is attached
  // to ONE month's sheet as the source document, so a PDF also names its month:
  // it completes bare day numbers (1 2 3 …) and is the fallback for a scan.
  const isExcel = !!file && /\.xlsx$/i.test(file.name);
  const isPdf = !!file && /\.pdf$/i.test(file.name);
  const readable = isExcel || isPdf;
  const [month, setMonth] = useState(() => toDateKey(new Date()).slice(0, 7));

  // Employees mapped to the CHOSEN project — historic data belongs to a
  // (project, employee) assignment, never to a free-floating person.
  useEffect(() => {
    setPes([]); setEmployeeId("");
    if (!projectId) return;
    crmGet<any[]>(`/api/projects/all-employees${qs({ project_id: projectId, limit: 100 })}`)
      .then((r) => setPes(r.data || []))
      .catch(() => setPes([]));
  }, [projectId]);

  const downloadTemplate = async () => {
    try {
      const { authFetch } = await import("../../api/client");
      const res = await authFetch("/api/timesheets/import-template");
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = "timesheet-import-template.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch (e: any) {
      notify(e?.message || "Template download failed", "err");
    }
  };

  const upload = async () => {
    if (!file || !projectId || !employeeId) return;
    setBusy(true);
    try {
      const { crmUpload } = await import("../api");
      const [y, m] = month.split("-").map(Number);
      const res = await crmUpload<TsImportResult>(
        `/api/timesheets/bulk-import${qs({
          project_id: projectId, employee_id: employeeId,
          ...(isExcel || !month ? {} : { year: y, month: m }),
        })}`,
        file,
      );
      setResult(res.data);
      const anyBad = (res.data?.failed_rows?.length ?? 0) > 0
        || (res.data?.months || []).some((m) => m.skipped);
      notify(res.message || res.data?.summary || "Import complete", anyBad ? "err" : "ok");
      onDone();
    } catch (e: any) {
      notify(e?.message || "Import failed", "err");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title="Import timesheet" onClose={onClose} wide>
      {!result ? (
        <div className="space-y-4">
          <div className="rounded-card border border-subtle bg-surface-2/40 p-4 text-sm text-secondary">
            <div className="font-semibold text-primary">How it works</div>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                <button type="button" className="font-semibold text-brand-600 hover:underline dark:text-brand-300"
                  onClick={downloadTemplate}>
                  Download the Excel template
                </button>{" "}
                — one row per day: date, hours, status, leave type. Rows may span several months.
                A customer's own Excel sheet (dates across, one code per day) also reads.
              </li>
              <li>Pick the project and the employee the data belongs to.</li>
              <li>Upload an <b>.xlsx</b> or a <b>PDF</b> — the day grid is filled from it (a row of dates with
                a row of codes P / WO / H / L / A / HD under it, or one day per row). Each month becomes (or
                updates) a Draft sheet with billables computed by the normal rules. Submitted/Approved months
                are never touched.</li>
              <li>Any other file (image, Word…), or a scanned PDF, is attached to the chosen month's sheet
                as the source document; fill the day grid in the editor.</li>
            </ol>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Project</span>
              <select className={inputCls} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">Select project…</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Employee</span>
              <select className={inputCls} value={employeeId} disabled={!projectId}
                onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">{projectId ? "Select employee…" : "Select a project first"}</option>
                {pes.map((pe) => (
                  <option key={pe.id} value={pe.employee_id}>
                    {pe.employee_name || pe.full_name || `#${pe.employee_id}`}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.txt,.zip"
            className="block w-full text-sm text-secondary file:mr-3 file:rounded-control file:border-0 file:bg-brand-600 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-brand-700"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
          {file && !isExcel && (
            <label className="block sm:w-64">
              <span className="mb-1 block text-xs font-semibold text-muted">Month this file belongs to</span>
              <input type="month" className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} />
              <span className="mt-1 block text-[11px] text-muted">
                {isPdf
                  ? "Used when the PDF shows day numbers only — and, if nothing can be read (a scan), the PDF is attached to this month instead."
                  : `${file.name} will be attached to that month's sheet — it is not read into the grid.`}
              </span>
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button className={btnSecondary} onClick={onClose}>Cancel</button>
            <button className={btnPrimary} onClick={upload}
              disabled={!file || !projectId || !employeeId || busy || (!isExcel && !month)}>
              {busy ? (readable ? "Importing…" : "Attaching…") : readable ? "Upload & import" : "Upload & attach"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-sm font-bold text-primary">{result.summary}</div>
          <div className="space-y-1">
            {result.months.map((m) => (
              <div key={m.period} className="flex flex-wrap items-center gap-2 text-sm">
                {m.timesheet_id ? (
                  <CrmLink to={`timesheets/${m.timesheet_id}`}
                    className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    {m.period}
                  </CrmLink>
                ) : (
                  <span className="font-semibold text-primary">{m.period}</span>
                )}
                {m.applied > 0 && <span className="text-success">{m.applied} day(s) applied</span>}
                {m.attached && <span className="text-success">file attached — fill the grid in the editor</span>}
                {m.counts && Object.keys(m.counts).length > 0 && (
                  <span className="text-xs text-muted">
                    ({Object.entries(m.counts)
                      .map(([k, v]) => `${String(k).replace(/_/g, " ")} ${v}`)
                      .join(" · ")})
                  </span>
                )}
                {m.timesheet_id ? (
                  <CrmLink to={`timesheets/${m.timesheet_id}`}
                    className="ml-auto text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    Open &amp; verify →
                  </CrmLink>
                ) : null}
                {m.skipped && (
                  <span className={m.applied > 0 ? "text-warning" : "text-danger"}>{m.skipped}</span>
                )}
              </div>
            ))}
          </div>
          {result.failed_rows.length > 0 && (
            <div>
              <div className="text-xs font-bold uppercase text-danger">Rows not imported ({result.failed_rows.length})</div>
              <ul className="mt-1 space-y-0.5 text-sm text-secondary">
                {result.failed_rows.map((r) => <li key={r.row} className="text-danger">{r.error}</li>)}
              </ul>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button className={btnSecondary} onClick={() => { setResult(null); setFile(null); }}>
              Import another file
            </button>
            <button className={btnPrimary} onClick={onClose}>Done</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function NewTimesheetModal({
  projects, initial, onClose, onDone, onError,
}: {
  projects: any[];
  /** @deprecated unused — employees come from the selected project's team only */
  fallbackEmployees?: any[];
  initial?: {
    project_id?: number; employee_id?: number; project_employee_id?: number;
    month?: number; year?: number;
  };
  onClose: () => void;
  onDone: (ts: Timesheet & { id: number }) => void;
  onError: (msg: string) => void;
}) {
  const now = new Date();
  const locked = !!(initial?.project_id && initial?.employee_id && initial?.month && initial?.year);
  const [projectId, setProjectId] = useState(initial?.project_id ? String(initial.project_id) : "");
  const [employeeId, setEmployeeId] = useState(initial?.employee_id ? String(initial.employee_id) : "");
  const [month, setMonth] = useState(String(initial?.month ?? now.getMonth() + 1));
  const [year, setYear] = useState(String(initial?.year ?? now.getFullYear()));
  const [generateDays] = useState(true);
  const [team, setTeam] = useState<any[] | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [autoStarted, setAutoStarted] = useState(false);

  useEffect(() => {
    if (locked) return;
    setTeam(null);
    setEmployeeId("");
    if (!projectId) return;
    let cancelled = false;
    crmGet<any>(`/api/projects/${projectId}`)
      .then((r) => {
        if (cancelled) return;
        const active = (r.data?.team || []).filter((t: any) => t.is_active);
        setTeam(active);
      })
      .catch(() => !cancelled && setTeam([]));
    return () => { cancelled = true; };
  }, [projectId, locked]);

  useEffect(() => {
    if (locked && projectId && !team) {
      crmGet<any>(`/api/projects/${projectId}`)
        .then((r) => setTeam((r.data?.team || []).filter((t: any) => t.is_active)))
        .catch(() => setTeam([]));
    }
  }, [locked, projectId, team]);

  const teamLoading = !!projectId && team === null && !locked;
  const employeeOptions = (team || []).map((t: any) => ({
    id: t.employee_id,
    name: t.employee_name || `#${t.employee_id}`,
    peId: t.id as number | undefined,
  }));
  const selectedPeId = employeeOptions.find((o) => String(o.id) === employeeId)?.peId
    ?? initial?.project_employee_id;

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!projectId) errs.project = "Project is required";
    if (!employeeId) errs.employee = "Employee is required";
    else if (team && team.length > 0 && !employeeOptions.some((o) => String(o.id) === employeeId)) {
      errs.employee = "Employee is not assigned to this project";
    } else if (team && team.length === 0) {
      errs.employee = "No active employees on this project — map an employee first";
    }
    const y = Number(year);
    if (!(y >= 2000 && y <= 2100)) errs.year = "Enter a valid year";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const res = await crmPost<Timesheet & { id: number }>("/api/timesheets", {
        project_id: Number(projectId),
        employee_id: Number(employeeId),
        project_employee_id: selectedPeId ?? undefined,
        month: Number(month),
        year: y,
        generate_days: generateDays,
      });
      onDone(res.data);
    } catch (e: any) {
      const msg = e?.message || "Failed to create timesheet";
      setErrors((p) => ({ ...p, _server: msg }));   // inline — a 409 "already exists" must be readable
      onError(msg);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (locked && !autoStarted && projectId && employeeId) {
      setAutoStarted(true);
      submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked, autoStarted, projectId, employeeId]);

  if (locked && busy) {
    return (
      <Modal title="Add Timesheet" onClose={onClose} fullScreen>
        <Spinner label="Creating timesheet with day grid…" />
      </Modal>
    );
  }

  return (
    <Modal
      title={<span className="sr-only">{locked ? "Add Timesheet" : "New Timesheet"}</span>}
      onClose={onClose}
      fullScreen
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0 sm:!px-0 sm:!py-0"
    >
      <WizFormShell
        title={locked ? "Add Timesheet" : "New Timesheet"}
        subtitle="Pick the project, employee, and month — a full-month day grid is generated automatically."
        icon={<Clock size={20} aria-hidden />}
      >
        <div className="space-y-5">
          <WizardField label="Project" required error={errors.project} icon="building">
            <select className={inputCls} value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={locked}>
              <option value="">Select project…</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </WizardField>
          <WizardField label="Employee" required error={errors.employee} icon="user">
            <select
              className={inputCls}
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              disabled={locked || !projectId || teamLoading || (team !== null && team.length === 0)}
            >
              <option value="">
                {!projectId
                  ? "Select a project first"
                  : teamLoading
                    ? "Loading project team…"
                    : team && team.length === 0
                      ? "No employees mapped to this project"
                      : "Select employee…"}
              </option>
              {employeeOptions.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </WizardField>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            <WizardField label="Month" icon="calendar">
              <select className={inputCls} value={month} onChange={(e) => setMonth(e.target.value)} disabled={locked}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </WizardField>
            <WizardField label="Year" error={errors.year} icon="hash" filled={!errors.year && year.trim() !== ""}>
              <input type="number" min={2000} max={2100} className={inputCls} value={year} onChange={(e) => setYear(e.target.value)} disabled={locked} />
            </WizardField>
          </div>
          {!locked && (
            <InfoChip>A full month day grid will be generated automatically.</InfoChip>
          )}
          <ActionError error={errors._server} />
        </div>
        {!locked && (
          <div className={wizFooterRow}>
            <button className={`${btnSecondary} h-10 rounded-xl`} onClick={onClose} disabled={busy}>Cancel</button>
            <button className={`${btnPrimary} ml-auto h-10 rounded-xl px-4`} onClick={submit} disabled={busy}>{busy ? "Creating…" : "Create timesheet"}</button>
          </div>
        )}
      </WizFormShell>
    </Modal>
  );
}

/* ================================================================ APPLY LEAVE (grid) */

const LEAVE_PERIOD_SEGMENTS = [
  { value: "Full", label: "Full Day" },
  { value: "Half_AM", label: "Half AM" },
  { value: "Half_PM", label: "Half PM" },
] as const;

/** Small apply-leave dialog for 0-hour Absent rows (and Change on Leave rows).
 * Uses leaveBalances from the detail page — same map as billing / LOP classification.
 * Visual-only premium chrome; leave_type / leave_period / note + Apply rules unchanged. */
function TimesheetApplyLeaveDialog({
  dateLabel,
  leaveBalances,
  usedByType,
  initialType,
  initialPeriod,
  initialReason,
  onClose,
  onApply,
  onSyncLeave,
}: {
  dateLabel: string;
  leaveBalances: Record<string, number>;
  /** Bring the assignment's leave rows onto the project's current policies. */
  onSyncLeave?: () => Promise<void>;
  /** Days already requested on other Leave rows for each type (excludes this row). */
  usedByType: Record<string, number>;
  initialType?: string;
  initialPeriod?: string;
  initialReason?: string;
  onClose: () => void;
  onApply: (leaveType: string, leavePeriod: string, leaveReason: string) => void;
}) {
  const reduce = useReducedMotion();
  const typeSelectRef = useRef<HTMLSelectElement>(null);
  // EVERY leave type of the assignment is listed (12 Oct 2026: types opening at
  // 0 — an End-of-Period policy, a future effective date — used to vanish, which
  // read as "the project's leave policy is missing"). Empty ones are disabled.
  const allTypes = useMemo(
    () => Object.entries(leaveBalances)
      .map(([name, bal]) => ({ name, bal: Number(bal) || 0 }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [leaveBalances],
  );
  const available = useMemo(
    () => allTypes.filter((t) => t.bal > 0 || isCompOffName(t.name)),
    [allTypes],
  );
  const [syncing, setSyncing] = useState(false);
  const [leaveType, setLeaveType] = useState(() => {
    if (initialType && Number(leaveBalances[initialType] ?? 0) > 0) return initialType;
    return "";
  });
  const [leavePeriod, setLeavePeriod] = useState(
    () => (initialPeriod && ["Full", "Half_AM", "Half_PM"].includes(initialPeriod) ? initialPeriod : "Full"),
  );
  const [leaveReason, setLeaveReason] = useState(() => (initialReason || "").slice(0, 255));

  const reqDays = leavePeriod === "Half_AM" || leavePeriod === "Half_PM" ? 0.5 : 1;
  const selectedBal = leaveType ? Number(leaveBalances[leaveType] ?? 0) : 0;
  const usedElsewhere = leaveType ? Number(usedByType[leaveType] ?? 0) : 0;
  const remaining = round2(Math.max(selectedBal - usedElsewhere, 0));
  const projected = round2(remaining - reqDays);
  const compOff = leaveType ? isCompOffName(leaveType) : false;
  const exceeds = !!leaveType && !compOff && projected < 0;
  const canApply = !!leaveType && available.length > 0 && !exceeds;
  const noteLen = leaveReason.length;
  const counterCls =
    noteLen >= 240 ? "text-amber-400"
      : noteLen >= 200 ? "text-yellow-400/90"
        : "text-[color:var(--wiz-muted)]";

  useEffect(() => {
    const t = window.setTimeout(() => typeSelectRef.current?.focus(), 40);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <Modal
      title={(
        <div className="flex min-w-0 items-center gap-3 pr-2">
          <span className="fx-glow flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6D5DFB] to-[#8B7BFF] text-white shadow-[0_8px_24px_rgba(109,93,251,0.35)]">
            <CalendarDays size={20} aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-[color:var(--wiz-text)]">Apply leave</div>
            <div className="truncate text-xs font-medium text-[color:var(--wiz-muted)]">{dateLabel}</div>
          </div>
        </div>
      )}
      onClose={onClose}
      ariaLabel={`Apply leave — ${dateLabel}`}
      scopeClassName="crm-wizard wiz-noise"
      panelClassName="wiz-apply-leave-panel"
      headerClassName="wiz-apply-leave-header"
      bodyClassName="relative overflow-hidden !px-5 !py-5 sm:!px-6"
    >
      {/* Animated aurora + sheen (static when reduced-motion) */}
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
        <div className={`wiz-aurora-blob wiz-aurora-a${reduce ? " !opacity-30" : ""}`} />
        <div className={`wiz-aurora-blob wiz-aurora-b${reduce ? " !opacity-25" : ""}`} />
        <div className={`wiz-aurora-blob wiz-aurora-c${reduce ? " !opacity-20" : ""}`} />
        {!reduce && <div className="wiz-aurora-sheen" />}
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(135deg, rgba(109,93,251,0.08), transparent 45%, rgba(139,123,255,0.06))",
          }}
        />
      </div>

      <div className="relative z-10 space-y-5">
        {available.length === 0 ? (
          <div className="rounded-xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-input-bg)]/60 px-3 py-3 text-sm text-[color:var(--wiz-muted)]">
            {allTypes.length === 0 ? (
              <>
                <p className="font-semibold text-[color:var(--wiz-text)]">No leave types are set up for this assignment</p>
                <p className="mt-1">The project&rsquo;s leave policies have not been applied to this employee yet.</p>
              </>
            ) : (
              <>
                <p className="font-semibold text-[color:var(--wiz-text)]">No leave balance left</p>
                <p className="mt-1">
                  {allTypes.map((t) => `${t.name} ${round2(t.bal)}`).join(" · ")}
                </p>
              </>
            )}
            {onSyncLeave && (
              <button
                type="button"
                disabled={syncing}
                onClick={async () => {
                  setSyncing(true);
                  try { await onSyncLeave(); } finally { setSyncing(false); }
                }}
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-[#6D5DFB] to-[#8B7BFF] px-3 py-1.5 text-xs font-semibold text-[#fff] shadow-sm disabled:opacity-60"
              >
                <RefreshCw size={13} className={syncing ? "animate-spin" : ""} aria-hidden />
                {syncing ? "Applying…" : "Apply the project's leave policies"}
              </button>
            )}
          </div>
        ) : (
          <Field label="Leave type" required>
            <div className="flex flex-wrap items-center gap-2">
              <select
                ref={typeSelectRef}
                className={`${inputCls} min-w-0 flex-1`}
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                aria-label="Leave type"
              >
                <option value="">Select…</option>
                {allTypes.map((t) => {
                  const empty = !(t.bal > 0) && !isCompOffName(t.name);
                  return (
                    <option key={t.name} value={t.name} disabled={empty}>
                      {t.name} — {round2(t.bal)} day(s){empty ? " · no balance" : ""}
                    </option>
                  );
                })}
              </select>
              {leaveType ? (
                <span
                  className="inline-flex shrink-0 items-center rounded-full bg-[rgba(109,93,251,0.18)] px-2.5 py-1 text-xs font-semibold text-[#c4b5fd] ring-1 ring-inset ring-[rgba(139,123,255,0.35)]"
                  title={`Available balance: ${remaining} day(s)`}
                >
                  {remaining} day{remaining === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>
          </Field>
        )}

        <Field label="Leave period">
          <div
            className="flex flex-wrap gap-1.5 rounded-xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-input-bg)]/70 p-1"
            role="group"
            aria-label="Leave period"
          >
            {LEAVE_PERIOD_SEGMENTS.map((seg) => {
              const selected = leavePeriod === seg.value;
              return (
                <button
                  key={seg.value}
                  type="button"
                  disabled={available.length === 0}
                  aria-pressed={selected}
                  onClick={() => setLeavePeriod(seg.value)}
                  className={[
                    "min-w-0 flex-1 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-200",
                    selected
                      ? "btn-gradient text-white shadow-[0_6px_16px_rgba(109,93,251,0.35)]"
                      : "bg-transparent text-[color:var(--wiz-muted)] hover:bg-black/[0.04] hover:text-[color:var(--wiz-text)] dark:hover:bg-white/5",
                    available.length === 0 ? "cursor-not-allowed opacity-50" : "",
                  ].filter(Boolean).join(" ")}
                >
                  {seg.label}
                </button>
              );
            })}
          </div>
        </Field>

        <Field label="Note / Reason">
          <textarea
            className={`${inputCls} min-h-[4.5rem] resize-y`}
            value={leaveReason}
            maxLength={255}
            placeholder="Optional note for this leave day…"
            disabled={available.length === 0}
            onChange={(e) => setLeaveReason(e.target.value.slice(0, 255))}
            aria-label="Leave note or reason"
          />
          <motion.p
            className={`mt-1 text-right text-xs font-medium tabular-nums ${counterCls}`}
            animate={reduce ? undefined : { opacity: 1 }}
            key={noteLen >= 240 ? "warn" : noteLen >= 200 ? "mid" : "ok"}
          >
            {noteLen}/255
          </motion.p>
        </Field>

        {leaveType && (
          <div className="rounded-xl border border-[color:var(--wiz-border-strong)] bg-[rgba(15,23,41,0.55)] px-3 py-2.5 text-sm text-[color:var(--wiz-muted)] backdrop-blur-sm">
            <div>
              Current balance:{" "}
              <span className="font-semibold text-[color:var(--wiz-text)]">{remaining}</span> day(s)
            </div>
            <div>
              After apply:{" "}
              <span className={`font-semibold ${exceeds ? "text-danger" : "text-[color:var(--wiz-text)]"}`}>
                {compOff ? round2(remaining - reqDays) : Math.max(projected, 0)}
              </span>
              {" "}day(s)
              {compOff && <span className="ml-1 text-xs">(comp-off)</span>}
            </div>
            {exceeds && (
              <p className="mt-1 text-xs font-semibold text-danger" role="alert">
                Requested {reqDays} day(s) exceeds remaining balance ({remaining}).
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-[color:var(--wiz-border)] pt-4">
          <button
            type="button"
            className={`${btnSecondary} !bg-transparent !border-[color:var(--wiz-border-strong)] hover:!bg-black/[0.04] dark:hover:!bg-white/5`}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`${btnPrimary} btn-gradient !border-0 px-5 shadow-[0_8px_24px_rgba(109,93,251,0.35)] transition-transform hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50`}
            disabled={!canApply}
            onClick={() => {
              if (!canApply) return;
              onApply(leaveType, leavePeriod, leaveReason.trim());
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Colored attendance / day-status pill (read-only display). */
function AttendanceStatusPill({ status }: { status: string }) {
  const label = pretty(status);
  const tone =
    status === "Present" ? "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30"
      : status === "Leave" ? "bg-violet-500/15 text-violet-300 ring-violet-500/30"
        : status === "Absent" ? "bg-amber-500/15 text-amber-300 ring-amber-500/30"
          : status === "Half_Day" ? "bg-sky-500/15 text-sky-300 ring-sky-500/30"
            : "bg-surface-2 text-muted ring-white/10";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}
      title={label}
    >
      {label}
    </span>
  );
}

/** Applied-leave chip: type · period, optional note icon, optional Change. */
function LeaveAppliedChip({
  leaveType,
  leavePeriod,
  leaveReason,
  onChange,
}: {
  leaveType: string;
  leavePeriod: string;
  leaveReason?: string;
  onChange?: () => void;
}) {
  const period = leavePeriodLabel(leavePeriod);
  const label = `${leaveType || "—"} · ${period}`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className="inline-flex max-w-[14rem] items-center gap-1 rounded-full bg-violet-500/15 px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-500/30 dark:text-violet-200"
        title={leaveReason ? `${label} — ${leaveReason}` : label}
      >
        <span className="truncate">{label}</span>
        {leaveReason ? (
          <MessageSquare
            size={12}
            className="shrink-0 opacity-80"
            aria-label={`Note: ${leaveReason}`}
          />
        ) : null}
      </span>
      {onChange && (
        <button
          type="button"
          className={`${btnSecondary} !px-2 !py-0.5 text-xs`}
          onClick={onChange}
        >
          Change
        </button>
      )}
    </div>
  );
}

/* ================================================================ DETAIL PAGE */

export function TimesheetDetailPage() {
  const { id } = useCrmParams();
  /* Approval sits with the GM (23 Sep 2026 flow: Sales fills and submits,
     the GM verifies, Finance invoices) and Admin/CEO. 25 Sep 2026: these are
     APPROVAL buttons — Timesheets: Edit (what Sales needs to fill the sheet)
     used to satisfy this check and put Approve in front of the person who
     filled it. The answer now comes from the server (`me.approvals`: the
     template's / role's Approvals, else the action's role list). Anyone who
     can reach this page can still read every entry. */
  const canApprove = useCanApprove("timesheet.approve");
  const canReject = useCanApprove("timesheet.reject");
  const canDecide = canApprove || canReject;
  /* Admin/CEO only (3 Sep 2026, user decision): the one role that may undo
     an invoice raised by mistake together with the sheet behind it. */
  const isAdmin = useHasRole("Admin", "CEO");
  const [ts, setTs] = useState<TimesheetDetail | null>(null);
  // Every figure on the sheet is in the project's currency (5 Dec 2026).
  setSheetCurrency(ts?.currency);
  useEffect(() => () => setSheetCurrency("INR"), []);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [leaveBalances, setLeaveBalances] = useState<Record<string, number>>({});
  /** The assignment has no leave rows — the project's policies were never applied. */
  const [leaveSetupMissing, setLeaveSetupMissing] = useState(false);
  const [applyLeaveRow, setApplyLeaveRow] = useState<number | null>(null);
  /** Change-period dialog (19 Oct 2026: the period may cross months). */
  const [periodOpen, setPeriodOpen] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<"submit" | "approve" | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  /* 26 Oct 2026: Finance returned this sheet's Proforma — the people who work
     the sheet reopen it to correct and submit again (server decides). */
  const [reopenOpen, setReopenOpen] = useState(false);
  const mayReopenRole = useHasRole("Sales", "Sales_Head", "RMG");
  const screensAsRmg = useCanApprove("profile.rmg_screening");
  const canReopen = mayReopenRole || canReject || screensAsRmg;
  /* "Fill from file" (25 Sep 2026): the customer's Excel or PDF for THIS
     month fills the grid through the same server reader as Import / Upload. */
  const fillInputRef = useRef<HTMLInputElement>(null);
  const [filling, setFilling] = useState(false);

  const defaultPolicy: BillingPolicy = {
    week_off_billable: false,
    leave_billable: false,
    holidays_billable: false,
    comp_off_billable: false,
    min_hours_full_day: 8,
    min_hours_half_day: 4,
  };

  const inferDayType = (e: Entry): string => {
    if (e.day_type) return e.day_type;
    if (e.attendance_status === "Holiday") return "Holiday";
    if (!e.is_working) return "Week_Off";
    return "Working";
  };

  // The server's working day for this sheet (12 Oct 2026: a 9.5-hour customer's
  // rows started at 8 h and read Half Day). Set by load() before rows are built.
  const defaultDayRef = useRef<number | null>(null);
  const resolvedDefaultHours = (maxDay?: number | null): string => {
    const day = defaultDayRef.current;
    if (day != null && Number(day) > 0) return String(Number(day));
    if (maxDay != null && Number(maxDay) > 0) return String(Number(maxDay));
    return "8";
  };

  const toRows = (
    list: Entry[],
    policy: BillingPolicy,
    maxDay?: number | null,
    leaveByType?: Record<string, boolean> | null,
    balances?: Record<string, number>,
  ): EntryRow[] => {
    const bases = list.map((e) => {
      const day_type = inferDayType(e);
      const isWorking = day_type === "Working";
      // Legacy auto-fill was 8.5; prefer project max (or 8) so Hours Worked matches policy.
      const defHrs = resolvedDefaultHours(maxDay);
      let hoursWorked = e.hours_worked != null ? String(e.hours_worked) : "0";
      if (isWorking && (Number(hoursWorked) === 8.5) && Number(defHrs) !== 8.5) {
        hoursWorked = defHrs;
      }
      return {
        entry_date: e.entry_date,
        day_of_week: e.day_of_week || weekday(e.entry_date),
        day_type,
        is_working: isWorking,
        hours_worked: hoursWorked,
        attendance_status: e.attendance_status || (day_type === "Holiday" ? "Holiday" : day_type === "Week_Off" ? "Week_Off" : "Present"),
        leave_type: e.leave_type || "",
        leave_period: e.leave_period || "",
        leave_reason: e.leave_reason || "",
        location: e.location || "Onsite",
        view_flag: !!e.view_flag,
        entry_project_id: e.entry_project_id ? String(e.entry_project_id) : "",
        billable_hours: 0,
        billable_days: e.billable_days,
        billable_day: 0,
      } as EntryRow;
    });
    const split = classifyLeavePaidVsLop(bases, balances || {});
    return bases.map((base, i) => {
      const live = computeBillables(
        base, policy, maxDay, leaveByType,
        base.attendance_status === "Leave" ? split.paidDays[i] : null,
      );
      return {
        ...base,
        billable_hours: live.billable_hours,
        billable_day: live.billable_day,
      };
    });
  };

  const applyLeaveBalances = useCallback((data: TimesheetDetail) => {
    if (data.leave_balances_by_type && Object.keys(data.leave_balances_by_type).length) {
      setLeaveBalances(data.leave_balances_by_type);
      setLeaveSetupMissing(false);
      return;
    }
    // A sheet on a project assignment reads ITS leave rows only (12 Oct 2026):
    // falling back to the employee's company-wide balances showed the wrong
    // leave types and hid that the project's policies were never applied.
    if (data.project_employee_id) {
      setLeaveBalances({});
      setLeaveSetupMissing(true);
      return;
    }
    // Fallback: employee yearly balances (self or HR endpoint).
    const toMap = (rows: any[] | undefined) => {
      const m: Record<string, number> = {};
      (rows || []).forEach((b: any) => {
        if (b.leave_type_name != null) m[b.leave_type_name] = Number(b.balance ?? 0);
      });
      return m;
    };
    if (!data.employee_id) return;
    crmGet<any[]>(`/api/employees/${data.employee_id}/leave-balances?year=${data.year}`)
      .then((r) => setLeaveBalances(toMap(r.data)))
      .catch(() => {
        crmGet<any[]>(`/api/me/leave-balances?year=${data.year}`)
          .then((r) => setLeaveBalances(toMap(r.data)))
          .catch(() => {});
      });
  }, []);

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const load = useCallback(async () => {
    setError("");
    try {
      const res = await crmGet<TimesheetDetail>(`/api/timesheets/${id}`);
      setTs(res.data);
      const policy = res.data.billing_policy || defaultPolicy;
      const maxDay = res.data.max_billable_hours_day;
      defaultDayRef.current = res.data.default_hours_per_day ?? null;
      const balMap = res.data.leave_balances_by_type || {};
      const rows = toRows(
        res.data.entries || [],
        policy,
        maxDay,
        res.data.leave_billable_by_type,
        balMap,
      );
      setEntries(rows);
      // Persist legacy 8.5 → project-default (e.g. 8) rewrite on next Save.
      const rewritten = (res.data.entries || []).some((e, i) => {
        const dayType = inferDayType(e);
        return dayType === "Working"
          && Number(e.hours_worked) === 8.5
          && Number(rows[i]?.hours_worked) !== 8.5;
      });
      setDirty(rewritten && (res.data.status === "Draft" || res.data.status === "Rejected"));
      if (res.data.summary) setSummary(res.data.summary);
      else crmGet<Summary>(`/api/timesheets/${id}/summary`).then((s) => setSummary(s.data)).catch(() => {});
      applyLeaveBalances(res.data);
      if (!res.data.project_title || !res.data.employee_name) {
        crmGet<any>(`/api/projects/${res.data.project_id}`)
          .then((p) => {
            setProjectName(p.data?.name || "");
            const member = (p.data?.team || []).find((t: any) => t.employee_id === res.data.employee_id);
            if (member?.employee_name) setEmployeeName(member.employee_name);
          })
          .catch(() => {});
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load timesheet");
    }
  }, [id, applyLeaveBalances]);
  useEffect(() => { load(); }, [load]);

  // Live refresh when returning to this tab after editing project policy — skip if dirty.
  useEffect(() => {
    const maybeReload = () => {
      if (document.visibilityState === "hidden") return;
      if (dirtyRef.current) return;
      load();
    };
    const onFocus = () => maybeReload();
    const onVisibility = () => {
      if (document.visibilityState === "visible") maybeReload();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  // leave balances loaded via applyLeaveBalances inside load() (and focus refetch)

  const reduceMotion = useReducedMotion();
  const holidaySet = useMemo(() => new Set(ts?.holiday_dates || []), [ts?.holiday_dates]);
  const policy = ts?.billing_policy || defaultPolicy;

  const leaveSplit = useMemo(
    () => classifyLeavePaidVsLop(entries, leaveBalances),
    [entries, leaveBalances],
  );

  const liveSummary = useMemo(() => {
    const hours = entries.reduce((s, e) => s + Number(e.hours_worked || 0), 0);
    let billableDaysSum = 0;
    const billableHours = entries.reduce((s, e, i) => {
      const live = computeBillables(
        e, policy, ts?.max_billable_hours_day, ts?.leave_billable_by_type,
        e.attendance_status === "Leave" ? leaveSplit.paidDays[i] : null,
      );
      billableDaysSum += live.billable_day || 0;
      return s + (live.billable_hours || 0);
    }, 0);
    // Sum of per-day figures (server rule), not hours ÷ 8.
    const actualBillableDay = round2(billableDaysSum);
    // Same paid/LOP split the grid uses (mirrors server classify).
    const totalLeaveDays = round2(entries.reduce((s, e) => {
      if (e.attendance_status !== "Leave") return s;
      const half = e.leave_period === "Half_AM" || e.leave_period === "Half_PM";
      return s + (half ? 0.5 : 1);
    }, 0));
    const totalLeaveBillableDays = round2(entries.reduce((s, e, i) => {
      if (e.attendance_status !== "Leave") return s;
      const paid = leaveSplit.paidDays[i] || 0;
      if (paid <= 0) return s;
      const typeName = (e.leave_type || "").trim();
      if (isLopName(typeName)) return s;
      const perType = ts?.leave_billable_by_type && typeName
        ? ts.leave_billable_by_type[typeName]
        : undefined;
      const isLeaveBillable = perType !== undefined ? perType : policy.leave_billable;
      return isLeaveBillable ? s + paid : s;
    }, 0));
    // Mirror server: leave excess + Working Absent (1.0) + Working Half_Day (0.5).
    const lopFromAbsent = entries.reduce((s, e) => (
      e.day_type === "Working" && e.attendance_status === "Absent" ? s + 1 : s
    ), 0);
    const lopFromHalf = entries.reduce((s, e) => (
      e.day_type === "Working" && e.attendance_status === "Half_Day" ? s + 0.5 : s
    ), 0);
    // WEEKEND WORK COVERS LOP (server mirror, "Harman rule"): in credit mode
    // a worked week-off/holiday day first makes up a Loss-of-Pay day — net
    // LOP shows/bills, and the covering fraction earns NO comp-off credit.
    const rawLop = round2(leaveSplit.totalLop + lopFromAbsent + lopFromHalf);
    const rawEarned = liveCompOffDayFraction(entries, policy, "earned");
    // Automatic cover is a customer opt-in (0102, default OFF).
    const lopCover = policy.comp_off_covers_lop ? Math.min(rawLop, rawEarned) : 0;
    return {
      hours,
      billableHours,
      actualBillableDay,
      totalLeaveDays,
      totalLopDays: round2(rawLop - lopCover),
      lopCoveredDays: round2(lopCover),
      totalLeaveBillableDays,
      compOffEarned: round2(rawEarned - lopCover),
      compOffEarnedGross: round2(rawEarned),
      compOffUsed: round2(lopCover + entries.reduce((n, e) => (
        e.attendance_status === "Leave" && (e.leave_type || "").trim().toLowerCase() === "comp-off"
          ? n + ((e.leave_period === "Half_AM" || e.leave_period === "Half_PM") ? 0.5 : 1) : n), 0)),
      compOffBilled: liveCompOffDayFraction(entries, policy, "billed"),
    };
  }, [entries, leaveSplit, policy, ts?.max_billable_hours_day, ts?.leave_billable_by_type]);

  /** Which LOP rows the month's weekend work paid for (Harman rule) — the
      chip says "covered by Comp-Off" instead of a bare LOP the reader thinks
      cost the employee money. Budget is spent in date order. */
  const lopCoverByRow = useMemo(() => {
    let budget = liveSummary.lopCoveredDays;
    const out: number[] = [];
    entries.forEach((e, i) => {
      let lop = 0;
      if (e.day_type === "Working" && e.attendance_status === "Absent") lop = 1;
      else if (e.day_type === "Working" && e.attendance_status === "Half_Day") lop = 0.5;
      else if (e.attendance_status === "Leave") lop = leaveSplit.lopDays[i] || 0;
      const covered = Math.min(lop, budget);
      budget = round2(budget - covered);
      out.push(round2(covered));
    });
    return out;
  }, [entries, leaveSplit, liveSummary.lopCoveredDays]);

  const applyLeaveDialog = useMemo(() => {
    if (applyLeaveRow == null) return null;
    const row = entries[applyLeaveRow];
    if (!row) return null;
    const usedByType: Record<string, number> = {};
    entries.forEach((e, i) => {
      if (i === applyLeaveRow) return;
      if (e.attendance_status !== "Leave" || !e.leave_type) return;
      const half = e.leave_period === "Half_AM" || e.leave_period === "Half_PM";
      usedByType[e.leave_type] = (usedByType[e.leave_type] || 0) + (half ? 0.5 : 1);
    });
    return { row, idx: applyLeaveRow, usedByType };
  }, [applyLeaveRow, entries]);

  const entriesPayload = (rows: EntryRow[]) => rows.map((e) => ({
    entry_date: e.entry_date,
    day_type: e.day_type,
    is_working: e.is_working,
    hours_worked: Number(e.hours_worked || 0),
    attendance_status: e.attendance_status,
    leave_type: e.attendance_status === "Leave" && e.leave_type && e.leave_type !== "Not Applied"
      ? e.leave_type : null,
    leave_period: e.leave_period || null,
    leave_reason: e.attendance_status === "Leave" && e.leave_reason
      ? e.leave_reason.slice(0, 255) : null,
    location: e.location || "Onsite",
    view_flag: e.view_flag,
    entry_project_id: e.entry_project_id ? Number(e.entry_project_id) : null,
  }));

  /* Autosave hooks — MUST live above the early returns below (rules of
     hooks: the loading render has to execute the same hook sequence).
     Null-safe: the effect no-ops until the sheet is loaded and editable. */
  const editSeqRef = useRef(0);
  const [autoState, setAutoState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    const sheetEditable = !!ts && (ts.status === "Draft" || ts.status === "Rejected");
    if (!ts || !sheetEditable || !dirty || saving || busy) return;
    const timer = window.setTimeout(async () => {
      const seq = editSeqRef.current;
      setAutoState("saving");
      try {
        await crmPost(`/api/timesheets/${ts.id}/entries`, entriesPayload(entries));
        if (editSeqRef.current === seq) {
          await load();
          setAutoState("saved");
        }
        // else: user kept typing — stay dirty, the next pause saves again.
      } catch {
        // Quiet failure: the manual Save button surfaces the real error and
        // nothing is lost — the entries are still on screen, still dirty.
        setAutoState("error");
      }
    }, 1800);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, dirty, ts, saving, busy]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!ts) return <Spinner label="Loading timesheet…" />;

  const editable = ts.status === "Draft" || ts.status === "Rejected";

  /** Apply the project's current leave policies to this assignment (12 Oct 2026).
   *  Refreshes the leave choices only — unsaved grid edits are kept. */
  const syncLeave = async () => {
    try {
      const res = await crmPost<TimesheetDetail>(`/api/timesheets/${ts.id}/leave/sync`, {});
      if (res.data) applyLeaveBalances(res.data);
      showToast(res.message || "Leave updated from the project's policies");
    } catch (e: any) {
      showToast(e?.message || "Could not apply the leave policies", "err");
    }
  };

  /** Default Hours Worked = the server's working day for this sheet; else the cap; else 8. */
  const defaultHoursWorked = (): string => resolvedDefaultHours(ts.max_billable_hours_day);

  const applyDayType = (row: EntryRow, dayType: string): Partial<EntryRow> => {
    if (dayType === "Holiday") {
      return { day_type: dayType, is_working: false, hours_worked: "0", attendance_status: "Holiday", leave_type: "", leave_period: "", leave_reason: "" };
    }
    if (dayType === "Week_Off") {
      return { day_type: dayType, is_working: false, hours_worked: "0", attendance_status: "Week_Off", leave_type: "", leave_period: "", leave_reason: "" };
    }
    return {
      day_type: "Working",
      is_working: true,
      hours_worked: row.hours_worked === "0" ? defaultHoursWorked() : row.hours_worked,
      attendance_status: "Present",
    };
  };

  const updateEntry = (idx: number, patch: Partial<EntryRow>) => {
    setEntries((prev) => {
      const nextRows = prev.map((row, i) => {
        if (i !== idx) return row;
        let next = { ...row, ...patch };
        if (patch.day_type) next = { ...next, ...applyDayType(next, patch.day_type) };
        if (patch.attendance_status === "Leave" && !next.leave_type) next.leave_type = "";
        if (patch.attendance_status && patch.attendance_status !== "Leave") {
          next.leave_type = "";
          next.leave_period = "";
          next.leave_reason = "";
        }
        // Hours Worked = 0 on a working day → Attendance = Absent (Apply leave via dialog).
        // Typing hours back re-derives Present/Half via applyHoursAttendanceRule.
        // Week Off / Holiday: keep attendance as-is; do not force hours back to 0.
        if (patch.hours_worked !== undefined && next.day_type === "Working") {
          const hw = Number(next.hours_worked || 0);
          if (hw === 0) {
            next.attendance_status = "Absent";
            next.leave_type = "";
            next.leave_period = "";
            next.leave_reason = "";
          } else if (next.attendance_status === "Leave") {
            next.attendance_status = "Present";
            next.leave_type = "";
            next.leave_period = "";
            next.leave_reason = "";
          }
        }
        // Soft hour-cap: clamp worked hours (any day type) to project max when set.
        if (patch.hours_worked !== undefined) {
          const cap = ts.max_billable_hours_day;
          const parsed = Number(next.hours_worked || 0);
          if (cap != null && Number(cap) > 0 && parsed > Number(cap)) {
            next.hours_worked = String(Number(cap));
          }
        }
        next = applyHoursAttendanceRule(next, { full: policy.min_hours_full_day, half: policy.min_hours_half_day });
        return next;
      });
      // Recompute billables with LOP-aware paid portion across the whole sheet.
      const split = classifyLeavePaidVsLop(nextRows, leaveBalances);
      return nextRows.map((row, i) => {
        const live = computeBillables(
          row, policy, ts.max_billable_hours_day, ts.leave_billable_by_type,
          row.attendance_status === "Leave" ? split.paidDays[i] : null,
        );
        return { ...row, billable_hours: live.billable_hours, billable_day: live.billable_day };
      });
    });
    editSeqRef.current += 1;
    setAutoState("idle");
    setDirty(true);
  };

  const saveEntries = async () => {
    setSaving(true);
    try {
      // Full-list upsert; the server recomputes billable hours/days.
      await crmPost(`/api/timesheets/${ts.id}/entries`, entriesPayload(entries));
      showToast("Entries saved");
      await load(); // refresh server-computed billables + summary
    } catch (e: any) {
      showToast(e?.message || "Failed to save entries", "err");
    } finally {
      setSaving(false);
    }
  };

  /* ---------------- autosave (Excel-style) ----------------
     Every pause in typing persists the sheet. This is what makes the
     real-time comp-off credit REAL: work Saturday, type the hours, and the
     credit lands without anyone remembering a Save button. The button stays
     for the "save NOW" instinct.

     The edit-sequence guard is the whole trick: a reload only applies when
     nothing changed while the request was in flight, so autosave can never
     stomp on half-typed hours. If edits raced the save, we skip the reload
     and let the next cycle (which is already scheduled by the dirty state)
     pick them up. */
  /** Throws with the server's reason — the dialog shows it and stays open. */
  const applyPeriod = async (startDate: string, endDate: string, opts?: ApplyPeriodOptions) => {
    const res = await crmPatch(`/api/timesheets/${ts.id}/period`, {
      start_date: startDate, end_date: endDate,
      adjust_neighbours: !!opts?.adjust_neighbours,
      hand_over_removed: !!opts?.hand_over_removed,
    });
    showToast(res.message || `Period is now ${fmtPeriodDay(startDate)} to ${fmtPeriodDay(endDate)} — day grid adjusted`);
    await load();
  };

  const doWorkflow = async (action: "submit" | "approve") => {
    setBusy(true);
    try {
      const res = await crmPost(`/api/timesheets/${ts.id}/${action}`);
      showToast(res.message || `Timesheet ${action === "submit" ? "submitted" : "approved"}`);
      setConfirm(null);
      await load();
    } catch (e: any) {
      showToast(e?.message || `Failed to ${action} timesheet`, "err");
      setConfirm(null);
    } finally {
      setBusy(false);
    }
  };

  const cellCls = "border-r border-white/[0.04] px-3 py-2.5 last:border-r-0";
  const miniInput = `${inputCls} !rounded-lg !px-2.5 !py-1.5 text-xs ${focusRing}`;
  // View column removed (Aug 2026): the checkbox toggled a stored flag that
  // nothing downstream read — pure noise on a screen people fill 30 times.
  const GRID_COLS = 10;

  return (
    <div className="min-w-0 space-y-5">
      {/* ------------------------------------------------ identity band (redesigned 20 Oct 2026)
          Who · which month · where on the road · the month at a glance. The
          period may cross months (19 Oct 2026); it is changed in a dialog
          that counts the days added / removed BEFORE anything is deleted. */}
      {(() => {
        const lop = dirty ? liveSummary.totalLopDays : Number(summary?.total_loss_of_pay_days ?? liveSummary.totalLopDays ?? 0);
        const branch = ts.branch_name
          || (ts.branch_unlinked ? (ts.branch_link_message || "Branch not linked to this customer") : null);
        return (
          <TimesheetHero
            employee={ts.employee_name || employeeName || `Employee #${ts.employee_id}`}
            employeeCode={ts.employee_code}
            monthLabel={monthName(ts.year, ts.month) || `${MONTHS[(ts.month || 1) - 1]} ${ts.year}`}
            periodLabel={ts.period_start_date && ts.period_end_date
              ? `${fmtPeriodDay(ts.period_start_date.slice(0, 10))} – ${fmtPeriodDay(ts.period_end_date.slice(0, 10))}`
              : ts.timesheet_period || fmtPeriod(ts.period_start_date, ts.period_end_date)}
            statusBadge={<StatusBadge status={ts.status} label={tsStatusLabel(ts.status)} />}
            projectLink={
              <CrmLink to={`projects/${ts.project_id}`} className={`rounded-control font-semibold hover:underline ${focusRing}`}>
                {ts.project_title || projectName || `#${ts.project_id}`}
              </CrmLink>
            }
            customer={ts.customer_name}
            branch={branch}
            projectType={ts.project_type ? pretty(ts.project_type) : null}
            status={ts.status}
            invoice={ts.invoice}
            billing={(ts as any).billing_progress}
            onChangePeriod={editable && ts.period_start_date && ts.period_end_date ? () => setPeriodOpen(true) : undefined}
            facts={[
              { label: "Present days", value: num(summary?.present_days) },
              { label: "Hours worked", value: num(dirty ? liveSummary.hours : summary?.total_hours_worked ?? summary?.hours_worked) },
              { label: "Leave", value: num(dirty ? liveSummary.totalLeaveDays : summary?.total_leave_days ?? liveSummary.totalLeaveDays) },
              { label: "Loss of pay", value: num(lop), tone: Number(lop || 0) > 0 ? "bad" : undefined },
              { label: "Billable days", value: num(summary?.total_billable_days), tone: "ok" },
              { label: "Billable hours", value: num(summary?.total_billable_hours), tone: "ok" },
            ]}
          />
        );
      })()}

      {(editable || leaveSetupMissing || (ts.status === "Submitted" && canDecide)) && (
      <div className="elev-1 rounded-panel p-4 sm:p-5">
        <TsSectionHead icon={CalendarClock} title={editable ? "Fill the month" : "Review the month"}
          hint={editable
            ? `Created ${fmtDate(ts.created_at)} · tools to fill the days quickly; every change autosaves.`
            : `Created ${fmtDate(ts.created_at)}`} />
        {leaveSetupMissing && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-card border border-amber-300 bg-amber-50 px-3 py-2.5 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle size={16} className="shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              No leave types are set up for this employee on the project, so <b>Apply leave</b> has nothing
              to offer. Apply the project&rsquo;s leave policies to this assignment.
            </span>
            {editable && (
              <button type="button" onClick={syncLeave}
                className="inline-flex items-center gap-1.5 rounded-control bg-amber-600 px-3 py-1.5 text-xs font-semibold text-[#fff] hover:bg-amber-700">
                <RefreshCw size={13} aria-hidden /> Apply leave policies
              </button>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-subtle pt-4">
          {editable && (
            /* Weekend/holiday repair (27 Aug 2026): sheets generated before the
               policy existed show Sat/Sun as working → Absent + LOP. */
            <>
            <button
              type="button"
              className={TS_TOOL_BTN}
              title={`Set every worked day to the customer's working day (${defaultHoursWorked()} h); leave, absent (0 h), week-off and holiday rows are left alone`}
              onClick={() => {
                const full = Number(defaultHoursWorked() || 0);
                if (!(full > 0)) return;
                setEntries((prev) => {
                  const nextRows = prev.map((row) => {
                    if (row.day_type !== "Working" || !row.is_working) return row;
                    if (row.attendance_status === "Leave" || row.attendance_status === "Absent") return row;
                    const hw = Number(row.hours_worked || 0);
                    if (!(hw > 0) || hw === full) return row;
                    return applyHoursAttendanceRule({ ...row, hours_worked: String(full) },
                      { full: policy.min_hours_full_day, half: policy.min_hours_half_day });
                  });
                  const split = classifyLeavePaidVsLop(nextRows, leaveBalances);
                  return nextRows.map((row, i) => {
                    const live = computeBillables(
                      row, policy, ts.max_billable_hours_day, ts.leave_billable_by_type,
                      row.attendance_status === "Leave" ? split.paidDays[i] : null,
                    );
                    return { ...row, billable_hours: live.billable_hours, billable_day: live.billable_day };
                  });
                });
                editSeqRef.current += 1;
                setAutoState("idle");
                setDirty(true);
              }}
            >
              <Clock size={13} aria-hidden /> Fill worked days with {defaultHoursWorked()} h
            </button>
            <button
              type="button"
              className={TS_TOOL_BTN}
              onClick={async () => {
                try {
                  const r = await crmPost<{ fixed: number }>(`/api/timesheets/${ts.id}/reclassify-days`);
                  showToast(r.message || "Day types corrected");
                  await load();
                } catch (e: any) {
                  showToast(e?.message || "Failed to fix day types", "err");
                }
              }}
            >
              <CalendarDays size={13} aria-hidden /> Fix week-offs / holidays
            </button>
            <button
              type="button"
              disabled={filling}
              className={`${TS_TOOL_BTN} !border-brand-400 !text-brand-700 dark:!text-brand-300`}
              title="Upload the customer's timesheet (Excel or PDF) — the days of this month are filled from it"
              onClick={() => fillInputRef.current?.click()}
            >
              <Upload size={13} aria-hidden /> {filling ? "Reading file…" : "Fill from file (Excel / PDF)"}
            </button>
            <input
              ref={fillInputRef}
              type="file"
              accept=".xlsx,.pdf"
              className="hidden"
              aria-label="Timesheet file to fill this month from"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (dirty && !window.confirm(
                  "This sheet has unsaved changes. Filling from the file replaces the days it covers — continue?")) return;
                setFilling(true);
                try {
                  const { crmUpload } = await import("../api");
                  const res = await crmUpload<TsImportResult>(
                    `/api/timesheets/bulk-import${qs({
                      project_id: ts.project_id, employee_id: ts.employee_id, year: ts.year, month: ts.month,
                      timesheet_id: ts.id,
                    })}`,
                    file,
                  );
                  const d = res.data;
                  const mine = d?.months?.find((m) => m.timesheet_id === ts.id);
                  const failed = d?.failed_rows || [];
                  const ok = !!mine && !mine.skipped && (mine.applied > 0 || !!mine.attached) && !failed.length;
                  const detail = failed.length ? ` — ${failed.slice(0, 2).map((f) => f.error).join("; ")}` : "";
                  showToast(`${res.message || d?.summary || "Filled from file"}${detail}`, ok ? "ok" : "err");
                  setDirty(false);
                  await load();
                } catch (err: any) {
                  showToast(err?.message || "Could not read the file", "err");
                } finally {
                  setFilling(false);
                }
              }}
            />
            </>
          )}
          {editable && (
            /* Save/Submit live at the FOOT of the page, after every day of the
               period — same pattern as the approval decision. You check the
               whole sheet, then act. This is only a pointer down. */
            <a
              href="#save-submit"
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Review the entries below, then save or submit ↓
            </a>
          )}
          {editable && leaveSplit.totalLop > 0 && (
            <span className="text-xs font-semibold text-secondary" role="status">
              Excess leave converts to Loss of Pay ({leaveSplit.totalLop} day{leaveSplit.totalLop === 1 ? "" : "s"}) — non-billable.
            </span>
          )}
          {ts.status === "Submitted" && canDecide && (
            /* The decision itself lives at the FOOT of the page, after every
               day of the period. This is only a pointer to it. */
            <a
              href="#approval-decision"
              className="text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
            >
              Awaiting your approval — review the entries below ↓
            </a>
          )}
        </div>
      </div>
      )}

      {ts.status === "Approved" && ts.invoice?.kind === "Proforma" && ts.invoice?.returned_at && (
        <div className="flex flex-wrap items-start gap-3 rounded-card border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200" role="alert">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-rose-600 text-white" aria-hidden><Undo2 size={15} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">Finance returned Proforma {ts.invoice.invoice_number}</span>
            “{ts.invoice.returned_reason || "No reason given"}” — correct the timesheet and submit it again, or the GM reissues it as is.
          </span>
          {canReopen && (
            <button type="button" onClick={() => setReopenOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-control bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700">
              <Undo2 size={14} aria-hidden /> Reopen to correct
            </button>
          )}
        </div>
      )}
      {reopenOpen && ts.invoice && (
        <DecisionDialog spec={REOPEN_SPEC}
          person={{ name: employeeName || "Timesheet", meta: monthName(ts.year, ts.month) }}
          notice={<span><b>Finance said:</b> “{ts.invoice.returned_reason}”</span>}
          onClose={() => setReopenOpen(false)}
          onConfirm={async (note) => {
            const res = await crmPost(`/api/timesheets/${ts.id}/reopen-for-correction`, { note: note || null });
            setReopenOpen(false);
            showToast(res.message || "Timesheet reopened — correct it and submit again");
            await load();
          }} />
      )}

      {ts.status === "Rejected" && ts.rejection_reason && (
        <div className="flex items-start gap-3 rounded-card border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200" role="alert">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-rose-600 text-white" aria-hidden><Undo2 size={15} /></span>
          <span><span className="block font-bold">Sent back for correction</span>{ts.rejection_reason}</span>
        </div>
      )}

      {/* ------------------------------------------------ timesheet details (daily grid) */}
      <div className="elev-1 overflow-hidden rounded-panel">
        <div className="border-b border-subtle px-4 py-3">
          <TsSectionHead icon={CalendarDays} title="Day by day"
            hint={`${entries.length} day${entries.length === 1 ? "" : "s"} in this period${editable ? " · type the hours, apply leave on a row" : ""}`} />
        </div>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex --
            a horizontally scrollable region must be focusable so keyboard
            users can scroll it; this is the WAI-ARIA recommended pattern. */}
        <div className="overflow-x-auto" role="region" aria-label="Timesheet daily entries" tabIndex={0}>
        <table className="w-full min-w-[72rem] border-collapse text-sm">
          <thead className="sticky top-0 z-10">
            <tr className="border-b border-subtle bg-surface-2/95 text-left text-[11px] font-bold uppercase tracking-wider text-muted backdrop-blur-sm">
              <th scope="col" className={cellCls}>S No</th>
              <th scope="col" className={cellCls}>Date</th>
              <th scope="col" className={cellCls}>Week Day</th>
              <th scope="col" className={cellCls}>Working/Not Working</th>
              <th scope="col" className={cellCls}>Hours Worked</th>
              <th scope="col" className={cellCls}>Attendance</th>
              <th scope="col" className={cellCls}>Leave Applied</th>
              <th scope="col" className={`${cellCls} text-right`}>Billable Hours</th>
              <th scope="col" className={`${cellCls} text-right`}>Billable Day</th>
              <th scope="col" className={cellCls}>Location</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 && (
              <tr>
                <td colSpan={GRID_COLS} className="px-4 py-10 text-center text-muted">
                  No entries. {editable ? "This timesheet was created without pre-generated days." : ""}
                </td>
              </tr>
            )}
            {entries.map((e, i) => {
              const isLeave = e.attendance_status === "Leave";
              // Trust the FRESH holiday overlay from the server (holidaySet is
              // rebuilt each load from the current calendar). Falling back to the
              // stored day_type would keep a moved/removed holiday showing.
              const isCalendarHoliday = holidaySet.has(e.entry_date);
              const isWeekOff = e.day_type === "Week_Off";
              const hoursNum = Number(e.hours_worked || 0);
              const weekendWorked = (isWeekOff || isCalendarHoliday) && hoursNum > 0;
              // Holidays too (25 Sep 2026): some employees work on a holiday. The
              // day stays a Holiday; its hours are billed or credited as comp-off
              // exactly like week-off work (server: compute_billables).
              const hoursEditable = editable
                && (e.day_type === "Working" || isWeekOff || isCalendarHoliday || e.day_type === "Holiday");
              const zebra = i % 2 === 1 ? "bg-black/[0.02] dark:bg-white/[0.02]" : "";
              const weekendHl = weekendWorked
                ? (policy.comp_off_billable
                  ? "bg-violet-500/[0.08] ring-1 ring-inset ring-violet-500/20"
                  : "bg-teal-500/[0.08] ring-1 ring-inset ring-teal-500/20")
                : "";
              const rowMotion = reduceMotion
                ? undefined
                : { initial: { opacity: 0, y: 4 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.18, delay: Math.min(i * 0.012, 0.25) } };
              return (
                <motion.tr
                  key={e.entry_date}
                  {...(rowMotion || {})}
                  className={`border-b border-white/[0.04] transition-colors hover:bg-brand-500/[0.06] ${zebra} ${
                    e.day_type === "Working" ? "" : "bg-surface-2/40"
                  } ${weekendHl}`}
                >
                  <td className={`${cellCls} tabular-nums text-muted`}>{i + 1}</td>
                  <td className={`${cellCls} whitespace-nowrap font-semibold text-primary`}>
                    {entryDate(e.entry_date)}
                  </td>
                  <td className={`${cellCls} whitespace-nowrap text-secondary`}>{e.day_of_week}</td>
                  <td className={cellCls}>
                    <span
                      className="inline-flex items-center rounded-lg bg-surface-2 px-2.5 py-1 text-xs font-medium text-secondary ring-1 ring-inset ring-white/10"
                      title="Calendar-driven — not editable"
                      aria-label={`Working status: ${dayTypeLabel(e.day_type)}`}
                    >
                      {dayTypeLabel(e.day_type)}
                    </span>
                  </td>
                  <td className={cellCls}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="number" min={0} max={24} step={0.5}
                        className={`${miniInput} !w-20`}
                        value={e.hours_worked}
                        disabled={!hoursEditable}
                        aria-label={`Hours worked ${entryDate(e.entry_date)}`}
                        title={
                          ts.max_billable_hours_day != null
                            ? `Max ${ts.max_billable_hours_day} h/day`
                            : undefined
                        }
                        onChange={(ev) => updateEntry(i, { hours_worked: ev.target.value })}
                        onBlur={(ev) => {
                          const parsed = parseFloat(ev.target.value);
                          if (!Number.isNaN(parsed)) {
                            updateEntry(i, { hours_worked: String(parsed) });
                          }
                        }}
                      />
                      {weekendWorked && (() => {
                        // 11 Sep 2026: worked weekend/holiday hours are billed
                        // only when Comp Off Billable is on; else comp-off credit.
                        const billed = !!policy.comp_off_billable;
                        return (
                        <span
                          className={
                            billed
                              ? "inline-flex items-center rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700 ring-1 ring-inset ring-violet-500/35 dark:text-violet-200"
                              : "inline-flex items-center rounded-full bg-teal-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-700 ring-1 ring-inset ring-teal-500/35 dark:text-teal-200"
                          }
                          title={
                            billed
                              ? "Billed to client (Week Off / Holidays Billable or Comp Off Billable) — no leave credit"
                              : "Not billed — Comp-Off leave credited when the sheet is saved (autosaves as you type)"
                          }
                        >
                          {billed ? "Billable" : "Comp-off credit"}
                        </span>
                        );
                      })()}
                    </div>
                  </td>
                  <td className={cellCls}>
                    <span
                      title={
                        isCalendarHoliday || e.attendance_status === "Leave" || e.day_type === "Week_Off"
                          ? undefined
                          : "Derived from Hours Worked (≥8 Present, ≥4 Half Day, else Absent)"
                      }
                    >
                      <AttendanceStatusPill status={isCalendarHoliday ? "Holiday" : e.attendance_status} />
                    </span>
                  </td>
                  <td className={cellCls}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {editable && (e.attendance_status === "Absent" || e.attendance_status === "Half_Day") && e.day_type === "Working" ? (
                        <button
                          type="button"
                          className={`${btnPrimary} !bg-brand-600/90 !px-2.5 !py-1 text-xs`}
                          title={e.attendance_status === "Half_Day"
                            ? "Cover the unworked half with a half-day leave (Comp-Off, Sick, Casual…) instead of losing pay"
                            : "Cover this day with leave instead of losing pay"}
                          onClick={() => setApplyLeaveRow(i)}
                        >
                          {e.attendance_status === "Half_Day" ? "Apply half-day leave" : "Apply leave"}
                        </button>
                      ) : isLeave && e.leave_type ? (
                        <LeaveAppliedChip
                          leaveType={e.leave_type}
                          leavePeriod={e.leave_period}
                          leaveReason={e.leave_reason}
                          onChange={editable ? () => setApplyLeaveRow(i) : undefined}
                        />
                      ) : null}
                      {e.day_type === "Working" && (e.attendance_status === "Absent" || e.attendance_status === "Half_Day") && (
                        lopCoverByRow[i] > 0 ? (
                          <span
                            className="inline-flex items-center rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success ring-1 ring-inset ring-success/30"
                            title="This unworked time was made up by weekend / holiday work this month — no pay is lost and that comp-off is used here"
                          >
                            {e.attendance_status === "Absent" ? "1.0" : "0.5"} covered by Comp-Off
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center rounded-full bg-[color:var(--wiz-border)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--wiz-muted)] ring-1 ring-inset ring-[color:var(--wiz-border-strong)]"
                            title={e.attendance_status === "Absent"
                              ? "Unpaid absence — counts toward Total Loss of Pay Days"
                              : "Unworked half — counts toward Total Loss of Pay Days"}
                          >
                            LOP {e.attendance_status === "Absent" ? "1.0" : "0.5"}
                          </span>
                        )
                      )}
                    </div>
                  </td>
                  <td className={`${cellCls} text-right font-semibold tabular-nums text-secondary`}>
                    {e.billable_hours ?? "—"}
                  </td>
                  <td className={`${cellCls} text-right font-semibold tabular-nums text-secondary`}>
                    {e.billable_day ?? "—"}
                  </td>
                  <td className={cellCls}>
                    <select
                      className={`${miniInput} !w-32`}
                      value={e.location || "Onsite"}
                      disabled={!editable}
                      aria-label={`Location ${entryDate(e.entry_date)}`}
                      onChange={(ev) => updateEntry(i, { location: ev.target.value })}
                    >
                      {LOCATIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                    </select>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-subtle px-4 py-2.5 text-[11px] text-muted">
          <span className="font-semibold uppercase tracking-wide text-secondary">Legend</span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-400/80" aria-hidden /> Present
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-violet-400/80" aria-hidden /> Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400/80" aria-hidden /> Absent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[color:var(--text-muted)]/70" aria-hidden /> Week Off
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400/80" aria-hidden /> Holiday
          </span>
          <span className="mx-1 h-3 w-px bg-[color:var(--border-subtle)]" aria-hidden />
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex rounded-full bg-violet-500/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-violet-700 dark:text-violet-200">Billable</span>
            Comp Off Billable ON
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-flex rounded-full bg-teal-500/25 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-teal-700 dark:text-teal-200">Credit</span>
            Comp Off Billable OFF
          </span>
        </div>
        {dirty && (
          <div className="border-t border-subtle bg-warning-soft px-4 py-2 text-xs font-semibold text-warning" role="status">
            Unsaved changes — autosaves in a moment; billable hours/days are recomputed by the server on save.
          </div>
        )}
      </div>

      {/* ------------------------------------------------ save / submit

          Same placement rule as the approval decision below: BELOW the daily
          grid, so the person filling the sheet reaches Save/Submit only after
          scrolling past every day of the period. Acting follows checking. */}
      {editable && (
        <div id="save-submit" className="elev-1 rounded-panel p-4 sm:p-5">
          <TsSectionHead icon={Send} title="Save & submit"
            hint="You have now seen every entry in this period. Save your changes, or submit the timesheet for approval — submitted sheets can no longer be edited." />

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-subtle pt-4">
            <StatusBadge status={ts.status} label={tsStatusLabel(ts.status)} />
            <button className={btnPrimary} onClick={saveEntries} disabled={saving || !dirty}>
              <Save size={15} /> {saving ? "Saving…" : "Save entries"}
            </button>
            <button
              className={btnSecondary}
              onClick={() => setConfirm("submit")}
              disabled={saving}
            >
              <Send size={15} /> Submit
            </button>
            <span className="text-xs font-semibold" role="status" aria-live="polite">
              {autoState === "saving" ? (
                <span className="text-secondary">Saving…</span>
              ) : dirty ? (
                <span className="text-warning">
                  {autoState === "error" ? "Autosave failed — use Save entries" : "Unsaved changes — autosaving…"}
                </span>
              ) : (
                <span className="text-success">All changes saved</span>
              )}
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ approval decision

          Deliberately BELOW the daily grid and ABOVE invoice details, not in
          the header toolbar. An approver reaches these buttons only by
          scrolling past every day of the period, so the decision follows the
          review instead of preceding it. Invoicing is a consequence of
          approval, so it reads after it. */}
      {ts.status === "Submitted" && canDecide && (
        <div id="approval-decision" className="elev-1 rounded-panel p-4 sm:p-5">
          <TsSectionHead icon={ShieldCheck} tone="emerald" title="Your decision"
            hint={<>You have now seen every entry in this timesheet. Approve it to release the period
              for invoicing, or send it back to {employeeName || "the employee"} with a reason.</>} />

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-subtle pt-4">
            {canApprove && (
              <button className={btnPrimary} onClick={() => setConfirm("approve")}>
                <Check size={15} /> Approve
              </button>
            )}
            {canReject && (
              <button className={btnDanger} onClick={() => setShowReject(true)}>
                <X size={15} /> Reject
              </button>
            )}
          </div>
        </div>
      )}

      {/* An APPROVED sheet can be rejected until an invoice exists (0075) —
          this is the correction path when policy/rates changed after approval
          and the frozen figures no longer match reality. The server 409s once
          an invoice has been generated. */}
      {ts.status === "Approved" && canReject && (
        <div className="elev-1 rounded-panel p-4 sm:p-5">
          <TsSectionHead icon={ShieldCheck} tone="emerald" title="Approved"
            hint={ts.approved_at ? `Approved ${fmtDateTime12(ts.approved_at)} — the invoice figures were frozen then.` : undefined} />
          {ts.invoice ? (
            /* Invoice exists → the server refuses a plain reject (409). Say so
               instead of offering a button that fails (3 Sep 2026, user
               report). Admin/CEO get the UNDO: reject the sheet AND delete
               the invoice raised from it, in one confirmed step. */
            <div className="mt-2 rounded-card border border-warning/40 bg-warning-soft px-3.5 py-3 text-xs text-secondary">
              <div className="flex items-start gap-2">
                <AlertTriangle size={15} className="mt-0.5 shrink-0 text-warning" />
                <div className="min-w-0 flex-1">
                  <b className="text-primary">This timesheet can no longer be rejected the normal way</b> — invoice{" "}
                  <CrmLink to={`invoices/${ts.invoice.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    {ts.invoice.invoice_number}
                  </CrmLink>{" "}
                  ({ts.invoice.payment_status}) was generated from its frozen figures.
                  {isAdmin
                    ? " As Admin/CEO you can undo it: the invoice is deleted (payments reversed, PO balance restored) and the sheet goes back to the employee for correction."
                    : " To correct the hours or rate, ask Admin/CEO to undo the invoice, or have Finance cancel it first; if it was already sent to the customer, raise a credit note instead."}
                  {isAdmin && (
                    <div className="mt-3">
                      <button className={btnDanger} onClick={() => setShowReject(true)}>
                        <X size={15} /> Undo invoice &amp; reject timesheet
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted">
                The invoice figures were frozen when this sheet was approved. If rates or the
                billing policy changed afterwards and those frozen figures are wrong, reject the
                sheet to unlock it — after correction and resubmission, re-approval freezes the
                new figures. This is no longer possible once an invoice has been generated.
              </p>
              <div className="mt-4 border-t border-subtle pt-4">
                <button className={btnDanger} onClick={() => setShowReject(true)}>
                  <X size={15} /> Reject (undo approval)
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* ------------------------------------------------ invoice details (collapsible) */}
      <InvoiceDetailsSection timesheetId={ts.id} showToast={showToast} summary={summary}
        sheet={{
          employee: ts.employee_name || employeeName || null,
          monthLabel: monthName(ts.year, ts.month),
          periodLabel: periodText(ts.year, ts.month, ts.period_start_date?.slice(0, 10), ts.period_end_date?.slice(0, 10)),
          customer: ts.customer_name || null,
          project: ts.project_title || null,
        }} />

      {/* ------------------------------------------------ summary / calculated fields */}
      <div className="glass rounded-panel p-4 sm:p-5">
        <TsSectionHead icon={Receipt} tone="amber" title="The month in numbers"
          hint="Days, hours, leave and what bills for this period — the figures the invoice is built from." />
        {/* Ten tiles, reading order = the story of the month (Aug 2026 request):
            the month → how it split (week off / leave / holiday) → what was
            worked → what bills → comp-off in and out. The old 17-tile wall
            (actual-vs-total twins, LOP, credited-vs-billed) told nobody
            anything at a glance; those figures still exist in the invoice
            calculation where they matter. */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          <Stat label="Total Month Days" value={num(summary?.total_days)} />
          <Stat label="Week Off" value={num(summary?.total_week_off)} />
          <Stat
            label={(() => {
              // Name what was taken: "Leave (Casual Leave 1)" — the number
              // alone answers "how many", never "which".
              const byType: Record<string, number> = {};
              entries.forEach((e) => {
                if (e.attendance_status !== "Leave" || !e.leave_type) return;
                const half = e.leave_period === "Half_AM" || e.leave_period === "Half_PM";
                byType[e.leave_type] = (byType[e.leave_type] || 0) + (half ? 0.5 : 1);
              });
              const names = Object.entries(byType)
                .map(([t, d]) => `${t} ${round2(d)}`).join(", ");
              return names ? `Leave (${names})` : "Leave";
            })()}
            value={num(dirty ? liveSummary.totalLeaveDays : summary?.total_leave_days ?? liveSummary.totalLeaveDays)}
          />
          <Stat label="Holiday" value={num(summary?.holidays)} />
          {/* LOP appears ONLY when money is actually being lost — a permanent
              zero tile trains the eye to skip it; a tile that shows up is an
              alarm. Red value on purpose: this is the one figure on the sheet
              the employee needs to question before submitting. */}
          {(() => {
            const lop = dirty
              ? liveSummary.totalLopDays
              : Number(summary?.total_loss_of_pay_days ?? liveSummary.totalLopDays ?? 0);
            return Number(lop || 0) > 0 ? (
              <Stat label="Loss of Pay"
                value={<span className="text-danger">{num(lop)}</span>} />
            ) : null;
          })()}
          {/* Present = days the employee attended (worked rows; a half day is
              0.5). Paid week-offs / holidays are BILLED but not attended, so
              Billable Days can be higher — the hint says why (19 Oct 2026). */}
          <Stat label="Total Present Days" value={num(summary?.present_days)}
            hint={(() => {
              const present = Number(summary?.present_days || 0);
              const working = Number(summary?.working_days || 0);
              const billed = Number(summary?.total_billable_days || 0);
              const parts: string[] = [];
              if (working > 0) parts.push(`of ${num(working)} working days`);
              if (billed > present) parts.push(`${num(billed - present)} more billed (paid week-off / holiday)`);
              return parts.length ? parts.join(" · ") : undefined;
            })()} />
          <Stat label="Total Hours Worked" value={num(dirty ? liveSummary.hours : summary?.total_hours_worked ?? summary?.hours_worked)} />
          {/* Billable = what the CUSTOMER is billed — the invoice's figure
              (3 Sep 2026, user decision). When the project caps the month
              (e.g. 176 h) the cap shows here and the hours worked above it
              are credited to the employee as comp-off, not lost. */}
          <Stat label="Total Billable Days" value={num(summary?.total_billable_days)}
            hint={Number(summary?.cap_excess_days || 0) > 0
              ? `${num(summary?.worked_billable_days)} worked · customer cap`
              : undefined} />
          <Stat label="Total Billable Hours" value={num(summary?.total_billable_hours)}
            hint={Number(summary?.cap_excess_hours || 0) > 0
              ? `${num(summary?.worked_billable_hours)} worked · ${num(summary?.cap_excess_hours)} h over the ${
                summary?.billable_cap_hours_month != null ? `${num(summary.billable_cap_hours_month)} h ` : ""}cap → comp-off`
              : undefined} />
          {/* Comp-off tiles follow the project's mode (bill XOR credit):
              BILLED mode — weekend work goes on the invoice, so show what was
              billed; there is no credit to earn or spend.
              CREDIT mode — weekend work earns leave (credited in real time on
              save), so show earned and used. Hours above the customer's cap
              earn comp-off in EITHER mode — they are never billed. */}
          {policy.comp_off_billable && !(Number(summary?.comp_off_from_cap || 0) > 0) ? (
            <Stat label="Comp-Off Billed" value={num(dirty ? liveSummary.compOffBilled : summary?.comp_off_billed)} />
          ) : (
            <>
              <Stat label="Comp-Off Earned"
                value={num(dirty ? liveSummary.compOffEarnedGross : (summary?.comp_off_earned_gross ?? summary?.comp_off_earned))}
                hint={Number(summary?.comp_off_from_cap || 0) > 0
                  ? `incl. ${num(summary?.comp_off_from_cap)} for hours above the customer cap — kept in the leave balance`
                  : "Weekend / holiday work this month"} />
              <Stat label="Comp-Off Used"
                value={num(dirty ? liveSummary.compOffUsed : (summary?.comp_off_used ?? summary?.comp_off_days))}
                hint={(dirty ? liveSummary.lopCoveredDays : Number(summary?.lop_covered_days || 0)) > 0
                  ? `${num(dirty ? liveSummary.lopCoveredDays : summary?.lop_covered_days)} covered this month's LOP (no pay lost); ` +
                    `${num(dirty ? liveSummary.compOffEarned : summary?.comp_off_earned)} credited to the leave balance`
                  : `${num(dirty ? liveSummary.compOffEarned : summary?.comp_off_earned)} credited to the leave balance`} />
            </>
          )}
        </div>
        <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-subtle pt-4 sm:grid-cols-3">
          <LabeledValue
            label="Reason for Rejection"
            value={
              (summary?.reason_for_rejection || ts.rejection_reason)
                ? <span className="text-danger">{summary?.reason_for_rejection || ts.rejection_reason}</span>
                : "—"
            }
            wrap
          />
          <LabeledValue
            label="Approved Time"
            value={
              summary?.approved_time?.approved_at
                ? `${fmtDateTime12(summary.approved_time.approved_at)}${
                    summary.approved_time.approver_name ? ` by ${summary.approved_time.approver_name}` : ""
                  }`
                : ts.approved_at
                  ? fmtDateTime12(ts.approved_at)
                  : "—"
            }
            wrap
          />
          <LabeledValue
            label="Attachments"
            value={
              <AttachmentList
                timesheetId={ts.id}
                attachments={(ts as any).attachments}
                onChange={load}
                showToast={showToast}
              />
            }
            wrap
          />
        </div>
      </div>

      {/* ------------------------------------------------ activity history (collapsible) */}
      <ActivityHistorySection timesheetId={ts.id} />

      {/* ------------------------------------------------ modals */}
      {confirm === "submit" && (
        <ConfirmModal
          title="Submit timesheet"
          message={<>Submit this timesheet for {MONTHS[(ts.month || 1) - 1]} {ts.year}? {dirty && <b>You have unsaved entry changes — save them first if they should be included.</b>}</>}
          confirmLabel="Submit"
          busy={busy}
          onConfirm={() => doWorkflow("submit")}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === "approve" && (
        <ConfirmModal
          title="Approve timesheet"
          message="Approve this timesheet? Approved timesheets can no longer be edited."
          confirmLabel="Approve"
          busy={busy}
          onConfirm={() => doWorkflow("approve")}
          onClose={() => setConfirm(null)}
        />
      )}
      {showReject && (
        <RejectModal
          timesheetId={ts.id}
          undoInvoice={isAdmin && ts.invoice ? ts.invoice : null}
          person={{ name: ts.employee_name || employeeName || `Employee #${ts.employee_id}`,
            meta: monthName(ts.year, ts.month) || undefined }}
          onClose={() => setShowReject(false)}
          onDone={(msg) => { setShowReject(false); showToast(msg || "Timesheet rejected"); load(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {applyLeaveDialog && (
        <TimesheetApplyLeaveDialog
          key={`apply-leave-${applyLeaveDialog.idx}-${applyLeaveDialog.row.entry_date}`}
          dateLabel={entryDate(applyLeaveDialog.row.entry_date)}
          leaveBalances={leaveBalances}
          usedByType={applyLeaveDialog.usedByType}
          initialType={applyLeaveDialog.row.leave_type || ""}
          initialPeriod={applyLeaveDialog.row.leave_period || "Full"}
          initialReason={applyLeaveDialog.row.leave_reason || ""}
          onClose={() => setApplyLeaveRow(null)}
          onSyncLeave={editable ? syncLeave : undefined}
          onApply={(leaveType, leavePeriod, leaveReason) => {
            updateEntry(applyLeaveDialog.idx, {
              attendance_status: "Leave",
              leave_type: leaveType,
              leave_period: leavePeriod,
              leave_reason: leaveReason,
            });
            setApplyLeaveRow(null);
          }}
        />
      )}
      {periodOpen && ts.period_start_date && ts.period_end_date && (
        <TimesheetPeriodModal
          timesheetId={ts.id}
          year={ts.year} month={ts.month}
          start={ts.period_start_date.slice(0, 10)} end={ts.period_end_date.slice(0, 10)}
          entries={entries.map((e) => ({ entry_date: e.entry_date, hours_worked: Number(e.hours_worked || 0),
            leave_type: e.leave_type || null }))}
          employeeName={ts.employee_name || employeeName}
          onApply={applyPeriod}
          onClose={() => setPeriodOpen(false)}
        />
      )}
      {toast}
    </div>
  );
}

/** Read-only labeled value used by the header card and summary footer. */
function LabeledValue({ label, value, wrap }: { label: string; value: React.ReactNode; wrap?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-0.5 text-sm font-semibold text-primary ${wrap ? "" : "truncate"}`}>{value ?? "—"}</div>
    </div>
  );
}

/** Summary "calculated field" tile (v3 glass KPI tile). */
function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="glass fx-gradient-border fx-lift rounded-xl px-3.5 py-3">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-1 font-display text-lg font-bold tabular-nums text-primary">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] leading-snug text-muted">{hint}</div>}
    </div>
  );
}

/** Collapsible "Invoice Details" card — lazily loads the invoice preview on first
 * open; Finance/Admin can generate the invoice when the server says can_generate. */
/* ---------------------------------------------------- PO selection (invoice) */

type PoOptionsPayload = {
  /** INR | USD — the project's currency (0174). */
  project_currency?: string | null;
  pos: PoOption[];
  selected_po_id: number | null;
  suggested_po_id?: number | null;
  timesheet_employee_name?: string | null;
  /** For the dialog header (30 Sep 2026): whose month, billed to whom. */
  project_name?: string | null;
  customer_name?: string | null;
  rate: {
    month: string;
    billing_unit: string;
    rate: number | null;
    rate_split: boolean;
    sub_periods: Array<{ from: string; to: string; rate: number | null }>;
    source: string;
    project_employee_id?: number;
    current_rate_row?: { id: number; effective_from: string; rate: number | null } | null;
  };
  /** The customer's saved column choice — pre-fills the GM's format step (23 Sep 2026). */
  invoice_format?: InvoiceFormat | null;
  /** Set when Finance returned this sheet's Proforma: raising again REPLACES it (same number). */
  returned_proforma?: { invoice_number: string; reason: string | null; returned_at: string | null } | null;
  /** 0141 (20 Oct 2026): how much of this sheet is already on Proformas / invoices. */
  billing_progress?: BillingProgress | null;
  /** Admin's switches (Settings ▸ Organisation ▸ Billing). Absent on an older server = today's rules. */
  split_rules?: { enabled: boolean; max_parts: number; allow_expired_po: boolean } | null;
  /** 0142 — the sheet's days + weights for splitting by dates. */
  split_days?: SplitDays | null;
};

const UNIT_LABELS: Record<string, string> = {
  Hourly: "Per Hour", Daily: "Per Day", Monthly: "Per Month", Yearly: "Per Year (billed monthly)",
};

const monthLabel = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, (m || 1) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

const dShort = (iso?: string | null) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

/** The gate the reviewer passes through between approval and invoicing: name
 * the PO that funds this invoice. Generate stays disabled until a PO is
 * picked — the ONE exception is a customer with no POs at all, where there is
 * nothing to pick and the invoice legitimately goes out unfunded.
 *
 * The rate panel restates what this month will actually bill (straight from
 * Project Employee → Commercial Details, split shown if a change lands
 * mid-month) so the person committing PO budget can see what they commit. */
export function PoSelectModal({ timesheetId, onClose, onGenerated, showToast }: {
  timesheetId: number;
  onClose: () => void;
  onGenerated: () => void;
  showToast: (msg: string, kind?: "ok" | "err") => void;
}) {
  const [data, setData] = useState<PoOptionsPayload | null>(null);
  // Closing the dialog gives back the currency the page had (the sheet's own).
  const currencyBefore = useRef(sheetCurrency());
  // The Proforma is in the project's currency ($ for VinFast) — 5 Dec 2026.
  if (data?.project_currency) setSheetCurrency(data.project_currency);
  const foreign = isSheetForeign();
  useEffect(() => () => setSheetCurrency(currencyBefore.current), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [poId, setPoId] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  /* Edit = adjust the row this month bills from; Add = start a new rate on a
     new Effective From date. Same rows the Map Employee wizard writes. */
  const [rateMode, setRateMode] = useState<null | "edit" | "add">(null);
  const [rateDate, setRateDate] = useState("");
  const [rateValue, setRateValue] = useState("");
  // What the rates are priced per — correctable right here (25 Sep 2026), since
  // this dialog is where a wrong unit shows up as a wrong invoice.
  const [rateUnit, setRateUnit] = useState("");
  const [savingRate, setSavingRate] = useState(false);

  // The exact calculation this invoice will be raised with — shown IN the
  // dialog so "Generate" is an informed confirmation, not a leap of faith.
  // Qty and rate are EDITABLE: the reviewer verifies (or corrects) and only
  // then generates. Edits are sent as overrides and audit-logged server-side.
  const [calc, setCalc] = useState<InvoicePreview | null>(null);
  const [qtyStr, setQtyStr] = useState("");
  const [rateStr, setRateStr] = useState("");
  // Client-specific invoice format (23 Sep 2026): the GM confirms which
  // optional columns this customer's document prints. Pre-filled from the
  // customer's saved choice; the confirmed choice is saved back for next month.
  // The Proforma number (PI-YYYY-NNN) is assigned by the server; Finance types
  // the tax number when it generates the original invoice.
  const [format, setFormat] = useState<Required<InvoiceFormat>>(normalizeFormat(null));
  // Round the grand total to the rupee (5 Oct 2026) — Finance can still change it.
  const [roundOff, setRoundOff] = useState(false);
  // Round the per-day amount (24 Oct 2026) — part month on a Monthly / Yearly rate.
  const [roundPerDayOn, setRoundPerDayOn] = useState(false);
  /* Toasts render BEHIND this modal, so a failure ("PO balance insufficient")
     was invisible to the user. The error must live inside the dialog, right
     under the button that caused it. */
  const [genError, setGenError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<PoOptionsPayload>(`/api/timesheets/${timesheetId}/po-options`);
      setData(res.data);
      setFormat(normalizeFormat(res.data?.invoice_format));
      // Preselect the one obvious PO (tagged to this employee, live, covering
      // this month) so the GM just confirms; else the project's funding PO.
      const pre = res.data?.suggested_po_id ?? res.data?.selected_po_id;
      if (pre != null) setPoId(String(pre));
      crmGet<InvoicePreview>(`/api/timesheets/${timesheetId}/invoice-preview`)
        .then((r) => {
          setCalc(r.data);
          const li: any = r.data?.line_items?.[0];
          if (li) {
            setQtyStr(String(li.total_billed_qty ?? ""));
            setRateStr(String(li.rate_per_unit ?? ""));
          }
        }).catch(() => setCalc(null));
    } catch (e: any) {
      setError(e?.message || "Failed to load PO options");
    } finally {
      setLoading(false);
    }
  }, [timesheetId]);
  useEffect(() => { load(); }, [load]);

  const pos = useMemo(() => data?.pos || [], [data]);
  const selected = pos.find((p) => String(p.id) === poId);
  const noPos = !loading && !error && pos.length === 0;

  /* Split across POs (0141, 20 Oct 2026): one sheet, one Proforma per PO. Forced
     once a part has been raised (the rest can only go on further parts). */
  const progress = data?.billing_progress ?? null;
  const rules = data?.split_rules ?? { enabled: true, max_parts: 10, allow_expired_po: true };
  const partsRaised = progress ? progress.parts.filter((p) => !p.returned_at).length : 0;
  const partsLeft = Math.max(0, rules.max_parts - partsRaised);
  const splitForced = !!progress?.split;
  const splitPossible = rules.enabled && partsLeft > 0
    && !!progress && progress.remaining != null && progress.remaining > 0.005 && pos.length > 0;
  /* Why a sheet that already has parts cannot take more (Admin switched the
     split off, or the cap is reached) — said in the dialog, never a dead button. */
  const splitBlocked = splitForced && !splitPossible && !!progress && (progress.remaining ?? 0) > 0.005
    ? (!rules.enabled
      ? "Splitting a timesheet across POs is switched off. Admin can turn it on in Settings ▸ Organisation ▸ Billing."
      : partsLeft <= 0
        ? `This timesheet already has ${partsRaised} parts — the most Admin allows. Admin can raise the limit in Settings ▸ Organisation ▸ Billing.`
        : "")
    : "";
  const [splitOn, setSplitOn] = useState(false);
  const splitMode = splitPossible && (splitOn || splitForced);
  const [splitRows, setSplitRows] = useState<SplitRow[]>([]);
  const byQty = splitByQty(progress?.billing_unit, progress?.rate_split, progress?.rate);
  /* 0142 — split BY DATES (the default when the server sends the sheet's days)
     or by hours / amount. A sheet already split one way carries on that way. */
  const splitDays = data?.split_days ?? null;
  const liveParts = progress ? progress.parts.filter((p) => !p.returned_at && p.split_no != null) : [];
  const lockedBy: SplitBy | null = liveParts.length
    ? (liveParts.some((p) => p.split_start) ? "dates" : "amount") : null;
  const [splitByChoice, setSplitBy] = useState<SplitBy>("dates");
  const splitBy: SplitBy = lockedBy ?? (splitDays ? splitByChoice : "amount");
  const splitByLocked = lockedBy != null;
  const sheetTotal = progress?.total ?? progress?.remaining ?? 0;
  // Order for "Fill each PO": the picked PO, then this employee's live POs by
  // balance, then the customer's other live POs by balance.
  const preferredIds = useMemo(() => {
    const live = pos.filter((p) => p.selectable !== false && (p.balance_value == null || p.balance_value > 0));
    const rank = (p: PoOption) => (p.employee_match ? 0 : 1);
    const ordered = [...live].sort((a, b) => rank(a) - rank(b) || (b.balance_value ?? 0) - (a.balance_value ?? 0));
    const first = selected && live.some((p) => p.id === selected.id) ? [selected.id] : [];
    return [...first, ...ordered.map((p) => p.id).filter((id) => !first.includes(id))];
  }, [pos, selected]);
  /** Pre-fill the lines: by dates, each PO pays for as many days as its balance
   * covers (1–29 Mar on PO A, the rest on PO B); otherwise hours / amount. */
  const restartSplit = useCallback((by: SplitBy) => {
    if (!progress || progress.remaining == null) return;
    const rows = (by === "dates" && splitDays
      ? fillByDates(preferredIds, pos, splitDays, sheetTotal)
      : fillToBalances(preferredIds, pos, {
        remaining: progress.remaining, remainingQty: progress.remaining_qty, rate: progress.rate,
        byQty, unit: progress.billing_unit,
      })).slice(0, Math.max(1, partsLeft));
    setSplitRows(rows.length ? rows : [newSplitRow(preferredIds[0] ?? null)]);
  }, [progress, preferredIds, pos, byQty, partsLeft, splitDays, sheetTotal]);
  const startSplit = useCallback(() => {
    restartSplit(splitBy);
    setSplitOn(true);
    setGenError("");
  }, [restartSplit, splitBy]);
  // A forced split opens on the next free days / an empty line (part now, rest later).
  useEffect(() => {
    if (splitForced && splitPossible && splitRows.length === 0) {
      if (splitBy === "dates" && splitDays) restartSplit("dates");
      else setSplitRows([newSplitRow(preferredIds[0] ?? null)]);
    }
  }, [splitForced, splitPossible, splitRows.length, preferredIds, splitBy, splitDays, restartSplit]);
  const splitIssues = splitMode && progress
    ? (splitBy === "dates" && splitDays
      ? dateProblems(splitRows, pos, splitDays, sheetTotal)
      : splitProblems(splitRows, pos, { remaining: progress.remaining ?? 0, rate: progress.rate, byQty }))
    : [];
  const splitTotal = splitRows.reduce((s, r) =>
    s + partAmount(r, splitBy, byQty, progress?.rate ?? null, splitDays, sheetTotal), 0);

  const canGenerate = splitMode
    ? splitIssues.length === 0
    : !splitForced && (noPos || (!!selected && selected.selectable !== false));

  // Soft cross-check, never a block: a PO tagged to a DIFFERENT employee is
  // usually the expensive mistake here, but shared POs are legitimate.
  const mismatch = selected && selected.employee_id != null && !selected.employee_match;
  const isSuggested = selected && data?.suggested_po_id != null && selected.id === data.suggested_po_id;

  const generate = async () => {
    setGenerating(true);
    setGenError("");
    if (splitMode) {
      try {
        const splits = splitRows.map((r) => (splitBy === "dates"
          ? { po_id: r.po_id, start_date: r.start, end_date: r.end }
          : byQty
            ? { po_id: r.po_id, quantity: Number(r.qty) }
            : { po_id: r.po_id, amount: Number(r.amount) }));
        const res = await crmPost<{ invoices: any[] }>(`/api/timesheets/${timesheetId}/generate-invoice`,
          { splits, invoice_format: format, round_off: roundOff && !foreign });
        showToast(res.message || "Proformas raised");
        onGenerated();
        onClose();
      } catch (e: any) {
        setGenError(e?.message || "Failed to raise the Proformas");
      } finally {
        setGenerating(false);
      }
      return;
    }
    try {
      const li: any = calc?.line_items?.[0];
      const qtyN = Number(qtyStr);
      const rateN = Number(rateStr);
      const overrides: Record<string, number> = {};
      // Send overrides only when the reviewer actually changed something —
      // untouched values keep the server's computed calculation.
      if (li && Number.isFinite(qtyN) && qtyN > 0 && qtyN !== Number(li.total_billed_qty)) {
        overrides.quantity = qtyN;
      }
      if (li && Number.isFinite(rateN) && rateN > 0 && rateN !== Number(li.rate_per_unit)) {
        overrides.rate_per_unit = rateN;
      }
      const res = await crmPost<{ invoice: any; timesheet_id: number }>(
        `/api/timesheets/${timesheetId}/generate-invoice`,
        {
          ...(selected ? { po_id: selected.id } : {}),
          invoice_format: format,
          round_off: roundOff && !foreign,
          ...(Object.keys(overrides).length === 0 && roundPerDayOn && !foreign ? { round_per_day: true } : {}),
          ...overrides,
        },
      );
      showToast(res.message || "Proforma invoice raised");
      onGenerated();
      onClose();
    } catch (e: any) {
      setGenError(e?.message || "Failed to generate invoice");
    } finally {
      setGenerating(false);
    }
  };

  const openRateForm = (mode: "edit" | "add") => {
    const cur = data?.rate.current_rate_row;
    setRateMode(mode);
    setRateDate(mode === "edit" ? (cur?.effective_from || "") : "");
    setRateValue(mode === "edit" ? (cur?.rate != null ? String(cur.rate) : "") : "");
    setRateUnit(data?.rate.billing_unit || "");
  };

  const saveRate = async () => {
    const peId = data?.rate.project_employee_id;
    if (!peId || !rateDate || !(Number(rateValue) > 0)) {
      showToast("Enter both an Effective From date and a rate above zero", "err");
      return;
    }
    setSavingRate(true);
    try {
      // Unit first: the server relabels the whole rate history with it.
      if (rateUnit && rateUnit !== data?.rate.billing_unit) {
        await crmPut(`/api/projects/employees/${peId}/billing-unit`, { billing_unit: rateUnit });
      }
      if (rateMode === "edit" && data?.rate.current_rate_row) {
        await crmPut(`/api/projects/employees/${peId}/rates/${data.rate.current_rate_row.id}`,
          { effective_from: rateDate, rate: Number(rateValue) });
      } else {
        /* A future-dated rate must NOT become "current" yet — it takes over on
           its date. Only a rate starting today or earlier is current now. */
        const today = new Date().toISOString().slice(0, 10);
        await crmPost(`/api/projects/employees/${peId}/rates`,
          { effective_from: rateDate, rate: Number(rateValue), is_current_rate: rateDate <= today });
      }
      showToast(rateMode === "edit" ? "Rate updated" : "Rate added");
      setRateMode(null);
      await load();      // re-derive the month's rate + splits from the server
      onGenerated();     // parent refreshes its preview/list — amounts changed
    } catch (e: any) {
      showToast(e?.message || "Failed to save rate", "err");
    } finally {
      setSavingRate(false);
    }
  };

  // The figure the right-hand card prints and the PO drawdown is measured
  // against — the reviewer's qty × rate when both parse, else the server's.
  const li0: any = calc?.line_items?.[0];
  const qtyN = Number(qtyStr);
  const rateN = Number(rateStr);
  const edited = !!li0 && (qtyN !== Number(li0.total_billed_qty) || rateN !== Number(li0.rate_per_unit));
  // Untouched → the server's amount (a part month bills days × per-day, which a
  // 4-dp qty × monthly rate does not reproduce — 0.9677 × ₹2,60,000 ≠ ₹2,51,613).
  const liveAmount = edited && Number.isFinite(qtyN) && Number.isFinite(rateN)
    ? Math.round(qtyN * rateN * 100) / 100 : Number(li0?.amount ?? calc?.totals?.sub_total ?? 0);
  /* Per-day round off (24 Oct 2026): offered on a part month of a Monthly /
     Yearly rate, one PO, qty / rate untouched. The server applies the same rule. */
  const perDayPlan = !splitMode && !edited ? roundPerDay(li0) : null;
  const perDayActive = roundPerDayOn && !!perDayPlan && !foreign;
  const shownAmount = perDayActive ? perDayPlan!.amount : liveAmount;
  const balanceAfter = selected && selected.balance_value != null ? selected.balance_value - shownAmount : null;
  const reissue = !!data?.returned_proforma;
  const title = reissue ? "Reissue proforma invoice" : "Raise proforma invoice";
  const month = data ? monthLabel(data.rate.month) : "";
  const footerHint = splitMode
    ? (splitIssues.length
      ? <span className="text-warning">{splitIssues[0]}</span>
      : <span>{splitRows.length} Proforma{splitRows.length === 1 ? "" : "s"} · {inr(splitTotal)} before GST</span>)
    : splitForced
    ? <span className="text-warning">{splitBlocked ? "No more parts can be raised on this timesheet" : "This timesheet is split across POs — raise the rest as another part"}</span>
    : !canGenerate
    ? <span className="text-warning">Pick the purchase order this invoice draws from</span>
    : balanceAfter != null && balanceAfter < 0
      ? <span className="text-danger">This PO cannot cover the invoice — {inr(Math.abs(balanceAfter))} short</span>
      : edited ? <span className="text-warning">Qty / rate edited — the change is logged</span> : "Ctrl + Enter to raise";
  const rateForm = rateMode !== null && data?.rate;
  useCtrlEnter(() => { if (canGenerate && !generating && !loading && rateMode === null) void generate(); });

  return (
    <Modal
      title={title}
      xl
      onClose={() => { if (!generating) onClose(); }}
      dirty={edited || rateMode !== null || (splitMode && splitRows.some((r) => r.qty || r.amount || r.start || r.end))}
      hero={
        <DialogHero tone="amber" icon={Receipt} eyebrow="Proforma invoice" title={title}
          subtitle="Confirm the customer's format, the rate this month bills at and the PO it draws from. Finance generates the tax invoice from this Proforma."
          person={data?.timesheet_employee_name
            ? { name: data.timesheet_employee_name, meta: [data.project_name, data.customer_name].filter(Boolean).join(" · ") || undefined }
            : null}
          chips={month ? <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/20">{month}</span> : null}
          flow={{ steps: ["Timesheet approved", reissue ? "Proforma reissued" : "Proforma raised", "Finance checks", "Tax invoice"], current: 1 }} />
      }
      footer={loading || error ? undefined : (
        <div className="space-y-2">
          {genError && (
            <div role="alert" className="rounded-card border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
              {genError}
              {/PO balance/i.test(genError) && selected && (
                <div className="mt-1 text-xs font-normal">
                  {selected.po_number} has {inr(selected.balance_value)} left — less than this invoice's total.
                  Pick another PO, or top up / re-allocate this one under Purchase Orders.
                </div>
              )}
            </div>
          )}
          <DialogActions tone="amber" icon={FilePlus2}
            label={splitMode
              ? `Raise ${splitRows.length} Proforma${splitRows.length === 1 ? "" : "s"}`
              : reissue ? "Reissue Proforma" : "Raise Proforma Invoice"} busyLabel="Raising…"
            busy={generating} disabled={!canGenerate} onCancel={onClose} onConfirm={generate} hint={footerHint} />
        </div>
      )}
    >
      {loading ? (
        <Spinner label="Loading PO options…" />
      ) : error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-4">
            {data?.returned_proforma && (
              <div className="flex items-start gap-3 rounded-card border px-4 py-3 text-sm" style={{ borderColor: PROFORMA_COLOR, background: "#fff7ed", color: "#7c2d12" }}>
                <AlertTriangle size={18} className="mt-0.5 shrink-0" style={{ color: PROFORMA_COLOR }} aria-hidden />
                <div className="min-w-0">
                  <div className="font-bold" style={{ color: PROFORMA_COLOR }}>Finance returned {data.returned_proforma.invoice_number}</div>
                  {data.returned_proforma.reason && <p className="mt-0.5">{data.returned_proforma.reason}</p>}
                  <p className="mt-1 text-xs">Raising it again replaces the returned document under the same number.</p>
                </div>
              </div>
            )}

            {/* Invoice format FIRST (23 Sep 2026): the customer-specific column
                choice is what the GM is here to confirm; the PI number is assigned
                by the server and Finance types the tax number at conversion. */}
            <DialogSection n={1} title="Invoice format for this customer" tone="amber" done
              hint="Which optional columns this customer's document prints. Confirmed here, remembered on the customer for next month; Finance can still correct it.">
              <InvoiceFormatPicker value={format} onChange={setFormat} />
              {!foreign && <div className="mt-2"><RoundOffToggle value={roundOff} onChange={setRoundOff} /></div>}
            </DialogSection>

            {data?.rate && (
              <DialogSection n={2} title={`Rate this month bills at — ${month}`} tone="amber" done={data.rate.rate != null && data.rate.rate > 0}
                hint={data.rate.source}
                action={data.rate.project_employee_id != null && rateMode === null ? (
                  <div className="flex gap-1.5">
                    {data.rate.current_rate_row && (
                      <button type="button" className={`${btnSecondary} !h-8 !px-2.5 text-xs`}
                        title="Adjust the rate this month bills from" onClick={() => openRateForm("edit")}>
                        Edit rate
                      </button>
                    )}
                    <button type="button" className={`${btnSecondary} !h-8 !px-2.5 text-xs`}
                      title="Start a new rate from a new Effective From date" onClick={() => openRateForm("add")}>
                      Add rate
                    </button>
                  </div>
                ) : undefined}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="text-2xl font-bold tabular-nums text-primary">
                      {inr(data.rate.rate)}
                      <span className="ml-2 text-sm font-semibold text-secondary">{UNIT_LABELS[data.rate.billing_unit] || data.rate.billing_unit}</span>
                    </div>
                    {data.rate.rate_split && (
                      <div className="mt-1.5 space-y-0.5 text-xs text-secondary">
                        <div className="font-semibold text-warning">Rate changes mid-month — billed per stretch:</div>
                        {data.rate.sub_periods.map((s, i) => (
                          <div key={i}>{dShort(s.from)} – {dShort(s.to)}: {inr(s.rate)}</div>
                        ))}
                      </div>
                    )}
                  </div>
                  {data.rate.current_rate_row && (
                    <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
                      In force since {dShort(data.rate.current_rate_row.effective_from)}
                    </span>
                  )}
                </div>
                {rateMode === null && <div className="mt-2"><RateUnitWarning line={li0} /></div>}
                {rateForm && (
                  <div className="mt-3 rounded-card border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
                    <div className="text-xs font-bold text-primary">{rateMode === "edit" ? "Edit the current rate" : "Add a new rate"}</div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {rateMode === "edit"
                        ? "Changes the stored Commercial Details row this month bills from."
                        : "The previous rate automatically ends the day before this one starts."}
                    </p>
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <Field label="Effective from" required>
                        <input type="date" className={inputCls} value={rateDate} onChange={(e) => setRateDate(e.target.value)} />
                      </Field>
                      <Field label="Priced per" required>
                        <select className={inputCls} value={rateUnit} onChange={(e) => setRateUnit(e.target.value)}>
                          {BILLING_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                        </select>
                      </Field>
                      <Field label={`Rate (${UNIT_LABELS[rateUnit] || rateUnit})`} required>
                        <input type="number" min={0} step="0.01" className={inputCls} value={rateValue}
                          onChange={(e) => setRateValue(e.target.value)} placeholder="0.00" />
                      </Field>
                    </div>
                    {rateUnit && rateUnit !== data.rate.billing_unit && (
                      <p className="mt-2 text-[11px] font-semibold text-warning">
                        Changes the unit of EVERY rate for this employee on this project; approved sheets not yet invoiced are recalculated.
                      </p>
                    )}
                    <div className="mt-2 flex justify-end gap-2">
                      <button type="button" className={`${btnSecondary} !px-2.5 !py-1 text-xs`} onClick={() => setRateMode(null)} disabled={savingRate}>Cancel</button>
                      <button type="button" className={`${btnPrimary} !px-2.5 !py-1 text-xs`} onClick={saveRate} disabled={savingRate}>
                        {savingRate ? "Saving…" : rateMode === "edit" ? "Save rate" : "Add rate"}
                      </button>
                    </div>
                  </div>
                )}
              </DialogSection>
            )}

            <DialogSection n={3} title={splitMode ? "Purchase orders it draws from — one Proforma each" : "Purchase order it draws from"}
              tone="amber" done={canGenerate}
              hint={noPos ? undefined : splitMode
                ? (splitBy === "dates"
                  ? "Give each PO the days it pays for — e.g. 1–29 on the first PO, 30–31 on the next. Leave days for later if the next PO is not in yet."
                  : byQty
                    ? "Put the hours / days each PO carries. Leave some for later if the next PO is not in yet."
                    : "Put the amount (before GST) each PO carries. Leave some for later if the next PO is not in yet.")
                : "The PO is drawn at conversion by the value before GST. This employee's POs come first."}>
              {splitPossible && !splitForced && (
                /* The choice is a pair of cards at the top of the step — not a
                   small toggle in the corner, which users missed after the
                   20 Oct deploy. */
                <div role="group" aria-label="One PO or several" className="mb-3 grid gap-2 sm:grid-cols-2">
                  {([
                    { on: !splitMode, title: "One invoice on one PO", sub: "The whole period on a single purchase order",
                      act: () => { setSplitOn(false); setGenError(""); } },
                    { on: splitMode, title: "Split across POs", sub: "A PO ran out mid-month? 1–29 on one PO, 30–31 on another — one invoice each",
                      act: () => (splitMode ? undefined : startSplit()) },
                  ]).map((c) => (
                    <button key={c.title} type="button" aria-pressed={c.on} onClick={c.act}
                      className={`rounded-card border-2 px-3 py-2.5 text-left transition-colors ${c.on
                        ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30" : "border-subtle bg-surface-1 hover:bg-surface-2"}`}>
                      <span className="block text-sm font-bold text-primary">{c.title}</span>
                      <span className="block text-[11px] text-muted">{c.sub}</span>
                    </button>
                  ))}
                </div>
              )}
              {splitMode && progress ? (
                <SplitAcrossPos rows={splitRows} onChange={(rows) => { setSplitRows(rows); setGenError(""); }}
                  pos={pos} progress={progress} preferredIds={preferredIds} maxRows={partsLeft}
                  splitBy={splitBy} splitDays={splitDays} splitByLocked={splitByLocked}
                  onSplitByChange={(by) => { setSplitBy(by); setGenError(""); restartSplit(by); }} />
              ) : splitBlocked ? (
                <div role="alert" className="flex items-start gap-2 rounded-card border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
                  <span>{inr(progress?.remaining)} is still to bill on this timesheet. {splitBlocked}</span>
                </div>
              ) : noPos ? (
                <div className="rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                  This customer has no purchase orders — the invoice will be generated without a PO.
                </div>
              ) : (
                <div className="space-y-3">
                  {/* The picker (30 Sep 2026): this employee's POs first — tagged to
                      them or billed for them before — then the project's, then the
                      whole book; search, live / expired, sort. Expired POs stay
                      selectable (billing often continues while a renewal is signed);
                      only cancelled POs are off. */}
                  <PoPicker pos={pos} value={poId ? Number(poId) : null}
                    onChange={(id) => { setPoId(String(id)); setGenError(""); }}
                    employeeName={data?.timesheet_employee_name}
                    suggestedId={data?.suggested_po_id}
                    monthLabel={month || undefined} />
                  {isSuggested && (
                    <div className="flex items-start gap-2 rounded-card border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Check size={14} className="mt-px shrink-0" aria-hidden />
                      Suggested automatically — this PO is raised for {data?.timesheet_employee_name || "this employee"} and covers this month. Just verify and raise.
                    </div>
                  )}
                  {mismatch && (
                    <div className="flex items-start gap-2 rounded-card border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                      <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden />
                      <span>This PO is raised for <b>{selected!.employee_name}</b>, not <b>{data?.timesheet_employee_name || "this timesheet's employee"}</b>. You can still use it (shared POs are fine) — just make sure it's the PO you mean to draw down.</span>
                    </div>
                  )}
                  {selected && balanceAfter != null && balanceAfter < 0 && splitPossible && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
                      <span className="flex items-start gap-2">
                        <AlertTriangle size={14} className="mt-px shrink-0" aria-hidden />
                        <span>{selected.po_number} covers only <b>{inr(selected.balance_value)}</b> of {inr(liveAmount)}. Bill what it covers on it and the rest on another PO — now or when the next PO comes in.</span>
                      </span>
                      <button type="button" onClick={startSplit}
                        className="inline-flex h-7 items-center rounded-full bg-amber-600 px-3 text-[11px] font-bold text-white hover:bg-amber-700">
                        Split across POs
                      </button>
                    </div>
                  )}
                  {selected && (
                    <div className="rounded-card border border-subtle bg-surface-1 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-sm font-bold text-primary">
                          {selected.po_number}{selected.po_type ? <span className="ml-1.5 text-xs font-semibold text-muted">· {selected.po_type}</span> : null}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {selected.expired && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Expired</span>}
                          <StatusBadge status={selected.status} />
                        </div>
                      </div>
                      <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-4">
                        <PoStat label="PO value" value={inr(selected.total_value)} />
                        <PoStat label="Used" value={inr(selected.used_value)} />
                        <PoStat label="Balance" value={inr(selected.balance_value)} tone="ok" />
                        <PoStat label="Period" value={`${dShort(selected.start_date)}${selected.end_date ? ` – ${dShort(selected.end_date)}` : ""}`} />
                        {selected.employee_name && <PoStat label="Raised for" value={selected.employee_name} />}
                        {selected.project_allocated != null && (
                          <PoStat label="This project" value={`${inr(selected.project_used)} of ${inr(selected.project_allocated)}`} />
                        )}
                      </dl>
                    </div>
                  )}
                </div>
              )}
            </DialogSection>
          </div>

          <aside className="space-y-3 lg:sticky lg:top-0 lg:self-start">
            {splitMode && progress ? (
              <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
                <div className="border-b border-subtle bg-surface-2 px-4 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted">This timesheet is billed as</p>
                  <p className="mt-0.5 text-sm font-semibold text-primary">{li0?.description || "One Proforma per PO"}</p>
                </div>
                <div className="space-y-2 p-4 text-xs">
                  <div className="flex justify-between"><span className="text-secondary">Whole timesheet</span><b className="tabular-nums">{inr(progress.total)}</b></div>
                  {progress.parts.filter((p) => !p.returned_at).map((p) => (
                    <div key={p.id} className="flex justify-between text-muted">
                      <span>Part {p.split_no ?? "—"} · {p.invoice_number}
                        {p.split_start && p.split_end ? ` · ${fmtShort(p.split_start)} – ${fmtShort(p.split_end)}` : ""}</span>
                      <span className="tabular-nums">{inr(p.sub_total)}</span>
                    </div>
                  ))}
                  {splitRows.map((r, i) => {
                    const po = pos.find((p) => p.id === r.po_id);
                    return (
                      <div key={r.key} className="flex justify-between font-semibold text-primary">
                        <span>Part {progress.parts.filter((p) => !p.returned_at).length + i + 1} · {po?.po_number || "pick a PO"}
                          {splitBy === "dates" && r.start && r.end ? ` · ${fmtShort(r.start)} – ${fmtShort(r.end)}` : ""}</span>
                        <span className="tabular-nums">{inr(partAmount(r, splitBy, byQty, progress.rate, splitDays, progress.total ?? 0))}</span>
                      </div>
                    );
                  })}
                  <div className="flex items-baseline justify-between border-t border-subtle pt-2">
                    <span className="font-semibold text-secondary">Raised now (before GST)</span>
                    <span className="text-xl font-bold tabular-nums text-primary">{inr(splitTotal)}</span>
                  </div>
                  <div className="flex justify-between rounded-control bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-800 dark:bg-sky-950/40 dark:text-sky-300">
                    <span>Left to bill later</span>
                    <span className="tabular-nums">{inr(Math.max(0, (progress.remaining ?? 0) - splitTotal))}</span>
                  </div>
                  <p className="text-[11px] text-muted">Each part gets its own Proforma, GST and PO; the parts always add back to the figures frozen at approval.</p>
                </div>
              </div>
            ) : li0 ? (
              <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
                <div className="border-b border-subtle bg-surface-2 px-4 py-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted">This invoice will be raised as</p>
                  <p className="mt-0.5 text-sm font-semibold text-primary">{li0.description}</p>
                </div>
                <div className="space-y-3 p-4">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-muted">Qty</span>
                      <input type="number" min={0} step="0.01" className={`${inputCls} text-sm tabular-nums`}
                        value={qtyStr} onChange={(e) => setQtyStr(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-[11px] font-semibold text-muted">Rate</span>
                      <input type="number" min={0} step="0.01" className={`${inputCls} text-sm tabular-nums`}
                        value={rateStr} onChange={(e) => setRateStr(e.target.value)} />
                    </label>
                  </div>
                  {(Number(li0.loss_of_pay_days || 0) > 0 || Number(li0.no_billing_days_excluded || 0) > 0) && (
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                      {Number(li0.loss_of_pay_days || 0) > 0 && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">LOP {li0.loss_of_pay_days} d</span>
                      )}
                      {Number(li0.no_billing_days_excluded || 0) > 0 && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                          title={li0.no_billing_until ? `Initial no-billing period runs until ${li0.no_billing_until}` : undefined}>
                          No-billing: {li0.no_billing_days_excluded} d excluded
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-baseline justify-between border-t border-subtle pt-3">
                    <span className="text-xs font-semibold text-secondary">Sub-total (before GST)</span>
                    <span className="text-xl font-bold tabular-nums text-primary">{inr(shownAmount)}</span>
                  </div>
                  {perDayPlan && !foreign && <RoundPerDayToggle value={roundPerDayOn} onChange={setRoundPerDayOn} plan={perDayPlan} />}
                  {balanceAfter != null && (
                    <div className={`rounded-card px-3 py-2 text-xs ${balanceAfter < 0
                      ? "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
                      : "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"}`}>
                      <div className="flex justify-between"><span>PO balance now</span><b className="tabular-nums">{inr(selected!.balance_value)}</b></div>
                      <div className="flex justify-between"><span>After this invoice</span><b className="tabular-nums">{inr(balanceAfter)}</b></div>
                    </div>
                  )}
                  {edited && (
                    <p className="text-[11px] font-semibold text-warning">
                      Edited from the computed calculation (qty {li0.total_billed_qty}, rate {inr(li0.rate_per_unit)}) — the change is recorded in the activity log.
                    </p>
                  )}
                  {/* Approval froze these figures. Silence here is what made the
                      old behaviour dangerous — a policy edit after approval used
                      to change the bill with nobody deciding it. */}
                  {(calc?.totals as any)?.figures_drifted ? (
                    <p className="rounded-control bg-amber-50 px-2.5 py-2 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
                      ⚠ Billing policy or calendar changed after approval. A live recompute now gives {inr((calc!.totals as any).live_sub_total)},
                      but the figures frozen at approval (shown here) are what will be billed. If the new figures are the intended ones, reject and re-approve this timesheet.
                    </p>
                  ) : (calc?.totals as any)?.frozen_at ? (
                    <p className="text-[11px] text-muted">
                      Figures frozen at approval
                      {(() => { const d = new Date((calc!.totals as any).frozen_at); return Number.isNaN(d.getTime()) ? "" : ` on ${d.toLocaleDateString()}`; })()}.
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="rounded-card border border-subtle bg-surface-1 p-4 text-xs text-muted">The invoice preview is still loading.</div>
            )}
            <WhatHappens tone="amber" title="What happens next" items={[
              { icon: Receipt, text: "A Proforma number (PI-…) is assigned; nothing is drawn from the PO yet." },
              { icon: Send, text: "Finance reviews it and generates the tax invoice — or returns it to you with a reason." },
              { icon: Check, text: "At conversion the PO is drawn by the value before GST; the format is remembered on the customer." },
            ]} />
          </aside>
        </div>
      )}
    </Modal>
  );
}

function PoStat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: "ok" }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className={`truncate font-semibold tabular-nums ${tone === "ok" ? "text-success" : "text-primary"}`}>{value}</dd>
    </div>
  );
}

function InvoiceDetailsSection({
  timesheetId, showToast, summary, sheet,
}: {
  timesheetId: number;
  showToast: (msg: string, kind?: "ok" | "err") => void;
  summary?: Summary | null;
  /** Who / which month — the breakdown pop-up's header (20 Oct 2026). */
  sheet?: BreakdownSheet;
}) {
  const [showBreakdown, setShowBreakdown] = useState(false);
  // The GM raises the PROFORMA (23 Sep 2026); Finance converts it on the invoice page.
  // An approval button — decided by the server's `me.approvals`, not a tab grant.
  const canInvoice = useCanApprove("timesheet.generate_invoice");
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<InvoicePreview | null>(null);
  const [selectingPo, setSelectingPo] = useState(false);

  const [recalcBusy, setRecalcBusy] = useState(false);
  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<InvoicePreview>(`/api/timesheets/${timesheetId}/invoice-preview`);
      setPreview(res.data);
    } catch (e: any) {
      setPreview(null);
      setError(e?.message || "Failed to load invoice preview");
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [timesheetId]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !loaded) loadPreview();
  };

  const cell = "px-3 py-2";
  const breakdownBtn = (
    <button
      type="button"
      className={`${btnSecondary} !px-2.5 !py-1 text-xs whitespace-nowrap`}
      onClick={() => setShowBreakdown(true)}
      title="Days worked, paid days/hours, LOP, comp-off and tax behind this amount"
    >
      Breakdown
    </button>
  );
  const invoiceCell = preview?.linked_invoice ? (
    <span className="inline-flex flex-wrap items-center gap-2 whitespace-nowrap">
      {breakdownBtn}
      <CrmLink
        to={`invoices/${preview.linked_invoice.id}`}
        className={`rounded-control font-semibold text-brand-600 hover:underline dark:text-brand-300 ${focusRing}`}
      >
        {preview.linked_invoice.invoice_number}
      </CrmLink>
      <CrmLink
        to={`invoices/${preview.linked_invoice.id}/tax-invoice`}
        className={`rounded-control text-xs font-semibold text-sky-600 hover:underline dark:text-sky-300 ${focusRing}`}
      >
        {preview.linked_invoice.kind === "Proforma" ? "Proforma Invoice" : "Tax Invoice"}
      </CrmLink>
      {preview.linked_invoice.kind === "Proforma" ? (
        <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
          style={{ background: preview.linked_invoice.returned_at ? "#9a3412" : PROFORMA_COLOR }}
          title={preview.linked_invoice.returned_at
            ? `Returned by Finance: ${preview.linked_invoice.returned_reason || ""}`
            : "Awaiting Finance review"}>
          {preview.linked_invoice.returned_at ? "Proforma · returned" : "Proforma"}
        </span>
      ) : (
        <StatusBadge status={preview.linked_invoice.payment_status} />
      )}
    </span>
  ) : (
    breakdownBtn
  );

  const li: any = preview?.line_items?.[0] || null;
  const totals: any = preview?.totals || {};

  return (
    <div className="elev-1 overflow-hidden rounded-panel">
      {/* Payment breakdown popup — the WHY behind the invoice amount
          (redesigned 20 Oct 2026: the sheet · the rate · the bill). */}
      {showBreakdown && (
        <PaymentBreakdownModal
          loading={!preview}
          line={li}
          totals={totals}
          summary={summary}
          sheet={sheet}
          warning={<RateUnitWarning line={li} />}
          onClose={() => setShowBreakdown(false)}
        />
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className={`flex w-full items-center justify-between gap-2 rounded-panel px-4 py-3 text-left transition-colors duration-base ease-smooth hover:bg-surface-2 ${focusRing}`}
      >
        <span className="flex items-center gap-2 text-sm font-bold text-primary">
          <Receipt size={16} className="text-muted" aria-hidden /> Invoice Details
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-muted transition-transform duration-base ease-smooth ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="invoice-body"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-subtle px-4 py-4">
              {loading ? (
                <Spinner label="Loading invoice preview…" />
              ) : error ? (
                <ErrorBox error={error} onRetry={loadPreview} />
              ) : preview ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-max text-sm lg:min-w-0">
                      <thead>
                        <tr className="border-b border-subtle text-left text-xs font-bold uppercase tracking-wide text-muted">
                          <th className={cell}>S.No</th>
                          <th className={cell}>Description of Service</th>
                          <th className={`${cell} text-right`}>Monthly Cost</th>
                          <th className={`${cell} text-right`}>Total Billed Hour / Qty</th>
                          <th className={`${cell} text-right`}>
                            {(() => {
                              // The column holds the rate in its OWN unit — a monthly
                              // price under "Per Hour / Day" read as a tiny hourly rate.
                              const u = preview.line_items[0]?.billing_unit;
                              return u ? `Rate Per ${u === "Yearly" ? "Month" : unitWord(u)}` : "Rate Per Unit";
                            })()}
                          </th>
                          <th className={`${cell} text-right`}>Leave</th>
                          <th className={`${cell} text-right`}>Comp-off</th>
                          <th className={`${cell} text-right`}>LOP</th>
                          <th className={`${cell} text-right`}>Amount</th>
                          <th className={cell}>Invoice</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.line_items.length === 0 && (
                          <tr>
                            <td colSpan={10} className="px-4 py-6 text-center text-muted">No invoice line items</td>
                          </tr>
                        )}
                        {preview.line_items.map((li) => (
                          <tr key={li.s_no} className="border-b border-subtle">
                            <td className={`${cell} text-muted`}>{li.s_no}</td>
                            <td className={`${cell} font-semibold text-primary`}>{li.description}</td>
                            <td className={`${cell} text-right text-secondary`}>{inr(li.monthly_cost)}</td>
                            <td className={`${cell} text-right text-secondary`}>{li.total_billed_qty}</td>
                            <td className={`${cell} text-right text-secondary`}>{inr(li.rate_per_unit)}</td>
                            <td className={`${cell} text-right text-secondary`}>{li.leave_billable_days}</td>
                            <td className={`${cell} text-right text-secondary`}>{li.comp_off_billable_qty ?? 0}</td>
                            <td className={`${cell} text-right text-secondary`}>{li.loss_of_pay_days ?? 0}</td>
                            <td className={`${cell} text-right font-semibold text-primary`}>{inr(li.amount)}</td>
                            <td className={cell}>{invoiceCell}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-strong">
                          <td colSpan={8} className={`${cell} text-right text-xs font-bold uppercase tracking-wide text-muted`}>
                            Sub-total
                          </td>
                          <td className={`${cell} text-right text-base font-bold text-primary`}>
                            {inr(preview.totals.sub_total)}
                          </td>
                          <td className={cell} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                  {preview.line_items[0]?.rate_unit_warning && (
                    <div className="mt-3"><RateUnitWarning line={preview.line_items[0]} /></div>
                  )}
                  {preview.billing_progress?.split && (
                    <SplitPartsList progress={preview.billing_progress} invoices={preview.invoices || []} />
                  )}
                  {canInvoice && (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                      {/* Approved but not invoiced: re-freeze against the CURRENT
                          policy after a branch-policy fix (11 Sep 2026). */}
                      {preview.can_generate && (
                        <button
                          className={btnSecondary}
                          disabled={recalcBusy}
                          title="Recompute the frozen figures against the current Leave & Holiday Billing Policy"
                          onClick={async () => {
                            setRecalcBusy(true);
                            try {
                              const r = await crmPost<any>(`/api/timesheets/${timesheetId}/recalculate`, {});
                              showToast(r.message || "Recalculated");
                              await loadPreview();
                            } catch (e: any) {
                              showToast(e?.message || "Recalculate failed", "err");
                            } finally {
                              setRecalcBusy(false);
                            }
                          }}
                        >
                          <RefreshCw size={15} /> {recalcBusy ? "Recalculating…" : "Recalculate with current policy"}
                        </button>
                      )}
                      <span className="text-xs text-muted">
                        Opens a review popup: confirm the customer's invoice format, verify or edit Qty and
                        Rate, pick the funding PO, then raise the proforma — Finance generates the original
                        invoice from it.
                      </span>
                      {/* Opens the verification dialog — format + editable
                          calculation + PO selection. Nothing is created until
                          all three are confirmed there. */}
                      <button
                        className={btnPrimary}
                        disabled={!preview.can_generate}
                        onClick={() => setSelectingPo(true)}
                      >
                        <FilePlus2 size={15} />
                        {preview.billing_progress?.split
                          ? "Raise the rest…"
                          : preview.linked_invoice?.returned_at ? "Reissue Proforma…" : "Verify & Raise Proforma…"}
                      </button>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {selectingPo && (
        <PoSelectModal
          timesheetId={timesheetId}
          onClose={() => setSelectingPo(false)}
          onGenerated={loadPreview}
          showToast={showToast}
        />
      )}
    </div>
  );
}

/** A timesheet billed on several POs (0141): one line per part — document,
 * PO, its share, its status — and what is still to bill. */
function SplitPartsList({ progress, invoices }: { progress: BillingProgress; invoices: InvoiceRef[] }) {
  const parts = invoices.filter((i) => i.split_no != null).sort((a, b) => (a.split_no ?? 0) - (b.split_no ?? 0));
  const unit = progress.billing_unit === "Daily" ? "days" : progress.billing_unit === "Hourly" ? "h" : "";
  const pct = progress.total ? Math.min(100, Math.round((progress.invoiced / progress.total) * 100)) : 0;
  return (
    <div className="mt-4 rounded-card border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-900 dark:bg-amber-950/20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold uppercase tracking-wide text-amber-800 dark:text-amber-300">
          Billed on {parts.length} PO{parts.length === 1 ? "" : "s"}
        </div>
        <div className="text-xs text-secondary">
          {inr(progress.invoiced)} of {inr(progress.total)} billed
          {(progress.remaining ?? 0) > 0.005 && <> · <b className="text-warning">{inr(progress.remaining)} still to bill</b></>}
          {progress.fully_billed && <> · <b className="text-success">fully billed</b></>}
        </div>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-1" aria-hidden>
        <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-600" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-3 space-y-1.5">
        {parts.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-surface-1 px-3 py-2 text-sm">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-amber-600 text-[11px] font-bold text-white">{p.split_no}</span>
            <CrmLink to={`invoices/${p.id}`} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">{p.invoice_number}</CrmLink>
            <span className="text-xs text-muted">{p.po_number ? `PO ${p.po_number}` : "No PO"}</span>
            {p.split_start && p.split_end
              ? <span className="text-xs font-semibold text-secondary">{fmtShort(p.split_start)} – {fmtShort(p.split_end)}</span>
              : p.split_qty != null && unit && <span className="text-xs text-secondary">{p.split_qty} {unit}</span>}
            <span className="ml-auto font-semibold tabular-nums text-primary">{inr(p.sub_total)}</span>
            {p.kind === "Proforma"
              ? <span className="rounded-full px-2 py-0.5 text-[11px] font-bold text-white" style={{ background: p.returned_at ? "#9a3412" : PROFORMA_COLOR }}>
                  {p.returned_at ? "Proforma · returned" : "Proforma"}
                </span>
              : <StatusBadge status={p.payment_status} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------------------------------------- activity log */

type ActivityEntry = {
  id: number;
  comment: string | null;
  timestamp: string | null;
  action_type: string | null;
  user: string | null;
  user_id: number | null;
};

/** Collapsible "Activity History" card — lazily loads the timesheet audit
 * trail on first open (same pattern as the Invoice Details section). */
function ActivityHistorySection({ timesheetId }: { timesheetId: number }) {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<ActivityEntry[]>([]);

  const loadLog = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<ActivityEntry[]>(`/api/timesheets/${timesheetId}/activity-log`);
      setRows(res.data || []);
    } catch (e: any) {
      setRows([]);
      setError(e?.message || "Failed to load activity history");
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [timesheetId]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !loaded) loadLog();
  };

  const cell = "px-3 py-2";

  return (
    <div className="elev-1 overflow-hidden rounded-panel">
      <button
        type="button"
        aria-expanded={open}
        onClick={toggle}
        className={`flex w-full items-center justify-between gap-2 rounded-panel px-4 py-3 text-left transition-colors duration-base ease-smooth hover:bg-surface-2 ${focusRing}`}
      >
        <span className="flex items-center gap-2 text-sm font-bold text-primary">
          <History size={16} className="text-muted" aria-hidden /> Activity History
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-muted transition-transform duration-base ease-smooth ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="activity-body"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-subtle px-4 py-4">
              {loading ? (
                <Spinner label="Loading activity history…" />
              ) : error ? (
                <ErrorBox error={error} onRetry={loadLog} />
              ) : rows.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-muted">No activity recorded yet</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-sm lg:min-w-0">
                    <thead>
                      <tr className="border-b border-subtle text-left text-xs font-bold uppercase tracking-wide text-muted">
                        <th className={cell}>Comment</th>
                        <th className={cell}>Date-Time</th>
                        <th className={cell}>Action</th>
                        <th className={cell}>User</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((a) => (
                        <tr key={a.id} className="border-b border-subtle">
                          <td className={`${cell} text-secondary`}>{a.comment || "—"}</td>
                          <td className={`${cell} whitespace-nowrap text-secondary`}>
                            {fmtDateTime12(a.timestamp)}
                          </td>
                          <td className={cell}>
                            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-secondary ring-1 ring-inset ring-black/5 dark:ring-white/10">
                              {pretty(a.action_type)}
                            </span>
                          </td>
                          <td className={`${cell} font-semibold text-primary`}>{a.user || (a.user_id ? `#${a.user_id}` : "—")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ---------------------------------------------------------------- RMG report tabs */

function groupByProjectTitle<T extends { project_title?: string | null }>(rows: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  rows.forEach((r) => {
    const key = r.project_title || "Other";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(r);
  });
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

function filterReportRows(
  rows: ReportRow[],
  opts: { search: string; month: string; year: string; status?: string },
): ReportRow[] {
  const q = opts.search.trim().toLowerCase();
  return rows.filter((r) => {
    if (opts.month && String(r.month) !== opts.month) return false;
    if (opts.year && String(r.year) !== opts.year) return false;
    if (opts.status && (r.status || "") !== opts.status) return false;
    if (!q) return true;
    const hay = [
      r.project_title, r.project_employee_name, r.customer_name, r.project_type,
      r.status, r.status_label, r.timesheet_period,
    ].map((x) => String(x || "").toLowerCase()).join(" ");
    return hay.includes(q);
  });
}

function ReportListFilters({
  search, setSearch, month, setMonth, year, setYear,
  status, setStatus, statusOptions,
  searchPlaceholder = "Search project, employee, customer…",
}: {
  search: string;
  setSearch: (v: string) => void;
  month: string;
  setMonth: (v: string) => void;
  year: string;
  setYear: (v: string) => void;
  status?: string;
  setStatus?: (v: string) => void;
  statusOptions?: string[];
  searchPlaceholder?: string;
}) {
  const now = new Date();
  const years: number[] = [];
  for (let y = now.getFullYear() + 1; y >= now.getFullYear() - 4; y--) years.push(y);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        type="search"
        className={`${inputCls} !w-64`}
        placeholder={searchPlaceholder}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Search timesheets"
      />
      <select className={`${inputCls} !w-36`} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Filter month">
        <option value="">All months</option>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      <select className={`${inputCls} !w-28`} value={year} onChange={(e) => setYear(e.target.value)} aria-label="Filter year">
        <option value="">All years</option>
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      {setStatus && statusOptions && (
        <select className={`${inputCls} !w-40`} value={status || ""} onChange={(e) => setStatus(e.target.value)} aria-label="Filter status">
          <option value="">All statuses</option>
          {statusOptions.map((s) => <option key={s} value={s}>{tsStatusLabel(s)}</option>)}
        </select>
      )}
    </div>
  );
}

const REPORT_TH = "border-b border-subtle bg-surface-2/60 text-left text-[11px] font-bold uppercase tracking-wide text-muted";

/** Worked hours · billable days · leave, stacked — one cell instead of four columns. */
function HoursCell({ r }: { r: ReportRow }) {
  return (
    <span className="inline-flex flex-col text-xs leading-relaxed">
      <span><b className="tabular-nums text-primary">{num(r.total_hours_worked)}</b> <span className="text-muted">h worked</span></span>
      <span><b className="tabular-nums text-success">{num(r.actual_billable_day)}</b> <span className="text-muted">billable days</span>
        {r.actual_billable_hours != null && <span className="text-muted"> · {num(r.actual_billable_hours)} h</span>}</span>
      {(Number(r.total_leave_days || 0) > 0 || Number(r.total_leave_billable_days || 0) > 0) && (
        <span className="text-muted">Leave {num(r.total_leave_days)}{Number(r.total_leave_billable_days || 0) > 0 ? ` (${num(r.total_leave_billable_days)} billable)` : ""}</span>
      )}
    </span>
  );
}

function TimesheetDueReport({
  showToast, onAdd,
}: {
  showToast: (msg: string, kind?: "ok" | "err") => void;
  onAdd: (row: ReportRow) => void;
}) {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<ReportRow[]>("/api/timesheets/reports/due");
      setRows(res.data || []);
    } catch (e: any) {
      setError(e?.message || "Failed to load due report");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const cell = "px-3 py-2";
  const filtered = useMemo(
    () => filterReportRows(rows, { search, month, year }),
    [rows, search, month, year],
  );
  const groups = groupByProjectTitle(filtered);
  const hasFilters = !!(search.trim() || month || year);

  if (loading) return <Spinner label="Loading timesheet due report…" />;
  if (error) return <ErrorBox error={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <ReportListFilters
        search={search} setSearch={setSearch}
        month={month} setMonth={setMonth}
        year={year} setYear={setYear}
      />
      {groups.length === 0 ? (
        <div className="rounded-panel border border-subtle px-4 py-8 text-center text-sm text-muted">
          {hasFilters
            ? "No due timesheets match your filters."
            : "No due timesheets — all assignments are submitted or approved."}
        </div>
      ) : groups.map(([title, items]) => (
        <div key={title} className="elev-1 overflow-hidden rounded-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle bg-surface-2/60 px-4 py-2.5">
            <span className="flex items-center gap-2 text-sm font-bold text-primary">
              <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden /> {title}
            </span>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              {items.length} due
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-max text-sm">
              <thead>
                <tr className={REPORT_TH}>
                  <th className={cell}>Employee</th>
                  <th className={cell}>Period</th>
                  <th className={cell}>Status</th>
                  <th className={`${cell} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r, i) => (
                  <tr key={`${r.project_id}-${r.employee_id}-${r.month}-${i}`} className="row-hover border-b border-subtle last:border-b-0">
                    <td className={cell}>
                      <TsIdentityCell employee={r.project_employee_name} project={pretty(r.project_type)} customer={r.customer_name} />
                    </td>
                    <td className={cell}>
                      <span className="text-sm font-semibold text-primary">{fmtDate(r.period_start)}</span>
                      <span className="mx-1 text-muted">→</span>
                      <span className="text-sm font-semibold text-primary">{fmtDate(r.period_end)}</span>
                    </td>
                    <td className={cell}><StatusBadge status={r.status_label || r.status} label={tsStatusLabel(r.status_label || r.status)} /></td>
                    <td className={`${cell} text-right`}>
                      {r.timesheet_id ? (
                        <CrmLink to={`timesheets/${r.timesheet_id}`} className={`${btnSecondary} !px-2.5 !py-1 text-xs`}>
                          Open
                        </CrmLink>
                      ) : (
                        <button type="button" className={`${btnPrimary} !px-2.5 !py-1 text-xs`} onClick={() => onAdd(r)}>
                          <Plus size={13} aria-hidden /> Add Timesheet
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

function SubmitForApprovalReport({ showToast }: { showToast: (msg: string, kind?: "ok" | "err") => void }) {
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<ReportRow[]>("/api/timesheets/reports/for-submission");
      setRows(res.data || []);
    } catch (e: any) {
      setError(e?.message || "Failed to load submission report");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async (r: ReportRow) => {
    const id = r.id ?? r.timesheet_id;
    if (!id) return;
    setBusyId(id);
    try {
      const res = await crmPost(`/api/timesheets/${id}/submit`);
      showToast(res.message || "Submitted for approval");
      await load();
    } catch (e: any) {
      showToast(e?.message || "Submit failed", "err");
    } finally {
      setBusyId(null);
    }
  };

  const cell = "px-3 py-2";
  const filtered = useMemo(
    () => filterReportRows(rows, { search, month, year, status }),
    [rows, search, month, year, status],
  );
  const hasFilters = !!(search.trim() || month || year || status);

  if (loading) return <Spinner label="Loading submission report…" />;
  if (error) return <ErrorBox error={error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <ReportListFilters
        search={search} setSearch={setSearch}
        month={month} setMonth={setMonth}
        year={year} setYear={setYear}
        status={status} setStatus={setStatus}
        statusOptions={["Draft", "Rejected"]}
      />
      <div className="elev-1 overflow-hidden rounded-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className={REPORT_TH}>
                <th className={cell}>Employee · project</th>
                <th className={cell}>Month</th>
                <th className={cell}>Status</th>
                <th className={cell}>Hours &amp; billing</th>
                <th className={`${cell} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted">
                    {hasFilters ? "No timesheets match your filters" : "No timesheets pending submission"}
                  </td>
                </tr>
              )}
              {filtered.map((r) => {
                const id = r.id ?? r.timesheet_id!;
                const isRejected = r.status === "Rejected";
                const reason = r.reason_for_rejection || r.rejection_reason;
                return (
                  <tr key={id} className="row-hover border-b border-subtle last:border-b-0">
                    <td className={cell}>
                      <TsIdentityCell employee={r.project_employee_name} project={r.project_title} customer={r.customer_name} />
                    </td>
                    <td className={cell}>
                      <button type="button" className="text-left" onClick={() => crmNavigate(`timesheets/${id}`)}>
                        <WorkMonth label={r.month_label || monthName(r.year, r.month) || "—"}
                          period={r.period_label} />
                      </button>
                    </td>
                    <td className={cell}>
                      <span className="inline-flex max-w-[18rem] flex-col gap-1">
                        <StatusBadge status={r.status} label={r.status_label || tsStatusLabel(r.status)} />
                        {isRejected && reason && <span className="text-[11px] leading-snug text-danger">{reason}</span>}
                      </span>
                    </td>
                    <td className={cell}><HoursCell r={r} /></td>
                    <td className={`${cell} text-right`}>
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          className={`${btnSecondary} !px-2.5 !py-1 text-xs`}
                          onClick={() => crmNavigate(`timesheets/${id}`)}
                          title="Open the timesheet to edit before submitting"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={`${btnPrimary} !px-2.5 !py-1 text-xs`}
                          disabled={busyId === id}
                          onClick={() => submit(r)}
                        >
                          <Send size={13} aria-hidden /> {busyId === id ? "…" : isRejected ? "Resubmit" : "Submit for Approval"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function TimesheetApprovalsReport({ showToast }: { showToast: (msg: string, kind?: "ok" | "err") => void }) {
  /* Who may decide, not who may look. HR keeps full visibility of this tab —
     they just get "Open" instead of "Review", because the decision is RMG's,
     Sales's or (via isSuperAdmin) Admin/CEO's. */
  // 23 Sep 2026 flow: the GM approves and raises the Proforma; Sales only
  // fills and submits. Approval buttons follow `me.approvals` (25 Sep 2026).
  const canAct = useCanApprove("timesheet.approve");
  const canInvoice = useCanApprove("timesheet.generate_invoice");
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  /* Approve / reject are no longer reachable from this list, and Generate
     Invoice now goes through the PO selection gate rather than firing
     directly — the reviewer names the funding PO first. */
  const [invoicingId, setInvoicingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<ReportRow[]>("/api/timesheets/reports/approvals");
      setRows(res.data || []);
    } catch (e: any) {
      setError(e?.message || "Failed to load approvals report");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const cell = "px-3 py-2";
  const filtered = useMemo(
    () => filterReportRows(rows, { search, month, year, status }),
    [rows, search, month, year, status],
  );
  const hasFilters = !!(search.trim() || month || year || status);

  if (loading) return <Spinner label="Loading approvals report…" />;
  if (error) return <ErrorBox error={error} onRetry={load} />;

  return (
    <>
      <div className="mb-4">
        <ReportListFilters
          search={search} setSearch={setSearch}
          month={month} setMonth={setMonth}
          year={year} setYear={setYear}
          status={status} setStatus={setStatus}
          statusOptions={["Submitted", "Approved"]}
        />
      </div>
      <div className="elev-1 overflow-hidden rounded-panel">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-sm">
            <thead>
              <tr className={REPORT_TH}>
                <th className={cell}>Employee · project</th>
                <th className={cell}>Month</th>
                <th className={cell}>Where it stands</th>
                <th className={cell}>Hours &amp; billing</th>
                <th className={cell}>Invoice</th>
                <th className={cell}>Attachments</th>
                <th className={`${cell} sticky right-0 bg-surface-2 text-right shadow-[-8px_0_12px_-10px_rgba(15,23,42,0.35)]`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted">
                    {hasFilters ? "No timesheets match your filters" : "No timesheets awaiting approval"}
                  </td>
                </tr>
              )}
              {filtered.map((r) => {
                const id = r.id ?? r.timesheet_id!;
                const submitted = r.status === "Submitted";
                const approved = r.status === "Approved";
                // A Proforma Finance RETURNED is raised again (replaced), so it does not block.
                const returnedProforma = r.invoice?.kind === "Proforma" && !!r.invoice?.returned_at;
                // A sheet split across POs with money left can raise the rest (0141).
                const bp = (r as any).billing_progress as TsBilling;
                const splitOpen = !!bp?.split && !bp?.fully_billed;
                const hasInvoice = !!r.invoice && !returnedProforma && !splitOpen;
                return (
                  <tr
                    key={id}
                    className="row-hover cursor-pointer border-b border-subtle transition-colors duration-micro ease-smooth active:bg-surface-0"
                    onClick={() => crmNavigate(`timesheets/${id}`)}
                    title="Open the full timesheet"
                  >
                    <td className={cell}>
                      <TsIdentityCell employee={r.project_employee_name} project={r.project_title || pretty(r.project_type)} customer={r.customer_name} />
                    </td>
                    <td className={cell}>
                      <WorkMonth label={r.month_label || monthName(r.year, r.month) || "—"}
                        period={r.period_label} />
                    </td>
                    <td className={cell}>
                      <span className="inline-flex flex-col gap-1">
                        <StatusBadge status={r.status} label={r.status_label || tsStatusLabel(r.status)} />
                        <TsMiniRail status={r.status} invoice={r.invoice} />
                      </span>
                    </td>
                    <td className={cell}><HoursCell r={r} /></td>
                    <td className={cell}><TsInvoiceCell invoice={r.invoice} billing={(r as any).billing_progress} status={r.status} /></td>
                    {/* Uploading or removing an attachment is its own intent too. */}
                    <td className={cell} onClick={(e) => e.stopPropagation()}>
                      <AttachmentList timesheetId={id} attachments={r.attachments} onChange={load} showToast={showToast} />
                    </td>
                    {/* stopPropagation: a button in here is its own intent — it
                        must not also open the row behind it. Same rule
                        DataTable applies to its selection checkbox. */}
                    <td className={`${cell} sticky right-0 bg-surface-1 text-right shadow-[-8px_0_12px_-10px_rgba(15,23,42,0.35)]`} onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap justify-end gap-1">
                        {/* Approve / Reject deliberately do NOT live here. A
                            decision taken off a summary row is a decision taken
                            without reading the timesheet, so the only route to
                            them is opening it — they sit at the foot of the
                            detail page, under the daily grid. */}
                        <button
                          type="button"
                          className={`${canAct && submitted ? btnPrimary : btnSecondary} !px-2 !py-1 text-xs`}
                          onClick={() => crmNavigate(`timesheets/${id}`)}
                          title={canAct && submitted
                            ? "Open the timesheet, review the entries, then approve or reject"
                            : "Open the timesheet"}
                        >
                          {canAct && submitted ? "Review" : "Open"}
                        </button>
                        {canInvoice && (
                          <button type="button"
                            className={`${btnSecondary} !px-2 !py-1 text-xs`}
                            disabled={!approved || hasInvoice}
                            title="Confirm the invoice format and funding PO, then raise the proforma"
                            onClick={() => setInvoicingId(id)}
                          >
                            {splitOpen ? "Raise the rest…" : returnedProforma ? "Reissue Proforma…" : "Raise Proforma…"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {invoicingId != null && (
        <PoSelectModal
          timesheetId={invoicingId}
          onClose={() => setInvoicingId(null)}
          onGenerated={load}
          showToast={showToast}
        />
      )}
    </>
  );
}

function AttachmentList({
  timesheetId, attachments, onChange, showToast,
}: {
  timesheetId: number;
  attachments?: AttachmentRow[];
  onChange: () => void;
  showToast: (msg: string, kind?: "ok" | "err") => void;
}) {
  const [local, setLocal] = useState<AttachmentRow[]>(attachments || []);
  useEffect(() => { setLocal(attachments || []); }, [attachments]);

  const refresh = async () => {
    try {
      const res = await crmGet<AttachmentRow[]>(`/api/timesheets/${timesheetId}/attachments`);
      setLocal(res.data || []);
      onChange();
    } catch { /* ignore */ }
  };

  return (
    <div className="flex flex-col gap-1 min-w-[10rem]">
      {local.map((a) => (
        <span key={`${a.id}-${a.file_url}`} className="flex items-center gap-1 text-xs">
          <FileLink url={a.file_url} label={a.file_name || "File"} />
          {a.id != null && (
            <button type="button" className="text-danger hover:underline" onClick={async () => {
              try {
                await crmDelete(`/api/timesheets/attachments/${a.id}`);
                showToast("Attachment removed");
                await refresh();
              } catch (e: any) {
                showToast(e?.message || "Delete failed", "err");
              }
            }}>×</button>
          )}
        </span>
      ))}
      <FileUploadButton
        path={`/api/timesheets/${timesheetId}/attachments`}
        label="Upload"
        onDone={() => { showToast("Uploaded"); refresh(); }}
        onError={(m) => showToast(m, "err")}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- timesheet due */

type DueRow = {
  employee_id: number;
  employee_name: string | null;
  project_id: number;
  project_title: string | null;
  month: number;
  year: number;
  status: "Missing" | "Draft" | "Rejected" | string;
};

/** "Timesheet Due" panel on the list view (HR / Finance / Admin): assignments
 * lacking a Submitted/Approved timesheet for a month/year, with an on-demand
 * "Send Reminders" action (HR/Admin) that bell-notifies the employees. */
function TimesheetDuePanel({ showToast }: { showToast: (msg: string, kind?: "ok" | "err") => void }) {
  const canView = useCanAct("timesheets", "view", useHasRole("HR", "Finance", "RMG"));
  const canRemind = useCanAct("timesheets", "edit", useHasRole("HR"));
  const reduce = useReducedMotion();
  const now = new Date();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [rows, setRows] = useState<DueRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reminding, setReminding] = useState(false);

  const loadDue = useCallback(async (m: number, y: number) => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<DueRow[]>(`/api/timesheets/due${qs({ month: m, year: y })}`);
      setRows(res.data || []);
    } catch (e: any) {
      setRows([]);
      setError(e?.message || "Failed to load due timesheets");
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  // Lazy-load on first open; reload when the period changes while open.
  useEffect(() => {
    if (open) loadDue(month, year);
  }, [open, month, year, loadDue]);

  if (!canView) return null;

  const remind = async () => {
    setReminding(true);
    try {
      const res = await crmPost<{ due: number; notified: number }>(
        `/api/timesheets/due/remind${qs({ month, year })}`,
      );
      showToast(res.message || `${res.data?.notified ?? 0} of ${res.data?.due ?? 0} employee(s) notified`);
      loadDue(month, year);
    } catch (e: any) {
      showToast(e?.message || "Failed to send reminders", "err");
    } finally {
      setReminding(false);
    }
  };

  const cell = "px-3 py-2";
  const years: number[] = [];
  for (let y = now.getFullYear() + 1; y >= now.getFullYear() - 4; y--) years.push(y);

  return (
    <div className="elev-1 overflow-hidden rounded-panel">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-panel px-4 py-3 text-left transition-colors duration-base ease-smooth hover:bg-surface-2 ${focusRing}`}
      >
        <span className="flex items-center gap-2 text-sm font-bold text-primary">
          <BellRing size={16} className="text-muted" aria-hidden /> Timesheet Due
          {loaded && !loading && !error && (
            <span className="rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning ring-1 ring-inset ring-black/5 dark:ring-white/10">
              {rows.length} due
            </span>
          )}
        </span>
        <ChevronDown
          size={16}
          className={`shrink-0 text-muted transition-transform duration-base ease-smooth ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            key="due-body"
            initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div className="border-t border-subtle px-4 py-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <select
                  className={`${inputCls} !w-36`}
                  value={month}
                  onChange={(e) => setMonth(Number(e.target.value))}
                  aria-label="Due month"
                >
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <select
                  className={`${inputCls} !w-28`}
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  aria-label="Due year"
                >
                  {years.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                {canRemind && (
                  <button
                    className={btnPrimary}
                    onClick={remind}
                    disabled={reminding || loading || rows.length === 0}
                  >
                    <BellRing size={15} /> {reminding ? "Sending…" : "Send Reminders"}
                  </button>
                )}
              </div>
              {loading ? (
                <Spinner label="Loading due timesheets…" />
              ) : error ? (
                <ErrorBox error={error} onRetry={() => loadDue(month, year)} />
              ) : rows.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-muted">
                  All timesheets for {MONTHS[month - 1]} {year} are submitted or approved.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max text-sm lg:min-w-0">
                    <thead>
                      <tr className="border-b border-subtle text-left text-xs font-bold uppercase tracking-wide text-muted">
                        <th className={cell}>Employee</th>
                        <th className={cell}>Project</th>
                        <th className={cell}>Period</th>
                        <th className={cell}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={`${r.employee_id}-${r.project_id}-${i}`} className="border-b border-subtle">
                          <td className={`${cell} font-semibold text-primary`}>{r.employee_name || `#${r.employee_id}`}</td>
                          <td className={`${cell} text-secondary`}>{r.project_title || `#${r.project_id}`}</td>
                          <td className={`${cell} whitespace-nowrap text-secondary`}>{MONTHS[(r.month || 1) - 1]} {r.year}</td>
                          <td className={cell}><StatusBadge status={r.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function RejectModal({
  timesheetId, undoInvoice, person, onClose, onDone, onError,
}: {
  timesheetId: number;
  /** Admin/CEO only: the invoice that will be DELETED along with the reject. */
  undoInvoice?: { id: number; invoice_number: string; payment_status: string } | null;
  /** Whose sheet, which month — the dialog header (20 Oct 2026 redesign). */
  person?: { name: string; meta?: React.ReactNode } | null;
  onClose: () => void;
  onDone: (msg?: string) => void;
  onError: (msg: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const short = reason.trim().length < 10;

  const submit = async () => {
    if (busy) return;
    if (short) {
      setError("Rejection reason is mandatory (minimum 10 characters)");
      return;
    }
    if (undoInvoice && !confirmUndo) {
      setError("Tick the confirmation to delete the invoice along with the reject");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await crmPost(`/api/timesheets/${timesheetId}/reject`, {
        reason: reason.trim(),
        ...(undoInvoice ? { undo_invoice: true } : {}),
      });
      onDone(res.message);
    } catch (e: any) {
      // Inline AND toast (3 Sep 2026): the 409 "an invoice was already
      // generated" used to reach only the toast, which the modal hid.
      const msg = e?.message || "Failed to reject timesheet";
      setServerError(msg);
      onError(msg);
    } finally {
      setBusy(false);
    }
  };
  useCtrlEnter(() => void submit());

  return (
    <Modal
      title={undoInvoice ? "Undo invoice & reject timesheet" : "Reject timesheet"}
      medium
      onClose={() => { if (!busy) onClose(); }}
      dirty={reason.trim().length > 0}
      hero={
        <DialogHero tone="rose" icon={undoInvoice ? Undo2 : X}
          eyebrow={undoInvoice ? "Admin / CEO undo" : "Timesheet decision"}
          title={undoInvoice ? "Undo the invoice & reject" : "Send this timesheet back"}
          subtitle={undoInvoice
            ? `Invoice ${undoInvoice.invoice_number} is deleted and the sheet goes back for correction.`
            : "It goes back to whoever fills it, with your reason, to correct and resubmit."}
          person={person}
          flow={{ steps: ["Submitted", "Rejected", "Fixed & resubmitted"], current: 1 }} />
      }
      footer={
        <DialogActions tone="rose" icon={undoInvoice ? Undo2 : X}
          label={undoInvoice ? "Undo invoice & reject" : "Reject timesheet"}
          busyLabel={undoInvoice ? "Undoing…" : "Rejecting…"} busy={busy}
          disabled={!!undoInvoice && !confirmUndo}
          onCancel={onClose} onConfirm={() => void submit()}
          hint={short ? <span className="text-warning">A reason of at least 10 characters is needed</span> : undefined} />
      }
    >
      <div className="space-y-4">
        {undoInvoice && (
          <div className="rounded-card border border-rose-300 bg-rose-50 px-3.5 py-3 text-sm text-secondary dark:border-rose-500/40 dark:bg-rose-950/30">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" />
              <div>
                <b className="text-danger">This cannot be undone.</b> Invoice <b>{undoInvoice.invoice_number}</b>{" "}
                ({undoInvoice.payment_status}) will be deleted together with any payments and TDS recorded
                against it, its PO balance is restored, and Finance is notified. If a credit note was already
                issued the undo is refused — reverse that first.
              </div>
            </div>
            <label className="mt-3 flex cursor-pointer items-start gap-2 text-sm font-semibold text-primary">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-danger" checked={confirmUndo}
                onChange={(e) => { setConfirmUndo(e.target.checked); setError(""); }} />
              I understand — delete invoice {undoInvoice.invoice_number} and reject this timesheet
            </label>
          </div>
        )}
        <ReasonBox id="ts-reject-reason" label="Why is it going back?" value={reason}
          onChange={(v) => { setReason(v); if (error) setError(""); }} required min={10} tone="rose"
          placeholder="Explain what has to be corrected (min 10 characters)…" error={error}
          picks={["Hours do not match the attendance", "Leave not applied on absent days",
            "Wrong project / month", "Customer-signed sheet missing", "Week-off / holiday marked wrongly"]} />
        <WhatHappens tone="rose" items={[
          { icon: Undo2, text: <>The sheet returns to <b>Rejected</b> — it can be edited and submitted again.</> },
          { icon: Bell, text: <>The employee and whoever submitted it are told, with your reason.</> },
          { icon: Receipt, text: undoInvoice
            ? <>The invoice and its PO drawdown are reversed.</>
            : <>Nothing is billed until it is approved again.</> },
        ]} />
        <DialogFailure message={serverError} />
      </div>
    </Modal>
  );
}
