/** Every WORKING employee as a picker option (5 Dec 2026).
 *
 * Reported: "Manjeet Singh is on the Employees tab but I cannot assign him to the
 * project" — the Assign employee dialog read `/api/employees?limit=100`, i.e. the
 * hundred most recently updated people only. This pages through EVERY employee
 * (`fetchAllMaster`). Later the same day (user ask): only WORKING people — the
 * Employees tab's "Working" (`is_active`) — can be mapped to a project; a relieved
 * person is left out. One request per page load, shared by every picker. */
import { useEffect, useState } from "react";
import { fetchAllMaster } from "./fetchAllMaster";

export type EmployeeOption = { id: number; label: string; email: string; code: string; active: boolean };

let cache: Promise<EmployeeOption[]> | null = null;

export function employeeLabel(e: any): string {
  const name = [e.first_name, e.last_name].filter(Boolean).join(" ") || e.full_name || e.email || `Employee #${e.id}`;
  return `${name}${e.employee_code ? ` · ${e.employee_code}` : ""}${e.is_active === false ? " (Relieved)" : ""}`;
}

/** PURE — rows → options: working people only, by name. */
export function toEmployeeOptions(rows: any[]): EmployeeOption[] {
  return rows
    .filter((e) => e.is_active !== false)
    .map((e) => ({ id: Number(e.id), label: employeeLabel(e), email: e.email || "", code: e.employee_code || "",
      active: e.is_active !== false }))
    .sort((a, b) => Number(b.active) - Number(a.active) || a.label.localeCompare(b.label));
}

export function loadEmployeeOptions(): Promise<EmployeeOption[]> {
  if (!cache) {
    cache = fetchAllMaster<any>("/api/employees?is_active=true").then(toEmployeeOptions)
      .catch((e) => { cache = null; throw e; });
  }
  return cache;
}

export function useEmployeeOptions(): { options: EmployeeOption[]; loading: boolean; error: string } {
  const [options, setOptions] = useState<EmployeeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    loadEmployeeOptions()
      .then((o) => { if (alive) setOptions(o); })
      .catch((e) => { if (alive) setError(e?.message || "Could not load employees"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  return { options, loading, error };
}
