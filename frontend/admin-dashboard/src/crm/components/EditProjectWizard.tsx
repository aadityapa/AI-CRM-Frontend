/**
 * Project wizard — shared premium chrome for Create + Edit.
 * Steps (edit): Project Dates (last working day) → Leave & Holiday Billing Policy → Billing Properties.
 * Steps (create): Project Details + same policy sections.
 * Create mode: Branch selector (from customer) drives branch_id + policy prefill.
 *
 * Column mapping notes (reconciled with existing Project model — no duplicates):
 *   hours → hours_required_half_day / full_day / *_comp_off
 *   caps  → is_max_billable_* toggles + max_billable_hours_day|month / days_month
 *   Initial No Billing QTY (UI dropdown Hours|Days|…) → initial_no_billing_period
 *   Initial No Billing Period (UI numeric)           → initial_no_billing_qty
 * Branch → form caps: max_billable_hours_per_day → max_billable_hours_day (etc.)
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Building2, CalendarClock, Check, CircleDot, Clock3, Flag, FolderKanban, GitBranch, Layers, Plus, Sparkles, Timer, Trash2, TriangleAlert, Users } from "lucide-react";
import {
  BILLING_MODELS, MILESTONE_PICKS, billingModelOf, draftsProblem, draftsTotal, filledDrafts, newDraft, splitContract,
  type BillingModel, type MilestoneDraft,
} from "../lib/milestones";
import { num } from "../lib/billingPlan";
import { useActiveCustomers } from "../lib/activeCustomers";
import { crmDelete, crmGet, crmPost, crmPut } from "../api";
import { ConfirmModal, btnSecondary, inputCls } from "./ui";
import { SearchableSelect } from "./SearchableSelect";
import { type ProjectClosure } from "./ProjectClosure";
import { ProjectStartDateBody } from "./ProjectStartDate";
import { ProjectTeamStep } from "./ProjectTeamStep";
import { CURRENCIES, currencyOf, fmtMoney, symbolOf, type CurrencyCode } from "../lib/currency";
import { BILLING_UNITS, BILLING_UNIT_REQUIRED } from "../lib/billingUnits";
import {
  SectionHeaderBanner,
  WizardField,
  WizardFooter,
  WizardGroup,
  WizardShell,
  WizardStepCard,
  WizardTopBar,
  type StepStatus,
  type WizardStep,
} from "./wizard";
import {
  BillingPropertiesSection,
  LeaveBillingPolicySection,
  LeaveHolidayBillingSection,
  LEAVE_CREDIT_TYPE_CHOICES,
  LEAVE_EXPIRE_CHOICES,
  PROJECT_STATUSES,
  defaultPolicyForm,
  numOrNull,
  policyPayloadFromForm,
  strOr,
  uid,
  type LeaveRow,
  type LeaveType,
  type PolicyFormState,
  type PolicySectionKey,
} from "./ProjectPolicySections";

type Notify = (msg: string, kind?: "ok" | "err") => void;

export type ProjectWizardInitial = {
  id: number;
  name: string;
  status: string;
  /** "TM" (timesheets) or "SOW" (milestones) — 0167. */
  billing_model?: string | null;
  /** INR | USD — the currency the project bills in (0174). */
  currency?: string | null;
  customer_id?: number;
  customer_name?: string | null;
  branch_id?: number | null;
  branch_name?: string | null;
  billing_cycle_start_day: number;
  billing_cycle_end_day: number;
  billing_frequency: string;
  recurring_billing?: boolean | null;
  holidays_billable?: boolean | null;
  weekoff_billable?: boolean | null;
  comp_off_billable?: boolean | null;
  hours_required_half_day?: number | null;
  hours_required_full_day?: number | null;
  hours_required_half_day_comp_off?: number | null;
  hours_required_full_day_comp_off?: number | null;
  is_max_billable_hours_per_day?: boolean | null;
  max_billable_hours_day?: number | null;
  is_max_billable_hours_per_month?: boolean | null;
  max_billable_hours_month?: number | null;
  is_max_billable_days_per_month?: boolean | null;
  max_billable_days_month?: number | null;
  is_initial_no_billing_period?: boolean | null;
  initial_no_billing_qty?: number | null;
  initial_no_billing_period?: string | null;
  /** Last working day + where the close stands (edit only). */
  end_date?: string | null;
  closure?: ProjectClosure | null;
};

type BranchOption = { id: number; branch_name: string };

type SectionDef = {
  key: PolicySectionKey | "projectDetails" | "projectDates" | "mapEmployees" | "billingType" | "milestones" | "team";
  title: string;
  description: string;
  icon: React.ReactNode;
};

/** Branch GET /policy payload fields used for create-mode prefill. */
type BranchPolicyPayload = {
  branch_name?: string | null;
  holidays_billable?: boolean | null;
  weekoff_billable?: boolean | null;
  comp_off_billable?: boolean | null;
  leave_billable?: boolean | null;
  hours_required_half_day?: number | null;
  hours_required_full_day?: number | null;
  hours_required_half_day_comp_off?: number | null;
  hours_required_full_day_comp_off?: number | null;
  billing_cycle_start_day?: number | null;
  billing_cycle_end_day?: number | null;
  billing_frequency?: string | null;
  is_max_billable_hours_per_day?: boolean | null;
  max_billable_hours_per_day?: number | null;
  is_max_billable_hours_per_month?: boolean | null;
  max_billable_hours_per_month?: number | null;
  is_max_billable_days_per_month?: boolean | null;
  max_billable_days_per_month?: number | null;
  is_initial_no_billing_period?: boolean | null;
  initial_no_billing_qty?: number | null;
  initial_no_billing_period?: string | null;
  leave_policies?: Record<string, unknown>[];
  /** "branch" | "customer" | "none" — where the rows above came from (11 Sep 2026). */
  leave_policies_source?: string;
};

const POLICY_SECTION_DEFS: SectionDef[] = [
  {
    key: "leavePolicy",
    title: "Leave & Holiday Billing Policy",
    description: "Holiday/week-off billability, hours thresholds, and per-leave-type credit rules.",
    icon: <Clock3 size={18} />,
  },
  {
    key: "billingProps",
    title: "Billing Properties",
    description: "Billing cycle, frequency, caps, and initial no-billing period.",
    icon: <Timer size={18} />,
  },
];

/** Edit only (24 Nov 2026): the project's START date — move it earlier to open old timesheets. */
const EDIT_DATES_SECTION: SectionDef = {
  key: "projectDates",
  title: "Project Start Date",
  description: "When the team started — move it earlier and Draft timesheets open from that month.",
  icon: <CalendarClock size={18} />,
};

/** Edit only (30 Nov 2026): T&M (timesheets) or SOW (milestones). */
const BILLING_TYPE_SECTION: SectionDef = {
  key: "billingType",
  title: "How the project is billed",
  description: "T&M bills from timesheets; SOW bills by milestone with no timesheets.",
  icon: <Layers size={18} />,
};

/** Edit only (5 Dec 2026): the team — change the person on an assignment, add, remove. */
const TEAM_SECTION: SectionDef = {
  key: "team",
  title: "Team",
  description: "Who works on the project — change a wrongly mapped employee, add or remove people.",
  icon: <Users size={18} />,
};

/** Create, SOW only (30 Nov 2026): the milestones Sales agreed with the customer. */
const MILESTONES_SECTION: SectionDef = {
  key: "milestones",
  title: "Milestones",
  description: "What each milestone is for, when and how much before GST. Optional — add them later too.",
  icon: <Flag size={18} />,
};

const CREATE_DETAILS_SECTION: SectionDef = {
  key: "projectDetails",
  title: "Project Details",
  description: "Name, customer, and branch for the new project.",
  icon: <FolderKanban size={18} />,
};

/** One form, two operations (26 Aug 2026, user decision): the New Project
 * wizard ends with an OPTIONAL employee-mapping step, so project + team land
 * in one pass instead of a follow-up visit to Project Employees. */
const MAP_EMPLOYEES_SECTION: SectionDef = {
  key: "mapEmployees",
  title: "Map Employees (optional)",
  description: "Deploy employees onto this project with rate, unit and location. Leave empty to skip.",
  icon: <Users size={18} />,
};

/* Values mirror ProjectEmployees.tsx (LOCATIONS) — same enum values the
 * mapping endpoint stores. Units come from lib/billingUnits (shared). */
const MAP_LOCATIONS = [
  { value: "Onsite", label: "On Site" },
  { value: "Off-Shore", label: "Off-Shore" },
  { value: "Remote", label: "Remote" },
] as const;

type EmpMapRow = { employeeId: string; onboarding: string; rate: string; unit: string; location: string };
const emptyEmpRow = (): EmpMapRow =>
  ({ employeeId: "", onboarding: "", rate: "", unit: "", location: "Onsite" });

function polFromInitial(initial: ProjectWizardInitial): PolicyFormState {
  return {
    holidays_billable: !!initial.holidays_billable,
    weekoff_billable: !!initial.weekoff_billable,
    comp_off_billable: !!initial.comp_off_billable,
    hours_required_half_day: strOr(initial.hours_required_half_day),
    hours_required_full_day: strOr(initial.hours_required_full_day),
    hours_required_half_day_comp_off: strOr(initial.hours_required_half_day_comp_off),
    hours_required_full_day_comp_off: strOr(initial.hours_required_full_day_comp_off),
    billing_cycle_start_day: String(initial.billing_cycle_start_day ?? 1),
    billing_cycle_end_day: String(initial.billing_cycle_end_day ?? 31),
    recurring_billing: initial.recurring_billing !== false,
    billing_frequency:
      initial.billing_frequency === "Bi_Weekly" ? "Monthly" : (initial.billing_frequency || "Monthly"),
    is_max_billable_hours_per_day: !!initial.is_max_billable_hours_per_day,
    max_billable_hours_day: strOr(initial.max_billable_hours_day),
    is_max_billable_hours_per_month: !!initial.is_max_billable_hours_per_month,
    max_billable_hours_month: strOr(initial.max_billable_hours_month),
    is_max_billable_days_per_month: !!initial.is_max_billable_days_per_month,
    max_billable_days_month: strOr(initial.max_billable_days_month),
    is_initial_no_billing_period: !!initial.is_initial_no_billing_period,
    initial_no_billing_qty_unit: initial.initial_no_billing_period || "",
    initial_no_billing_period_num: strOr(initial.initial_no_billing_qty),
  };
}

/** Mirror create_project branch→project seeding pairs into PolicyFormState. */
function polFromBranch(branch: BranchPolicyPayload): PolicyFormState {
  const freqRaw = branch.billing_frequency
    ? String(branch.billing_frequency).trim().replace(/-/g, "_")
    : "";
  const billing_frequency =
    !freqRaw || freqRaw === "Bi_Weekly" ? "Monthly" : freqRaw;
  return {
    holidays_billable: !!branch.holidays_billable,
    weekoff_billable: !!branch.weekoff_billable,
    comp_off_billable: !!branch.comp_off_billable,
    hours_required_half_day: strOr(branch.hours_required_half_day),
    hours_required_full_day: strOr(branch.hours_required_full_day),
    hours_required_half_day_comp_off: strOr(branch.hours_required_half_day_comp_off),
    hours_required_full_day_comp_off: strOr(branch.hours_required_full_day_comp_off),
    billing_cycle_start_day: String(branch.billing_cycle_start_day ?? 1),
    billing_cycle_end_day: String(branch.billing_cycle_end_day ?? 31),
    recurring_billing: true,
    billing_frequency,
    is_max_billable_hours_per_day: !!branch.is_max_billable_hours_per_day,
    max_billable_hours_day: strOr(branch.max_billable_hours_per_day),
    is_max_billable_hours_per_month: !!branch.is_max_billable_hours_per_month,
    max_billable_hours_month: strOr(branch.max_billable_hours_per_month),
    is_max_billable_days_per_month: !!branch.is_max_billable_days_per_month,
    max_billable_days_month: strOr(branch.max_billable_days_per_month),
    is_initial_no_billing_period: !!branch.is_initial_no_billing_period,
    initial_no_billing_qty_unit: branch.initial_no_billing_period || "",
    initial_no_billing_period_num: strOr(branch.initial_no_billing_qty),
  };
}

function leaveRowsFromBranch(policies: Record<string, unknown>[] | undefined): LeaveRow[] {
  /** Branch/customer leave labels → project leave canonical enums. */
  const creditMap: Record<string, string> = {
    "Credit Balance Every Month": "Monthly",
    "Carry Forward Every Month": "Monthly",
    Yearly: "Yearly",
    Annually: "Yearly",
    One_Time: "Yearly",
  };
  const expireMap: Record<string, string> = {
    Days: "Monthly",
    Annually: "Yearly",
    "Carry Forward": "Yearly",
  };
  const toCredit = (raw: string) => {
    if (!raw) return "";
    if ((LEAVE_CREDIT_TYPE_CHOICES as readonly string[]).includes(raw)) return raw;
    return creditMap[raw] || "";
  };
  const toExpire = (raw: string) => {
    if (!raw) return "";
    if ((LEAVE_EXPIRE_CHOICES as readonly string[]).includes(raw)) return raw;
    return expireMap[raw] || "";
  };
  return (policies || []).map((row) => {
    // NULL = carry forward all (11 Sep 2026) — keep it as "" for the dialog.
    const carry = row.maximum_carry_forward;
    return {
      key: uid(),
      // No project-policy id — POST as new rows on create.
      leave_type_id: row.leave_type_id != null ? String(row.leave_type_id) : "",
      name: String(row.leave_name || row.name || ""),
      leave_credit_type: toCredit(String(row.leave_credit_type || "")),
      leave_credit_timing: String(row.leave_credit_timing || "Start_Of_Period"),
      leave_credit_balance: row.leave_credit_balance != null ? String(row.leave_credit_balance) : "",
      initial_credit_balance: row.initial_credit_balance != null ? String(row.initial_credit_balance) : "0",
      leave_expire: toExpire(String(row.leave_expire || "")),
      leave_expire_timing: String(row.leave_expire_timing || "End_Of_Period"),
      is_max_limit: !!row.is_max_limit,
      maximum_carry_forward: carry != null ? String(carry) : "",
      effective_date: row.effective_date ? String(row.effective_date).slice(0, 10) : "",
    };
  });
}

const BRANCH_POLICY_MARKER_KEYS: (keyof BranchPolicyPayload)[] = [
  "holidays_billable", "weekoff_billable", "leave_billable",
  "hours_required_half_day", "hours_required_full_day",
  "hours_required_half_day_comp_off", "hours_required_full_day_comp_off",
  "billing_cycle_start_day", "billing_cycle_end_day", "billing_frequency",
  "is_max_billable_hours_per_day", "max_billable_hours_per_day",
  "is_max_billable_hours_per_month", "max_billable_hours_per_month",
  "is_max_billable_days_per_month", "max_billable_days_per_month",
  "is_initial_no_billing_period", "initial_no_billing_qty", "initial_no_billing_period",
];

function branchHasSavedPolicy(branch: BranchPolicyPayload): boolean {
  if ((branch.leave_policies || []).length > 0) return true;
  return BRANCH_POLICY_MARKER_KEYS.some((k) => branch[k] != null);
}

function isPolicyFormDefault(pol: PolicyFormState, rows: LeaveRow[]): boolean {
  if (rows.length > 0) return false;
  const d = defaultPolicyForm();
  return (Object.keys(d) as (keyof PolicyFormState)[]).every((k) => pol[k] === d[k]);
}

function leaveRowPayload(row: LeaveRow) {
  return {
    leave_type_id: Number(row.leave_type_id),
    name: row.name.trim() || null,
    leave_credit_type: row.leave_credit_type,
    leave_credit_timing: row.leave_credit_timing || "Start_Of_Period",
    leave_credit_balance: numOrNull(row.leave_credit_balance) ?? 0,
    initial_credit_balance: numOrNull(row.initial_credit_balance) ?? 0,
    leave_expire: row.leave_expire,
    leave_expire_timing: row.leave_expire ? (row.leave_expire_timing || "End_Of_Period") : null,
    is_max_limit: row.is_max_limit,
    maximum_carry_forward: row.maximum_carry_forward === "" ? null : Math.trunc(numOrNull(row.maximum_carry_forward) ?? 0),
    effective_date: row.effective_date || null,
  };
}

/* ==================================================================== main */
function ProjectWizard({
  mode,
  initial,
  onClose,
  onSaved,
  notify,
  onDatesChanged,
}: {
  mode: "create" | "edit";
  initial?: ProjectWizardInitial;
  onClose: () => void;
  onSaved: (project?: { id: number }) => void;
  notify: Notify;
  onDatesChanged?: () => void;
}) {
  const isCreate = mode === "create";
  const projectId = initial?.id;
  // 30 Nov 2026: T&M (timesheets) or SOW (milestones). A SOW project has no
  // leave / billing-property steps — nothing is billed from hours.
  const savedModel = billingModelOf(initial?.billing_model);
  const [billingModel, setBillingModel] = useState<BillingModel>(savedModel);
  const isSow = billingModel === "SOW";
  // 5 Dec 2026 (0174): the currency the project bills in — rates are in it.
  const savedCurrency: CurrencyCode = currencyOf(initial?.currency);
  const [currency, setCurrency] = useState<CurrencyCode>(savedCurrency);
  const [msRows, setMsRows] = useState<MilestoneDraft[]>([newDraft(), newDraft()]);
  const [contractValue, setContractValue] = useState("");
  const [splitHow, setSplitHow] = useState("3");
  const sections = useMemo(
    () => (isCreate
      ? (isSow
        ? [CREATE_DETAILS_SECTION, MILESTONES_SECTION, MAP_EMPLOYEES_SECTION]
        : [CREATE_DETAILS_SECTION, ...POLICY_SECTION_DEFS, MAP_EMPLOYEES_SECTION])
      : (isSow
        ? [BILLING_TYPE_SECTION, TEAM_SECTION, EDIT_DATES_SECTION]
        : [BILLING_TYPE_SECTION, TEAM_SECTION, EDIT_DATES_SECTION, ...POLICY_SECTION_DEFS])),
    [isCreate, isSow],
  );

  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const [stepIndex, setStepIndex] = useState(0);
  /* Map-Employees step (create only). */
  const [empOptions, setEmpOptions] = useState<{ id: number; label: string; email: string; active: boolean }[]>([]);
  const [empRows, setEmpRows] = useState<EmpMapRow[]>([emptyEmpRow()]);
  useEffect(() => {
    if (!isCreate) return;
    // EVERY page (fix, 27 Aug 2026): "?limit=1000" was silently clamped to
    // 100 by the server, so anyone past the first hundred — like an employee
    // hired years ago in an id-desc list — searched as "No matches" here
    // while showing fine on the Employees tab. Active names sort first;
    // relieved ones are labelled so a mapping to them is a conscious choice.
    import("../lib/fetchAllMaster").then(({ fetchAllMaster }) =>
      // Only WORKING people (Employees tab ▸ Working) can be mapped — 5 Dec 2026.
      fetchAllMaster<any>("/api/employees?is_active=true")
        .then((rows) => setEmpOptions(
          rows.filter((e: any) => e.is_active !== false)
            .sort((a: any, b: any) => Number(b.is_active) - Number(a.is_active))
            .map((e: any) => ({
              id: e.id,
              label: `${[e.first_name, e.last_name].filter(Boolean).join(" ") || e.full_name || e.email || `Employee #${e.id}`}${e.is_active ? "" : " (Relieved)"}`,
              email: e.email || "",
              active: !!e.is_active,
            })),
        ))
        .catch(() => { /* the step degrades to an empty picker */ }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCreate]);
  const setEmpRow = (i: number, patch: Partial<EmpMapRow>) =>
    setEmpRows((rows) => rows.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const filledEmpRows = empRows.filter((r) => r.employeeId || r.rate || r.onboarding);
  const [maxReached, setMaxReached] = useState(sections.length - 1);
  useEffect(() => { setMaxReached((m) => Math.max(m, sections.length - 1)); }, [sections.length]);
  const [stepDir, setStepDir] = useState(1);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [name, setName] = useState(initial?.name || "");
  const [status, setStatus] = useState(initial?.status || "Active");
  const [customerId, setCustomerId] = useState(
    initial?.customer_id != null ? String(initial.customer_id) : "",
  );
  const [branchId, setBranchId] = useState(
    initial?.branch_id != null ? String(initial.branch_id) : "",
  );
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [branchesLoading, setBranchesLoading] = useState(false);

  const [pol, setPol] = useState<PolicyFormState>(
    () => (initial ? polFromInitial(initial) : defaultPolicyForm()),
  );
  const setP = (k: keyof PolicyFormState, v: string | boolean) => {
    setPolicyUserEdited(true);
    setPol((s) => ({ ...s, [k]: v }));
  };

  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [leaveRows, setLeaveRows] = useState<LeaveRow[]>([]);
  const [leaveSource, setLeaveSource] = useState<string>("");
  const [removedLeaveIds, setRemovedLeaveIds] = useState<number[]>([]);
  const [addingType, setAddingType] = useState(false);
  const [policyUserEdited, setPolicyUserEdited] = useState(false);
  const [branchReloadConfirm, setBranchReloadConfirm] = useState<{
    branchId: number;
    branchName: string;
    payload: BranchPolicyPayload;
  } | null>(null);
  const polRef = useRef(pol);
  const leaveRowsRef = useRef(leaveRows);
  const policyUserEditedRef = useRef(policyUserEdited);
  const branchIdRef = useRef(branchId);
  polRef.current = pol;
  leaveRowsRef.current = leaveRows;
  policyUserEditedRef.current = policyUserEdited;
  branchIdRef.current = branchId;

  const branchRequired = !!customerId && branches.length > 0;
  // The Customers tab's ACTIVE list (12 Oct 2026) — the dropdown used to list
  // every customer ever imported. A saved project keeps its own customer.
  const activeCustomers = useActiveCustomers(customerId);
  const customerOptions = useMemo(
    () => activeCustomers.map((c) => ({ value: String(c.id), label: c.name })),
    [activeCustomers],
  );
  const customerLabel = activeCustomers.find((c) => String(c.id) === customerId)?.name || "";
  const branchLabel = branches.find((b) => String(b.id) === branchId)?.branch_name || "";
  const branchOptions = useMemo(
    () => branches.map((b) => ({ value: String(b.id), label: b.branch_name })),
    [branches],
  );

  useEffect(() => {
    crmGet<LeaveType[]>("/api/leave-policy-types?limit=100")
      .then((r) => setLeaveTypes(r.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isCreate || projectId == null) return;
    crmGet<ProjectWizardInitial>(`/api/projects/${projectId}`)
      .then((r) => {
        const p = r.data;
        if (!p) return;
        setName(p.name || "");
        setStatus(p.status || "Active");
        if (p.customer_id != null) setCustomerId(String(p.customer_id));
        setCurrency(currencyOf(p.currency));
        if (p.branch_id != null) setBranchId(String(p.branch_id));
        setPol(polFromInitial(p));
      })
      .catch(() => {});
    crmGet<Record<string, unknown>[]>(`/api/projects/${projectId}/leave-policies`)
      .then((r) => {
        const rows = (r.data || []).map((row) => ({
          key: uid(),
          id: Number(row.id),
          leave_type_id: row.leave_type_id != null ? String(row.leave_type_id) : "",
          name: String(row.name || ""),
          leave_credit_type: String(row.leave_credit_type || "Monthly"),
          leave_credit_timing: String(row.leave_credit_timing || "Start_Of_Period"),
          leave_credit_balance: row.leave_credit_balance != null ? String(row.leave_credit_balance) : "",
          initial_credit_balance: row.initial_credit_balance != null ? String(row.initial_credit_balance) : "0",
          leave_expire: String(row.leave_expire || "Yearly"),
          leave_expire_timing: String(row.leave_expire_timing || "End_Of_Period"),
          is_max_limit: !!row.is_max_limit,
          maximum_carry_forward: row.maximum_carry_forward != null ? String(row.maximum_carry_forward) : "",
          effective_date: row.effective_date ? String(row.effective_date).slice(0, 10) : "",
        }));
        setLeaveRows(rows);
      })
      .catch(() => setLeaveRows([]));
  }, [isCreate, projectId]);

  const totalSteps = sections.length;
  const clampedStep = Math.min(Math.max(stepIndex, 0), totalSteps - 1);
  const currentSection = sections[clampedStep];
  const isFirstStep = clampedStep === 0;
  const isLastStep = clampedStep === totalSteps - 1;
  const stepPct = Math.round(((clampedStep + 1) / totalSteps) * 100);

  const sectionStatus = (key: SectionDef["key"]): StepStatus => {
    switch (key) {
      case "projectDates":
        return "complete"; // optional — saves on its own
      case "team":
        return "complete"; // saves on its own
      case "billingType":
        return "complete";
      case "milestones": {
        if (errors.ms) return "error";
        const filled = filledDrafts(msRows);
        if (!filled.length) return "empty";
        return draftsProblem(msRows) ? "partial" : "complete";
      }
      case "projectDetails":
        if (errors.name || errors.customer || errors.branch) return "error";
        if (!(name.trim() && customerId)) return "empty";
        if (branchRequired && !branchId) return "empty";
        return "complete";
      case "leavePolicy": {
        const holidayErr = !!(errors.name || errors.half || errors.branch);
        const leaveErr = Object.keys(errors).some(
          (k) => k.startsWith("leave_type_") || k.startsWith("credit_") || k.startsWith("expire_"),
        );
        if (holidayErr || leaveErr) return "error";
        const holidayOk = isCreate
          ? !!(pol.hours_required_half_day || pol.hours_required_full_day || pol.holidays_billable || pol.weekoff_billable)
          : !!name.trim();
        const leaveOk = leaveRows.some((r) => r.leave_type_id);
        if (holidayOk && leaveOk) return "complete";
        if (holidayOk || leaveOk) return "partial";
        return "empty";
      }
      case "billingProps":
        if (errors.start || errors.end || errors.freq) return "error";
        return pol.billing_frequency ? "complete" : "empty";
      case "mapEmployees":
        if (Object.keys(errors).some((k) => k.startsWith("emp_"))) return "error";
        if (filledEmpRows.length === 0) return "empty";
        return filledEmpRows.every((r) => r.employeeId && (isSow || Number(r.rate) > 0)) ? "complete" : "partial";
      default:
        return "empty";
    }
  };

  const wizardSteps: WizardStep[] = useMemo(
    () =>
      sections.map((s) => ({
        key: s.key,
        title: s.title,
        ...(s.key === "projectDates" ? { icon: CalendarClock } : {}),
        ...(s.key === "billingType" ? { icon: Layers } : {}),
        ...(s.key === "milestones" ? { icon: Flag } : {}),
        sublabel: s.description.split(".")[0],
        status: sectionStatus(s.key),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, status, customerId, branchId, branches, pol, leaveRows, errors, sections, empRows, msRows, isSow],
  );

  const stepCompletePct = (() => {
    const st = sectionStatus(currentSection.key);
    if (st === "complete") return 100;
    if (st === "partial") return 55;
    if (st === "error") return 30;
    return 0;
  })();

  const goToStep = (i: number) => {
    if (i < 0 || i >= totalSteps || i > maxReached) return;
    setStepDir(i > clampedStep ? 1 : -1);
    setStepIndex(i);
  };
  const goPrev = () => { if (!isFirstStep) goToStep(clampedStep - 1); };
  const goNext = () => {
    if (!validateStep(clampedStep)) return;
    if (!isLastStep) {
      const next = clampedStep + 1;
      setMaxReached((m) => Math.max(m, next));
      setStepDir(1);
      setStepIndex(next);
    }
  };

  const validateStep = (idx: number): boolean => {
    const errs: Record<string, string> = {};
    const key = sections[idx]?.key;
    if (key === "projectDetails") {
      if (!name.trim()) errs.name = "Name is required";
      if (!customerId) errs.customer = "Customer is required";
      if (branchRequired && !branchId) errs.branch = "Branch is required";
    }
    if (key === "leavePolicy") {
      if (!isCreate && !name.trim()) errs.name = "Name is required";
      if (!isCreate && branchRequired && !branchId) errs.branch = "Branch is required";
      const half = numOrNull(pol.hours_required_half_day);
      const full = numOrNull(pol.hours_required_full_day);
      if (half != null && full != null && half > full) {
        errs.half = "Half-day hours cannot exceed full-day hours";
      }
      leaveRows.forEach((r, i) => {
        if (!r.leave_type_id) errs[`leave_type_${i}`] = "Leave Name is required";
        if (!r.leave_credit_type) errs[`credit_${i}`] = "Required";
        if (!r.leave_expire) errs[`expire_${i}`] = "Required";
      });
    }
    if (key === "billingProps") {
      const sd = Number(pol.billing_cycle_start_day);
      const ed = Number(pol.billing_cycle_end_day);
      if (!(sd >= 1 && sd <= 31)) errs.start = "Must be 1–31";
      if (!(ed >= 1 && ed <= 31)) errs.end = "Must be 1–31";
      if (!pol.billing_frequency) errs.freq = "Billing Frequency is required";
    }
    if (key === "milestones") {
      const p = draftsProblem(msRows);
      if (p) errs.ms = p;
    }
    if (key === "mapEmployees") {
      // Optional step: a fully-empty row is fine; a PARTLY-filled row is not.
      const seen = new Set<string>();
      empRows.forEach((r, i) => {
        const touched = r.employeeId || r.rate || r.onboarding;
        if (!touched) return;
        if (!r.employeeId) errs[`emp_who_${i}`] = "Select the employee";
        else if (seen.has(r.employeeId)) errs[`emp_who_${i}`] = "Already added above";
        seen.add(r.employeeId);
        if (isSow) return; // a SOW project bills by milestone — no rate per person
        if (!(Number(r.rate) > 0)) errs[`emp_rate_${i}`] = "Rate above zero required";
        if (!r.unit) errs[`emp_unit_${i}`] = BILLING_UNIT_REQUIRED;
      });
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const syncLeavePolicies = async (id: number) => {
    const nestedBase = `/api/projects/${id}/leave-policies`;
    for (const rid of removedLeaveIds) {
      await crmDelete(`/api/projects/leave-policies/${rid}`);
    }
    for (const row of leaveRows) {
      if (!row.leave_type_id) continue;
      const payload = leaveRowPayload(row);
      if (row.id) {
        await crmPut(`/api/projects/leave-policies/${row.id}`, payload);
      } else {
        await crmPost(nestedBase, payload);
      }
    }
  };

  /** Per-row, best-effort (12 Oct 2026): one refused policy used to abort the
   *  whole create AFTER the project existed — employee mapping never ran and the
   *  user read "Failed to create project". Returns the rows that failed. */
  const createLeavePolicies = async (id: number): Promise<string[]> => {
    const base = `/api/projects/${id}/leave-policies`;
    const failed: string[] = [];
    for (const row of leaveRows) {
      if (!row.leave_type_id) continue;
      try {
        await crmPost(base, leaveRowPayload(row));
      } catch (e: any) {
        failed.push(e?.message || `leave type #${row.leave_type_id}`);
      }
    }
    return failed;
  };

  const submit = async () => {
    for (let i = 0; i < totalSteps; i++) {
      if (!validateStep(i)) {
        setStepIndex(i);
        return;
      }
    }
    setSaving(true);
    try {
      const policy = policyPayloadFromForm(pol);
      if (isCreate) {
        // Always send identity + cycle/frequency (legacy create). Optional policy
        // fields are only included when set so branch seeding still applies.
        const body: Record<string, unknown> = {
          name: name.trim(),
          customer_id: Number(customerId),
          status,
          billing_cycle_start_day: policy.billing_cycle_start_day,
          billing_cycle_end_day: policy.billing_cycle_end_day,
          billing_frequency: policy.billing_frequency,
          recurring_billing: policy.recurring_billing,
          branch_id: Number(branchId) || null,
          billing_model: billingModel,
          currency,
        };
        if (pol.holidays_billable) body.holidays_billable = true;
        if (pol.weekoff_billable) body.weekoff_billable = true;
        for (const k of [
          "hours_required_half_day", "hours_required_full_day",
          "hours_required_half_day_comp_off", "hours_required_full_day_comp_off",
        ] as const) {
          if (policy[k] != null) body[k] = policy[k];
        }
        if (pol.is_max_billable_hours_per_day) {
          body.is_max_billable_hours_per_day = true;
          if (policy.max_billable_hours_day != null) body.max_billable_hours_day = policy.max_billable_hours_day;
        }
        if (pol.is_max_billable_hours_per_month) {
          body.is_max_billable_hours_per_month = true;
          if (policy.max_billable_hours_month != null) body.max_billable_hours_month = policy.max_billable_hours_month;
        }
        if (pol.is_max_billable_days_per_month) {
          body.is_max_billable_days_per_month = true;
          if (policy.max_billable_days_month != null) body.max_billable_days_month = policy.max_billable_days_month;
        }
        if (pol.is_initial_no_billing_period) {
          body.is_initial_no_billing_period = true;
          if (policy.initial_no_billing_period) body.initial_no_billing_period = policy.initial_no_billing_period;
          if (policy.initial_no_billing_qty != null) body.initial_no_billing_qty = policy.initial_no_billing_qty;
        }
        const res = await crmPost<{ id: number }>("/api/projects", body);
        const created = res.data;
        const leaveErrors = isSow ? [] : await createLeavePolicies(created.id);
        // SOW: the milestones typed in the wizard (best-effort per row, like mapping).
        let msSaved = 0;
        const msErrors: string[] = [];
        if (isSow) {
          for (const m of filledDrafts(msRows)) {
            try {
              await crmPost(`/api/projects/${created.id}/milestones`, {
                description: m.description.trim(), amount: num(m.amount), planned_date: m.planned_date || null,
              });
              msSaved += 1;
            } catch (e: any) {
              msErrors.push(`${m.description || "milestone"}: ${e?.message || "failed"}`);
            }
          }
        }
        // Map Employees step (best-effort per row): the project EXISTS now, so
        // a failed mapping must not roll anything back — it is reported and
        // repeatable from Project Employees.
        const toMap = empRows.filter((r) => r.employeeId && (isSow || Number(r.rate) > 0));
        let mapped = 0;
        const mapErrors: string[] = [];
        for (const r of toMap) {
          const effFrom = r.onboarding || new Date().toISOString().slice(0, 10);
          try {
            await crmPost(`/api/projects/${created.id}/employees`, isSow
              ? { employee_id: Number(r.employeeId), billing_rate: 0, billing_unit: "Monthly",
                work_mode: r.location, onboarding_date: r.onboarding || null }
              : {
                employee_id: Number(r.employeeId),
                billing_rate: Number(r.rate),
                billing_unit: r.unit,
                work_mode: r.location,
                onboarding_date: r.onboarding || null,
                rates: [{ effective_from: effFrom, rate: Number(r.rate) }],
              });
            mapped += 1;
          } catch (e: any) {
            const who = empOptions.find((o) => String(o.id) === r.employeeId)?.label || `#${r.employeeId}`;
            mapErrors.push(`${who}: ${e?.message || "failed"}`);
          }
        }
        const msNote = isSow ? ` · ${msSaved} milestone${msSaved === 1 ? "" : "s"} added` : "";
        if (msErrors.length) {
          notify(`SOW project created${msNote} · not saved: ${msErrors.join("; ")} — add them on the Milestones tab`, "err");
        } else if (isSow) {
          notify(`SOW project created${msNote}${mapped ? ` · ${mapped} employee${mapped === 1 ? "" : "s"} mapped` : ""}`);
        } else if (leaveErrors.length) {
          notify(`Project created · ${mapped} employee${mapped === 1 ? "" : "s"} mapped · `
            + `leave policies not saved: ${leaveErrors.join("; ")} — add them in Edit Project`, "err");
        } else if (mapErrors.length) {
          notify(`Project created · ${mapped} employee${mapped === 1 ? "" : "s"} mapped · failed: ${mapErrors.join("; ")}`, "err");
        } else if (mapped > 0) {
          notify(`Project created · ${mapped} employee${mapped === 1 ? "" : "s"} mapped`);
        } else {
          notify("Project created");
        }
        onSaved(created);
      } else {
        if (projectId == null) throw new Error("Missing project id");
        await crmPut(`/api/projects/${projectId}`, {
          name: name.trim(),
          status,
          branch_id: Number(branchId) || null,
          billing_model: billingModel,
          ...(currency !== savedCurrency ? { currency } : {}),
          ...(isSow ? {} : policy),
        });
        if (!isSow) await syncLeavePolicies(projectId);
        notify(billingModel !== savedModel
          ? `Project updated — now a ${billingModel === "SOW" ? "SOW project, billed by milestone" : "T&M project, billed from timesheets"}`
          : "Project updated");
        onSaved({ id: projectId });
      }
    } catch (e: any) {
      notify(e?.message || (isCreate ? "Failed to create project" : "Failed to update project"), "err");
    } finally {
      setSaving(false);
    }
  };

  const applyBranchPolicy = (bid: number, payload: BranchPolicyPayload) => {
    if (!branchHasSavedPolicy(payload)) {
      setBranchId(String(bid));
      setPolicyUserEdited(false);
      return;
    }
    setPol(polFromBranch(payload));
    // Leave rows come from the branch, else the customer's defaults (server
    // decides) — copied into the project as editable rows (11 Sep 2026).
    setLeaveRows(leaveRowsFromBranch(payload.leave_policies));
    setLeaveSource(payload.leave_policies_source || ((payload.leave_policies || []).length ? "branch" : "none"));
    setRemovedLeaveIds([]);
    setBranchId(String(bid));
    setPolicyUserEdited(false);
  };

  /** Edit mode helper: pull the branch/customer leave rows into an existing
   *  project (replaces the project's current rows after confirmation). */
  const loadLeaveRowsFromBranch = async () => {
    if (!branchId) return;
    try {
      const res = await crmGet<BranchPolicyPayload>(`/api/customers/branches/${branchId}/policy`);
      const rows = leaveRowsFromBranch(res.data?.leave_policies);
      if (!rows.length) { notify("The branch and customer have no leave policy rows to copy", "err"); return; }
      if (leaveRows.length && !window.confirm(`Replace the project's ${leaveRows.length} leave row(s) with the ${rows.length} from the ${res.data?.leave_policies_source === "customer" ? "customer default" : "branch"} policy?`)) return;
      setRemovedLeaveIds((ids) => [...ids, ...leaveRows.filter((r) => r.id).map((r) => Number(r.id))]);
      setLeaveRows(rows);
      setLeaveSource(res.data?.leave_policies_source || "branch");
      setPolicyUserEdited(true);
    } catch (e: any) {
      notify(e?.message || "Failed to load the branch leave policy", "err");
    }
  };

  const resolveAndPrefillBranch = async (
    bid: number,
    branchNameHint?: string | null,
    force = false,
  ) => {
    if (!force && branchIdRef.current === String(bid) && !policyUserEditedRef.current) return;
    try {
      const res = await crmGet<BranchPolicyPayload>(`/api/customers/branches/${bid}/policy`);
      const payload = res.data;
      if (!payload) {
        setBranchId(String(bid));
        return;
      }
      if (!branchHasSavedPolicy(payload)) {
        setBranchId(String(bid));
        return;
      }
      const label = branchNameHint || payload.branch_name || `Branch #${bid}`;
      const firstResolution = !branchIdRef.current;
      const atDefaults = isPolicyFormDefault(polRef.current, leaveRowsRef.current);
      const wouldOverwrite = policyUserEditedRef.current && !atDefaults && !firstResolution
        && branchIdRef.current !== String(bid);
      if (wouldOverwrite) {
        setBranchReloadConfirm({ branchId: bid, branchName: String(label), payload });
        return;
      }
      applyBranchPolicy(bid, payload);
    } catch {
      setBranchId(String(bid));
    }
  };

  /** Load customer branches; optionally prefer a branch id (opp / saved project). */
  const loadBranchesForCustomer = async (
    cid: string,
    preferredBranchId: number | null,
    opts?: { prefill?: boolean },
  ) => {
    if (!cid) {
      setBranches([]);
      setBranchId("");
      return;
    }
    setBranchesLoading(true);
    try {
      const res = await crmGet<BranchOption[]>(`/api/customers/${cid}/branches`);
      const list = (res.data || []).map((b) => ({
        id: Number(b.id),
        branch_name: b.branch_name || `Branch #${b.id}`,
      }));
      setBranches(list);
      let next = "";
      if (preferredBranchId != null && list.some((b) => b.id === preferredBranchId)) {
        next = String(preferredBranchId);
      } else if (list.length === 1) {
        next = String(list[0].id);
      }
      setBranchId(next);
      if (opts?.prefill && next) {
        const label = list.find((b) => String(b.id) === next)?.branch_name;
        await resolveAndPrefillBranch(Number(next), label, true);
      }
    } catch {
      setBranches([]);
      setBranchId("");
    } finally {
      setBranchesLoading(false);
    }
  };

  const onCustomerChange = (v: string) => {
    setCustomerId(v);
    setBranchId("");
    setBranches([]);
    setErrors((e) => {
      const next = { ...e };
      delete next.branch;
      delete next.customer;
      return next;
    });
    if (!v) return;
    void loadBranchesForCustomer(v, null, { prefill: isCreate });
  };

  const onBranchChange = (v: string) => {
    setBranchId(v);
    setErrors((e) => {
      const next = { ...e };
      delete next.branch;
      return next;
    });
    if (!v) return;
    void resolveAndPrefillBranch(
      Number(v),
      branches.find((b) => String(b.id) === v)?.branch_name,
      true,
    );
  };

  // Edit mode: load branches once customer is known (keep saved branch; no policy overwrite).
  useEffect(() => {
    if (isCreate || !customerId) return;
    const preferred = branchIdRef.current
      ? Number(branchIdRef.current)
      : (initial?.branch_id ?? null);
    void loadBranchesForCustomer(customerId, preferred, { prefill: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCreate, customerId]);

  const saveLeaveRow = async (row: LeaveRow) => {
    let saved: LeaveRow = { ...row };
    // Persist immediately when editing an existing project (modal Save).
    if (!isCreate && projectId != null && row.leave_type_id) {
      const payload = leaveRowPayload(row);
      if (row.id) {
        await crmPut(`/api/projects/leave-policies/${row.id}`, payload);
      } else {
        const res = await crmPost<Record<string, unknown>>(
          `/api/projects/${projectId}/leave-policies`,
          payload,
        );
        const newId = res.data?.id != null ? Number(res.data.id) : undefined;
        if (newId) saved = { ...saved, id: newId };
      }
    }
    if (isCreate) setPolicyUserEdited(true);
    setLeaveRows((rows) => {
      const has = rows.some((r) => r.key === saved.key);
      if (has) return rows.map((r) => (r.key === saved.key ? saved : r));
      return [...rows, saved];
    });
  };

  const deleteLeaveRow = async (row: LeaveRow) => {
    if (row.id) {
      // Existing row — delete via flat API when project is known; else queue for wizard save.
      if (!isCreate && projectId != null) {
        try {
          await crmDelete(`/api/projects/leave-policies/${row.id}`);
        } catch (e: any) {
          notify(e?.message || "Failed to delete leave policy", "err");
          throw e;
        }
      } else {
        setRemovedLeaveIds((ids) => [...ids, row.id!]);
      }
    }
    if (isCreate) setPolicyUserEdited(true);
    setLeaveRows((rows) => rows.filter((r) => r.key !== row.key));
  };

  const addLeaveType = async (name: string): Promise<LeaveType | null> => {
    const q = name.trim();
    if (!q) {
      notify("Enter a leave name to add", "err");
      return null;
    }
    setAddingType(true);
    try {
      const res = await crmPost<LeaveType>("/api/leave-policy-types", { name: q });
      const row = res.data;
      setLeaveTypes((prev) => [...prev, row].sort((a, b) => a.name.localeCompare(b.name)));
      return row;
    } catch (e: any) {
      notify(e?.message || "Failed to add leave type", "err");
      return null;
    } finally {
      setAddingType(false);
    }
  };

  const title = isCreate
    ? "New Project"
    : `Edit Project — ${name || initial?.name || ""}`;

  const header = (
    <WizardTopBar
      title={title}
      stepIndex={clampedStep}
      totalSteps={totalSteps}
      stepPct={stepPct}
      busy={saving}
      showAutosave={false}
    />
  );
  const footer = (
    <WizardFooter
      stepIndex={clampedStep}
      totalSteps={totalSteps}
      stepPct={stepPct}
      isFirstStep={isFirstStep}
      isLastStep={isLastStep}
      busy={saving}
      onPrev={goPrev}
      onNext={goNext}
      onSubmit={() => void submit()}
      submitLabel={isCreate ? "Create project" : "Save changes"}
      submitBusyLabel={isCreate ? "Creating…" : "Saving…"}
    />
  );

  const onKeyDownBody = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter") return;
    // A dialog opened from a step is portalled; its keys bubble here through React.
    if (!e.currentTarget.contains(e.target as Node)) return;
    // The start-date form saves with its own button — Enter there must not move the wizard.
    if ((e.target as HTMLElement).closest?.("[data-wizard-enter-off]")) return;
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "TEXTAREA") return;
    e.preventDefault();
    if (!isLastStep) goNext();
  };

  const renderStepBody = () => {
    switch (currentSection.key) {
      case "mapEmployees":
        return (
          <div className="space-y-4">
            <p className="text-xs text-muted">
              {isSow
                ? "Optional — who works on this SOW project. No rate here: the project is billed by milestone."
                : <>Optional — map the team now, or skip and use Project Employees → Map employee later.
                  Each row needs the employee and a billing rate; the rate takes effect from the
                  onboarding date (today when blank).</>}
            </p>
            {empRows.map((r, i) => {
              const picked = empOptions.find((e) => String(e.id) === r.employeeId);
              return (
                <div key={i} className="rounded-card border border-[color:var(--wiz-border)] bg-surface-1/40 shadow-raised">
                  <div className="flex items-center justify-between gap-2 border-b border-[color:var(--wiz-border)] px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600/15 text-[11px] font-bold text-brand-600 dark:text-brand-300">
                        {i + 1}
                      </span>
                      <span className="truncate text-sm font-bold text-primary">
                        {picked ? picked.label : `Employee ${i + 1}`}
                      </span>
                      {picked?.email && (
                        <span className="hidden truncate text-xs text-muted sm:inline">· {picked.email}</span>
                      )}
                    </div>
                    {empRows.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remove this employee row"
                        className="shrink-0 rounded-control p-1.5 text-muted transition-colors duration-micro hover:bg-surface-2 hover:text-danger"
                        onClick={() => setEmpRows((rows) => rows.filter((_, idx) => idx !== i))}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                  <div className="grid gap-x-5 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
                    <div className="sm:col-span-2">
                      <WizardField label="Employee" required={!!(r.rate || r.onboarding)} error={errors[`emp_who_${i}`]} filled={!!r.employeeId}>
                        <SearchableSelect
                          value={r.employeeId}
                          onChange={(v) => setEmpRow(i, { employeeId: v })}
                          options={empOptions.map((e) => ({ value: String(e.id), label: e.label }))}
                          searchable
                          placeholder="Search employee by name…"
                          err={errors[`emp_who_${i}`]}
                        />
                      </WizardField>
                    </div>
                    <WizardField label="Onboarding date" filled={!!r.onboarding}>
                      <input type="date" className={inputCls} value={r.onboarding}
                        onChange={(e) => setEmpRow(i, { onboarding: e.target.value })} />
                    </WizardField>
                    {!isSow && (<>
                    <WizardField label={`Billing rate (${symbolOf(currency)})`} required={!!r.employeeId} error={errors[`emp_rate_${i}`]} filled={Number(r.rate) > 0}>
                      <input type="number" min={0} step="0.01" className={inputCls} value={r.rate}
                        placeholder={currency === "USD" ? "e.g. 60" : "e.g. 85000"}
                        onChange={(e) => setEmpRow(i, { rate: e.target.value })} />
                    </WizardField>
                    <WizardField label="Rate is priced per" required={!!r.employeeId}
                      error={errors[`emp_unit_${i}`]} filled={!!r.unit}>
                      <select className={inputCls} value={r.unit} aria-invalid={!!errors[`emp_unit_${i}`]}
                        onChange={(e) => setEmpRow(i, { unit: e.target.value })}>
                        <option value="">Select unit…</option>
                        {BILLING_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                      </select>
                    </WizardField>
                    </>)}
                    <WizardField label="Location" filled>
                      <select className={inputCls} value={r.location} onChange={(e) => setEmpRow(i, { location: e.target.value })}>
                        {MAP_LOCATIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                      </select>
                    </WizardField>
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-control border border-[color:var(--wiz-border)] px-3 py-2 text-sm font-semibold text-secondary transition-colors duration-micro hover:border-strong hover:text-primary"
              onClick={() => setEmpRows((rows) => [...rows, emptyEmpRow()])}
            >
              <Plus size={14} /> Add another employee
            </button>
          </div>
        );
      case "projectDates":
        return (
          <div className="space-y-4">
            <WizardGroup
              icon={CalendarClock}
              title="Project start date"
              hint="Showing the current start — change it and press Update start date"
              done
              cols={1}
              accent="from-sky-500 to-indigo-600"
            >
              {projectId != null ? (
                <ProjectStartDateBody projectId={projectId} notify={notify} onChanged={onDatesChanged} />
              ) : null}
            </WizardGroup>
          </div>
        );
      case "team":
        return projectId != null ? (
          <ProjectTeamStep projectId={projectId} currency={currency} isSow={isSow} notify={notify}
            onChanged={onDatesChanged} />
        ) : null;
      case "billingType":
        return (
          <div className="space-y-4">
            <BillingModelChooser value={billingModel} onChange={setBillingModel} />
            <ProjectCurrencyChooser value={currency} onChange={setCurrency} />
            {currency !== savedCurrency && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                After saving, the team&rsquo;s rates are read in {currency === "USD" ? "US dollars" : "rupees"} and invoices draw {currency} POs only.
                The rate numbers are not converted — check them on the Team step. Refused once an invoice exists on the project.
              </p>
            )}
            {billingModel !== savedModel && (
              <p className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
                <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                {billingModel === "SOW"
                  ? "After saving, this project has a Milestones tab instead of Timesheet and owes no timesheets. Timesheets already made stay as they are."
                  : "After saving, the team owes monthly timesheets again and the Timesheet tab comes back. Milestones already added stay on record."}
              </p>
            )}
          </div>
        );
      case "milestones":
        return (
          <MilestonesStep rows={msRows} setRows={setMsRows} error={errors.ms}
            contractValue={contractValue} setContractValue={setContractValue}
            splitHow={splitHow} setSplitHow={setSplitHow} currency={currency} />
        );
      case "projectDetails":
        return (
          <div className="space-y-4">
            <BillingModelChooser value={billingModel} onChange={setBillingModel} />
            <ProjectCurrencyChooser value={currency} onChange={setCurrency} />
            <WizardGroup
              icon={FolderKanban}
              title="Name the project"
              hint="What the team, timesheets and invoices will call it"
              done={!!name.trim()}
              cols={1}
              accent="from-indigo-500 to-violet-600"
            >
              <WizardField
                label="Project name"
                required
                error={errors.name}
                icon={<FolderKanban size={15} className="text-muted" aria-hidden />}
                filled={!!name.trim()}
              >
                <input className={inputCls} value={name} maxLength={120}
                  placeholder="e.g. Harman · Infotainment platform team"
                  onChange={(e) => setName(e.target.value)} />
              </WizardField>
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[color:var(--wiz-muted)]">
                  <CircleDot size={13} aria-hidden /> Status
                </div>
                <div role="radiogroup" aria-label="Project status" className="flex flex-wrap gap-2">
                  {PROJECT_STATUSES.map((s) => {
                    const on = status === s;
                    const tone = s === "Active" ? "emerald" : s === "On_Hold" ? "amber" : "slate";
                    return (
                      <button key={s} type="button" role="radio" aria-checked={on} onClick={() => setStatus(s)}
                        className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors duration-micro ${
                          on
                            ? tone === "emerald" ? "bg-emerald-600 text-[#fff] ring-emerald-600"
                              : tone === "amber" ? "bg-amber-500 text-[#fff] ring-amber-500"
                                : "bg-slate-700 text-[#fff] ring-slate-700"
                            : "bg-[color:var(--wiz-elevated)] text-secondary ring-[color:var(--wiz-border)] hover:text-primary"}`}>
                        {on ? <Check size={14} aria-hidden /> : null}
                        {s.replace(/_/g, " ")}
                      </button>
                    );
                  })}
                </div>
              </div>
            </WizardGroup>

            <WizardGroup
              icon={Building2}
              title="Who it is for"
              hint={`${customerOptions.length} active customer${customerOptions.length === 1 ? "" : "s"} · the same list as the Customers tab`}
              done={!!customerId && (!branchRequired || !!branchId)}
              cols={1}
              accent="from-sky-500 to-cyan-600"
            >
              <WizardField
                label="Customer"
                required
                error={errors.customer}
                icon="building"
                filled={false /* the picker draws its own "Change"; the group header shows the tick */}
              >
                <SearchableSelect
                  value={customerId}
                  options={customerOptions}
                  onChange={onCustomerChange}
                  placeholder="Search active customers…"
                  err={errors.customer}
                />
              </WizardField>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[color:var(--wiz-muted)]">
                  <GitBranch size={13} aria-hidden /> Branch
                  {branchRequired ? <span className="text-rose-500">*</span> : null}
                  {branches.length > 0 ? (
                    <span className="ml-auto font-normal">{branches.length} branch{branches.length === 1 ? "" : "es"}</span>
                  ) : null}
                </div>
                {!customerId ? (
                  <p className="rounded-xl border border-dashed border-[color:var(--wiz-border)] px-4 py-3 text-sm text-[color:var(--wiz-muted)]">
                    Pick the customer first — its branches appear here.
                  </p>
                ) : branchesLoading ? (
                  <p className="rounded-xl border border-dashed border-[color:var(--wiz-border)] px-4 py-3 text-sm text-[color:var(--wiz-muted)]">
                    Loading {customerLabel || "the customer"}&rsquo;s branches…
                  </p>
                ) : branches.length === 0 ? (
                  <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-100">
                    {customerLabel || "This customer"} has no branch yet — the project will follow the customer&rsquo;s default policy.
                  </p>
                ) : branches.length > 8 ? (
                  <SearchableSelect
                    value={branchId}
                    options={branchOptions}
                    onChange={onBranchChange}
                    placeholder="Search branches…"
                    err={errors.branch}
                  />
                ) : (
                  <div role="radiogroup" aria-label="Branch" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {branches.map((b) => {
                      const on = String(b.id) === branchId;
                      return (
                        <button key={b.id} type="button" role="radio" aria-checked={on}
                          onClick={() => onBranchChange(String(b.id))}
                          className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-shadow duration-micro ${
                            on
                              ? "border-transparent bg-[color:var(--wiz-bg)] shadow-raised ring-2 ring-sky-500"
                              : "border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] hover:shadow-raised"}`}>
                          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${on ? "bg-sky-600 text-[#fff]" : "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300"}`}>
                            {on ? <Check size={15} aria-hidden /> : <GitBranch size={15} aria-hidden />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[color:var(--wiz-text)]" title={b.branch_name}>
                            {b.branch_name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {errors.branch && branches.length > 0 && branches.length <= 8 ? (
                  <p className="mt-1.5 text-xs font-semibold text-rose-600">{errors.branch}</p>
                ) : null}
              </div>
            </WizardGroup>

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] px-4 py-3 text-xs text-[color:var(--wiz-muted)]">
              <Sparkles size={14} className="text-violet-500" aria-hidden />
              {branchId ? (
                <span>
                  Next steps are pre-filled from <span className="font-bold text-[color:var(--wiz-text)]">{branchLabel || "the branch"}</span>:
                </span>
              ) : (
                <span>After this step:</span>
              )}
              {(isSow ? ["Milestones", "Map employees (optional)"]
                : ["Leave & holiday policy", "Billing properties", "Map employees (optional)"]).map((t, i) => (
                <span key={t} className="inline-flex items-center gap-2">
                  {i > 0 ? <ArrowRight size={12} aria-hidden /> : null}
                  <span className="rounded-full bg-[color:var(--wiz-bg)] px-2.5 py-1 font-semibold text-[color:var(--wiz-text)] ring-1 ring-inset ring-[color:var(--wiz-border)]">{t}</span>
                </span>
              ))}
            </div>
          </div>
        );
      case "leavePolicy":
        return (
          <div className="space-y-8">
            {!isCreate && (
              <WizardField
                label="Branch"
                required={branchRequired}
                error={errors.branch}
                icon={<GitBranch size={15} className="text-muted" aria-hidden />}
                filled={!!branchId}
              >
                <SearchableSelect
                  value={branchId}
                  options={branchOptions}
                  onChange={onBranchChange}
                  disabled={!customerId || branchesLoading}
                  placeholder={
                    !customerId
                      ? "Select a customer first"
                      : branchesLoading
                        ? "Loading branches…"
                        : branches.length === 0
                          ? "No branches for this customer"
                          : "Select branch…"
                  }
                  err={errors.branch}
                />
              </WizardField>
            )}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-primary">Leave &amp; Holiday Billing</h3>
              <LeaveHolidayBillingSection
                pol={pol}
                setP={setP}
                errors={errors}
                identity={isCreate ? undefined : {
                  name, setName, status, setStatus,
                }}
              />
            </div>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-primary">Leave Billing Policy</h3>
                {branchId && (
                  <button type="button" className={btnSecondary} onClick={() => void loadLeaveRowsFromBranch()}
                    title="Copy the branch's leave rows (or the customer defaults) into this project — then edit as needed">
                    Load from branch policy
                  </button>
                )}
              </div>
              {leaveSource === "branch" || leaveSource === "customer" ? (
                <p className="text-[11px] text-muted">
                  Copied from the {leaveSource === "customer" ? "customer's default" : "branch's"} leave policy —
                  these rows belong to this project now; edit or remove any of them.
                </p>
              ) : null}
              <LeaveBillingPolicySection
                leaveRows={leaveRows}
                leaveTypes={leaveTypes}
                errors={errors}
                addingType={addingType}
                onSaveRow={(row) => saveLeaveRow(row)}
                onDeleteRow={(row) => deleteLeaveRow(row)}
                onAddType={addLeaveType}
              />
            </div>
          </div>
        );
      case "billingProps":
        return <BillingPropertiesSection pol={pol} setP={setP} errors={errors} />;
      default:
        return null;
    }
  };

  return (
    <WizardShell
      onClose={onClose}
      topBar={header}
      footer={footer}
      steps={wizardSteps}
      currentIndex={clampedStep}
      maxReached={maxReached}
      onSelectStep={goToStep}
      stepProgressPct={stepCompletePct}
      ariaLabel={isCreate ? "New project wizard steps" : "Edit project wizard steps"}
    >
      <div onKeyDown={onKeyDownBody}>
        <WizardStepCard stepKey={currentSection.key} stepDir={stepDir}>
          <SectionHeaderBanner
            title={currentSection.title}
            description={currentSection.description}
            icon={currentSection.icon}
            headingRef={stepHeadingRef}
          />
          {renderStepBody()}
        </WizardStepCard>
      </div>
      {branchReloadConfirm && (
        <ConfirmModal
          title="Reload branch policies?"
          message={`Reload policies from ${branchReloadConfirm.branchName}?`}
          confirmLabel="Reload"
          onClose={() => setBranchReloadConfirm(null)}
          onConfirm={() => {
            applyBranchPolicy(branchReloadConfirm.branchId, branchReloadConfirm.payload);
            setBranchReloadConfirm(null);
          }}
        />
      )}
    </WizardShell>
  );
}

/** Edit Project — Leave & Holiday Billing Policy + Billing Properties. */
export function EditProjectWizard({
  initial,
  onClose,
  onSaved,
  notify,
  onDatesChanged,
}: {
  initial: ProjectWizardInitial;
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
  /** The last working day changed (saved at once from the Project Dates step). */
  onDatesChanged?: () => void;
}) {
  return (
    <ProjectWizard
      mode="edit"
      initial={initial}
      onClose={onClose}
      onSaved={() => onSaved()}
      notify={notify}
      onDatesChanged={onDatesChanged}
    />
  );
}

/** New Project — Project Details + same merged policy sections as Edit.
 * No Opportunity field: projects stand on their own (internal work, direct
 * engagements). Forcing a pick here fabricated sales lineage. */
export function CreateProjectWizard({
  onClose,
  onSaved,
  notify,
}: {
  onClose: () => void;
  onSaved: (project: { id: number }) => void;
  notify: Notify;
}) {
  return (
    <ProjectWizard
      mode="create"
      onClose={onClose}
      onSaved={(p) => { if (p) onSaved(p); }}
      notify={notify}
    />
  );
}

/* ============================================ T&M or SOW (30 Nov 2026) */

/** The two ways a project is billed — big radio cards. */
export function BillingModelChooser({ value, onChange }: { value: BillingModel; onChange: (v: BillingModel) => void }) {
  return (
    <section className="rounded-2xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-bg)] p-4 sm:p-5">
      <header className="mb-3 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-fuchsia-500 to-indigo-600 text-white shadow">
          <Layers size={17} aria-hidden />
        </span>
        <div>
          <h3 className="text-sm font-bold text-[color:var(--wiz-text)]">How is this project billed?</h3>
          <p className="text-xs text-[color:var(--wiz-muted)]">This decides whether the project has timesheets or milestones.</p>
        </div>
      </header>
      <div role="radiogroup" aria-label="How the project is billed" className="grid gap-3 sm:grid-cols-2">
        {BILLING_MODELS.map((m) => {
          const on = value === m.key;
          const sow = m.key === "SOW";
          return (
            <button key={m.key} type="button" role="radio" aria-checked={on} onClick={() => onChange(m.key)}
              className={`relative rounded-2xl border p-4 text-left transition-shadow duration-micro ${on
                ? `border-transparent bg-[color:var(--wiz-elevated)] shadow-raised ring-2 ${sow ? "ring-teal-500" : "ring-indigo-500"}`
                : "border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] hover:shadow-raised"}`}>
              <span className="flex items-center gap-3">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[#fff] shadow ${sow
                  ? "bg-gradient-to-br from-teal-500 to-emerald-600" : "bg-gradient-to-br from-indigo-500 to-sky-600"}`}>
                  {sow ? <Flag size={20} aria-hidden /> : <Clock3 size={20} aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-bold text-[color:var(--wiz-text)]">
                    {m.title} <span className="text-xs font-semibold text-[color:var(--wiz-muted)]">({sow ? "without timesheet" : "with timesheet"})</span>
                  </span>
                  <span className="block text-xs text-[color:var(--wiz-muted)]">{m.sub}</span>
                </span>
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ring-2 ${on
                  ? sow ? "bg-teal-600 text-[#fff] ring-teal-600" : "bg-indigo-600 text-[#fff] ring-indigo-600"
                  : "ring-[color:var(--wiz-border)]"}`}>
                  {on ? <Check size={14} aria-hidden /> : null}
                </span>
              </span>
              <ul className="mt-3 space-y-1">
                {m.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-1.5 text-xs text-[color:var(--wiz-text)]">
                    <Check size={13} className={`mt-0.5 shrink-0 ${sow ? "text-teal-600" : "text-indigo-600"}`} aria-hidden /> {pt}
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** The project's currency (5 Dec 2026) — the same ₹ / $ choice as the PO form. */
export function ProjectCurrencyChooser({ value, onChange }: { value: CurrencyCode; onChange: (v: CurrencyCode) => void }) {
  return (
    <section className="rounded-2xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-bg)] p-4 sm:p-5">
      <header className="mb-3 flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-sky-600 text-base font-extrabold text-[#fff] shadow">
          {symbolOf(value)}
        </span>
        <div>
          <h3 className="text-sm font-bold text-[color:var(--wiz-text)]">Which currency does the project bill in?</h3>
          <p className="text-xs text-[color:var(--wiz-muted)]">The team&rsquo;s billing rates are in it, and its invoices draw POs of the same currency.</p>
        </div>
      </header>
      <div role="radiogroup" aria-label="Project currency" className="grid gap-3 sm:grid-cols-2">
        {CURRENCIES.map((c) => {
          const on = value === c.code;
          return (
            <button key={c.code} type="button" role="radio" aria-checked={on} onClick={() => onChange(c.code)}
              className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition-shadow duration-micro ${on
                ? "border-transparent bg-[color:var(--wiz-elevated)] shadow-raised ring-2 ring-emerald-500"
                : "border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] hover:shadow-raised"}`}>
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-lg font-extrabold ${on
                ? "bg-gradient-to-br from-emerald-500 to-teal-600 text-[#fff]" : "bg-[color:var(--wiz-bg)] text-[color:var(--wiz-text)]"}`}>
                {c.symbol}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-[color:var(--wiz-text)]">{c.label}</span>
                <span className="block text-xs text-[color:var(--wiz-muted)]">
                  {c.code === "USD" ? "Rates in $ — e.g. VinFast; invoices in dollars" : "Rates in ₹ — every Indian customer"}
                </span>
              </span>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ring-2 ${on
                ? "bg-emerald-600 text-[#fff] ring-emerald-600" : "ring-[color:var(--wiz-border)]"}`}>
                {on ? <Check size={14} aria-hidden /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Create a SOW project: its milestones, optional — the Milestones tab takes more later. */
function MilestonesStep({ rows, setRows, error, contractValue, setContractValue, splitHow, setSplitHow, currency = "INR" }: {
  currency?: string;
  rows: MilestoneDraft[];
  setRows: React.Dispatch<React.SetStateAction<MilestoneDraft[]>>;
  error?: string;
  contractValue: string;
  setContractValue: (v: string) => void;
  splitHow: string;
  setSplitHow: (v: string) => void;
}) {
  const setRow = (key: string, patch: Partial<MilestoneDraft>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const total = draftsTotal(rows);
  const value = num(contractValue) ?? 0;
  const fill = () => {
    const next = splitContract(value, splitHow);
    if (next) setRows(next);
  };
  const canFill = value > 0 && !!splitContract(value, splitHow);
  return (
    <div className="space-y-4">
      <WizardGroup icon={Sparkles} title="Quick fill (optional)" cols={1} accent="from-fuchsia-500 to-violet-600"
        hint="Type the contract value and split it — equal parts, or by % like 30, 40, 30">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[color:var(--wiz-muted)]">Contract value before GST ({symbolOf(currency)})</span>
            <input className={`${inputCls} !w-52`} inputMode="decimal" value={contractValue} placeholder="e.g. 1200000"
              onChange={(e) => setContractValue(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-[color:var(--wiz-muted)]">Split into</span>
            <input className={`${inputCls} !w-44`} value={splitHow} placeholder="3  or  30, 40, 30"
              onChange={(e) => setSplitHow(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-1.5 pb-1">
            {["2", "3", "4", "30, 40, 30", "50, 50"].map((o) => (
              <button key={o} type="button" onClick={() => setSplitHow(o)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${splitHow === o
                  ? "bg-violet-600 text-[#fff] ring-violet-600" : "bg-[color:var(--wiz-elevated)] text-secondary ring-[color:var(--wiz-border)]"}`}>
                {/^\d+$/.test(o) ? `${o} equal` : `${o} %`}
              </button>
            ))}
          </div>
          <button type="button" onClick={fill} disabled={!canFill}
            className="inline-flex h-10 items-center gap-1.5 rounded-control bg-violet-600 px-3.5 text-sm font-semibold text-[#fff] hover:bg-violet-700 disabled:opacity-50">
            <Sparkles size={14} aria-hidden /> Fill milestones
          </button>
        </div>
      </WizardGroup>

      <WizardGroup icon={Flag} title="Milestones" cols={1} accent="from-teal-500 to-emerald-600"
        done={filledDrafts(rows).length > 0 && !draftsProblem(rows)}
        hint={`${filledDrafts(rows).length} milestone${filledDrafts(rows).length === 1 ? "" : "s"} · ${fmtMoney(total, currency)} before GST${value > 0 && Math.abs(value - total) > 0.005 ? ` · contract ${fmtMoney(value, currency)}` : ""}`}>
        <div className="space-y-2.5">
          {rows.map((r, i) => (
            <div key={r.key} className="grid items-start gap-2 rounded-xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] p-3 sm:grid-cols-[2rem_minmax(0,1fr)_10rem_11rem_2rem]">
              <span className="mt-2 grid h-7 w-7 place-items-center rounded-full bg-teal-600 text-xs font-bold text-[#fff]">{i + 1}</span>
              <div>
                <input className={inputCls} value={r.description} maxLength={512} aria-label={`Milestone ${i + 1} — what it is for`}
                  placeholder="What it is for — e.g. Design sign-off" onChange={(e) => setRow(r.key, { description: e.target.value })} />
                {!r.description && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {MILESTONE_PICKS.slice(0, 5).map((p) => (
                      <button key={p} type="button" onClick={() => setRow(r.key, { description: p })}
                        className="rounded-full bg-[color:var(--wiz-bg)] px-2 py-0.5 text-[11px] text-secondary ring-1 ring-inset ring-[color:var(--wiz-border)] hover:text-primary">{p}</button>
                    ))}
                  </div>
                )}
              </div>
              <input type="date" className={inputCls} value={r.planned_date} aria-label={`Milestone ${i + 1} — due date`}
                onChange={(e) => setRow(r.key, { planned_date: e.target.value })} />
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted">{symbolOf(currency)}</span>
                <input className={`${inputCls} !pl-7 font-semibold`} inputMode="decimal" value={r.amount}
                  aria-label={`Milestone ${i + 1} — amount before GST`} placeholder="Amount before GST"
                  onChange={(e) => setRow(r.key, { amount: e.target.value })} />
              </div>
              <button type="button" aria-label={`Remove milestone ${i + 1}`} disabled={rows.length === 1}
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                className="mt-1.5 rounded-control p-1.5 text-muted hover:bg-rose-50 hover:text-rose-700 disabled:opacity-30 dark:hover:bg-rose-950/40">
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setRows((rs) => [...rs, newDraft()])}
            className="inline-flex items-center gap-1.5 rounded-control border border-dashed border-teal-400 px-3 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/30">
            <Plus size={14} aria-hidden /> Add milestone
          </button>
          {error && <p className="text-xs font-semibold text-rose-600">{error}</p>}
          <p className="text-[11px] text-[color:var(--wiz-muted)]">
            Leave a row blank to skip it. Finance generates each invoice from the project&rsquo;s Milestones tab and picks the PO then.
          </p>
        </div>
      </WizardGroup>
    </div>
  );
}
