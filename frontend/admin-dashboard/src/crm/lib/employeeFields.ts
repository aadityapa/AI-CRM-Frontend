/**
 * The employee record as HR works it (29 Sep 2026, user ask: "only the required
 * details on the Employee page, and make adding details easy — not a 7-step
 * wizard of empty boxes").
 *
 * ONE declarative list of the fields each profile card holds. A field is
 * `core` when HR needs it on every employee (it always shows, and a blank one
 * is flagged "Not added" and counted in the completeness ring) — the rest are
 * optional: shown only once filled, and offered behind "Add more details" in
 * the form. `mandatory` fields are the two the server refuses to save without.
 * Everything here is PURE; `Employees.tsx` renders it.
 */

export type EmpFieldKind =
  | "text" | "email" | "tel" | "date" | "number" | "select" | "ref" | "skills" | "toggle" | "money";

export type EmpRef = "departments" | "designations" | "people";

export type EmpField = {
  key: string;
  label: string;
  kind: EmpFieldKind;
  /** Needed on every employee: always shown, counted in completeness. */
  core?: boolean;
  /** The server refuses to save without it. */
  mandatory?: boolean;
  options?: { value: string; label: string }[];
  ref?: EmpRef;
  /** Payload key holding the readable value of a `ref` field. */
  display?: string;
  placeholder?: string;
  upper?: boolean;
  maxLength?: number;
  hint?: string;
  /** Shown (and counted) only for a trainee — see `isTrainee`. */
  traineeOnly?: boolean;
};

export type EmpCardKey = "job" | "personal" | "attendance";

const opts = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));

/** The four employment types HR picks from (20 Nov 2026) — keys are the
 *  server's (`services/employees.EMPLOYMENT_TYPES`), labels are what HR reads. */
export const EMPLOYMENT_TYPES = [
  { value: "Full_Time", label: "Full-Time" },
  { value: "Part_Time", label: "Part-Time" },
  { value: "Contract", label: "Contract / Consultant" },
  { value: "Intern", label: "Intern" },
];

/** A trainee: designation / role says "Trainee", or employment type Intern
 *  (9 Dec 2026, user decision: either of the two). PURE. */
export function isTrainee(emp: Record<string, any> | null | undefined): boolean {
  if (!emp) return false;
  if (emp.employment_type === "Intern") return true;
  return /trainee/i.test(`${emp.designation_name || ""} ${emp.designation || ""} ${emp.role_title || ""}`);
}

/** Does this field belong on this employee's page? A trainee-only field shows
 *  for a trainee, and stays once recorded (kept after they go full-time). */
export function fieldApplies(emp: Record<string, any>, f: EmpField): boolean {
  return !f.traineeOnly || isTrainee(emp) || isFilled(emp, f);
}

/** The day they started with Karnex: the earlier of the trainee joined date
 *  and the full-time date of joining (the bench counts from here). PURE. */
export function karnexStart(emp: Record<string, any> | null | undefined): string | null {
  const ds = [emp?.trainee_joined_date, emp?.date_of_joining].filter(Boolean).map((d: string) => String(d).slice(0, 10));
  return ds.length ? ds.sort()[0] : null;
}

/** "Full_Time" → "Full-Time"; an unknown stored value is shown as typed. PURE. */
export function employmentTypeLabel(v?: string | null): string {
  if (!v) return "";
  return EMPLOYMENT_TYPES.find((t) => t.value === v)?.label || String(v).replace(/_/g, " ");
}

/** A yes / no answer where "No" is a real answer (a toggle would hide it). */
const YES_NO = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];

export const EMPLOYEE_CARDS: Record<EmpCardKey, { title: string; subtitle: string; fields: EmpField[] }> = {
  job: {
    title: "Job details",
    subtitle: "Where they sit in Karnex",
    /* No CTC on this card (28 Oct 2026, user request) — the salary is not shown on
       the Employee page. The offer-time details HR fills on the candidate profile
       (offer letter ref · customer onboarding · relocation) are copied here at
       Joined, so they are listed as optional fields: shown once filled. */
    fields: [
      { key: "employee_code", label: "Employee ID", kind: "text", core: true, placeholder: "e.g. 324" },
      { key: "email", label: "Official email", kind: "email", core: true, mandatory: true },
      /* Trainees only (9 Dec 2026): the day they joined as a trainee; Date of
         joining stays the full-time date. The bench counts from the earlier. */
      { key: "trainee_joined_date", label: "Trainee joined date", kind: "date", core: true, traineeOnly: true,
        hint: "The day they joined Karnex as a trainee — the bench is counted from here" },
      { key: "date_of_joining", label: "Date of joining", kind: "date", core: true,
        hint: "For a trainee: the day they became full-time" },
      { key: "employment_type", label: "Employment type", kind: "select", core: true, options: EMPLOYMENT_TYPES },
      { key: "department_id", label: "Department", kind: "ref", ref: "departments", display: "department_name", core: true },
      { key: "designation_id", label: "Designation", kind: "ref", ref: "designations", display: "designation_name", core: true },
      { key: "reporting_manager_id", label: "Reporting manager", kind: "ref", ref: "people", display: "reporting_manager_name", core: true },
      /* Based + work location (26 Nov 2026, user ask); Profile type left the
         card the same day (every joiner is created Internal — it said nothing). */
      { key: "based_location", label: "Based location", kind: "text", core: true, placeholder: "e.g. Pune",
        hint: "The city / Karnex office they are based at" },
      { key: "work_location", label: "Work location", kind: "text", core: true, placeholder: "e.g. Bengaluru — customer site",
        hint: "Where they work today (the customer's site)" },
      { key: "is_active", label: "Status", kind: "toggle", core: true },
      { key: "reporting_hr_id", label: "Reporting HR", kind: "ref", ref: "people", display: "reporting_hr_name" },
      { key: "role_title", label: "Role", kind: "text" },
      { key: "experience_years", label: "Experience before joining (yrs)", kind: "number" },
      { key: "offer_letter_reference", label: "Offer letter reference", kind: "text", maxLength: 255 },
      { key: "customer_onboarding_date", label: "Customer onboarding date", kind: "date" },
      { key: "relocation_applicable", label: "Relocation applicable", kind: "select", options: YES_NO },
      { key: "skills", label: "Skills", kind: "skills" },
      { key: "portal_access", label: "Portal access", kind: "toggle" },
    ],
  },
  personal: {
    title: "Personal details",
    subtitle: "Who they are and how to reach them",
    fields: [
      { key: "first_name", label: "First name", kind: "text", core: true, mandatory: true },
      { key: "last_name", label: "Last name", kind: "text", core: true },
      { key: "phone", label: "Phone", kind: "tel", core: true, placeholder: "10-digit mobile" },
      { key: "personal_email", label: "Personal email", kind: "email", core: true },
      { key: "date_of_birth", label: "Date of birth", kind: "date", core: true },
      { key: "gender", label: "Gender", kind: "select", core: true, options: opts(["Male", "Female", "Other"]) },
      { key: "title", label: "Title", kind: "select", options: opts(["Mr", "Ms", "Mrs", "Dr"]) },
      { key: "middle_name", label: "Middle name", kind: "text" },
      { key: "display_name", label: "Display name", kind: "text" },
      { key: "blood_group", label: "Blood group", kind: "select", options: opts(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]) },
      { key: "emergency_number", label: "Emergency number", kind: "tel" },
      { key: "pan", label: "PAN", kind: "text", upper: true, maxLength: 10, placeholder: "ABCDE1234F" },
      { key: "aadhar", label: "Aadhaar", kind: "text", maxLength: 12, placeholder: "12-digit number" },
    ],
  },
  attendance: {
    title: "Attendance rule",
    subtitle: "Only when this person's hours differ from the branch policy",
    fields: [
      { key: "min_hours_full_day", label: "Min hours for a full day", kind: "number" },
      { key: "min_hours_half_day", label: "Min hours for a half day", kind: "number" },
      { key: "normal_hours_per_day", label: "Normal hours per day", kind: "number" },
    ],
  },
};

export type EmpDraftValue = string | boolean | string[];

/** A value HR has actually recorded (a toggle is always an answer). */
export function isFilled(emp: Record<string, any>, f: EmpField): boolean {
  const v = emp?.[f.key];
  if (f.kind === "toggle") return f.core ? true : Boolean(v);
  if (f.kind === "skills") return Array.isArray(v) && v.length > 0;
  return v !== null && v !== undefined && String(v).trim() !== "";
}

/** Core fields plus any optional field that holds something. */
export function visibleFields(emp: Record<string, any>, fields: EmpField[]): EmpField[] {
  return fields.filter((f) => fieldApplies(emp, f) && (f.core || isFilled(emp, f)));
}

/** Optional fields still blank — what "Add more details" offers. */
export function hiddenFields(emp: Record<string, any>, fields: EmpField[]): EmpField[] {
  return fields.filter((f) => fieldApplies(emp, f) && !f.core && !isFilled(emp, f));
}

/** Core fields not yet recorded, card by card (the completeness ring). */
export function missingCore(
  emp: Record<string, any>, skip: (f: EmpField) => boolean = () => false,
): { card: EmpCardKey; field: EmpField }[] {
  const out: { card: EmpCardKey; field: EmpField }[] = [];
  (Object.keys(EMPLOYEE_CARDS) as EmpCardKey[]).forEach((card) => {
    EMPLOYEE_CARDS[card].fields.forEach((f) => {
      if (f.core && f.kind !== "toggle" && !skip(f) && fieldApplies(emp, f) && !isFilled(emp, f)) out.push({ card, field: f });
    });
  });
  return out;
}

export function coreCount(skip: (f: EmpField) => boolean = () => false, emp?: Record<string, any>): number {
  return (Object.values(EMPLOYEE_CARDS)).reduce(
    (n, c) => n + c.fields.filter((f) => f.core && f.kind !== "toggle" && !skip(f)
      && (emp ? fieldApplies(emp, f) : !f.traineeOnly)).length, 0);
}

/** The form's starting value for one field. */
export function seedValue(emp: Record<string, any>, f: EmpField): EmpDraftValue {
  const v = emp?.[f.key];
  if (f.kind === "toggle") return Boolean(v);
  if (f.kind === "skills") return Array.isArray(v) ? [...v] : [];
  if (v === null || v === undefined) return f.key === "profile_type" ? "Internal" : "";
  if (f.kind === "date") return String(v).slice(0, 10);
  return String(v);
}

/** One form value → what the API takes. */
export function toApi(f: EmpField, v: EmpDraftValue): unknown {
  if (f.kind === "toggle") return Boolean(v);
  if (f.kind === "skills") return v;
  const s = String(v ?? "").trim();
  if (!s) return null;
  if (f.kind === "number" || f.kind === "money") {
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  if (f.kind === "ref") return Number(s);
  return f.upper ? s.toUpperCase() : s;
}

/** Only the fields that CHANGED, so a save never rewrites what HR did not touch. */
export function changedPayload(
  emp: Record<string, any>, fields: EmpField[], draft: Record<string, EmpDraftValue>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  fields.forEach((f) => {
    if (!(f.key in draft)) return;
    const before = JSON.stringify(seedValue(emp, f));
    const after = JSON.stringify(draft[f.key]);
    if (before !== after) out[f.key] = toApi(f, draft[f.key]);
  });
  return out;
}

/** A readable value for the card (null = nothing recorded). */
export function displayValue(emp: Record<string, any>, f: EmpField): string | null {
  if (!isFilled(emp, f)) return null;
  const v = emp[f.key];
  switch (f.kind) {
    case "toggle": return f.key === "is_active" ? (v ? "Active" : "Inactive") : (v ? "Yes" : "No");
    case "ref": return emp[f.display || ""] || `#${v}`;
    case "select": return f.options?.find((o) => o.value === String(v))?.label || String(v).replace(/_/g, " ");
    case "date": {
      const d = new Date(String(v));
      return Number.isNaN(d.getTime()) ? String(v)
        : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    }
    case "money": return `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
    case "number": return f.key === "experience_years" ? `${v} yrs` : String(v);
    case "skills": return (v as string[]).join(", ");
    default: return String(v);
  }
}

/** The two checks the server enforces, said before the round trip. */
export function validationError(draft: Record<string, EmpDraftValue>): string | null {
  if ("first_name" in draft && !String(draft.first_name || "").trim()) return "First name is required";
  if ("email" in draft && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(draft.email || "").trim())) {
    return "A valid official email is required";
  }
  return null;
}
