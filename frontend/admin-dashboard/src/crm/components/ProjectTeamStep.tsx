/** Edit project ▸ Team (5 Dec 2026).
 *
 * Reported: a project named for Manjeet Singh had Navakoti Snigdha mapped by
 * mistake; Manjeet could not be picked (the picker held 100 people) and Edit
 * project had no way to change the person. This step lists the team and, each
 * action saving at once:
 *  · Change employee — puts another person on the SAME assignment (dates, rates,
 *    leave rows stay), allowed until a timesheet of theirs is submitted /
 *    approved or invoiced (the server's `change_block` says why);
 *  · Remove — a mapping with nothing billed;
 *  · Add employee — rate in the project's currency.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { crmDelete, crmGet, crmPost } from "../api";
import { BILLING_UNITS } from "../lib/billingUnits";
import { fmtMoney, symbolOf } from "../lib/currency";
import { useEmployeeOptions } from "../lib/employeeOptions";
import { SearchableSelect } from "./SearchableSelect";
import { ConfirmModal, inputCls } from "./ui";

type Member = {
  id: number; employee_id: number; employee_name?: string | null; employee_email?: string | null;
  onboarding_date?: string | null; billing_rate?: number | null; billing_unit?: string | null;
  is_active: boolean; is_exit?: boolean; exit_date?: string | null; change_block?: string | null;
};

const LOCATIONS = [
  { value: "Onsite", label: "On Site" },
  { value: "Off-Shore", label: "Off-Shore" },
  { value: "Remote", label: "Remote" },
];
const REASON_PICKS = ["Wrong person mapped", "Replacement agreed with the customer", "Name corrected"];

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "?";
const fmtD = (d?: string | null) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";

/** PURE — who may still be added: not already on the project. */
export function addableOptions(options: { id: number; label: string }[], team: { employee_id: number }[]) {
  const taken = new Set(team.map((m) => m.employee_id));
  return options.filter((o) => !taken.has(o.id)).map((o) => ({ value: String(o.id), label: o.label }));
}

export function ProjectTeamStep({ projectId, currency, isSow, notify, onChanged }: {
  projectId: number;
  currency: string;
  isSow: boolean;
  notify: (msg: string, kind?: "ok" | "err") => void;
  onChanged?: () => void;
}) {
  const { options, loading: empLoading, error: empError } = useEmployeeOptions();
  const [team, setTeam] = useState<Member[] | null>(null);
  const [loadErr, setLoadErr] = useState("");
  const [changing, setChanging] = useState<number | null>(null);
  const [newPerson, setNewPerson] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [rowErr, setRowErr] = useState("");
  const [removing, setRemoving] = useState<Member | null>(null);
  const [removeErr, setRemoveErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [add, setAdd] = useState({ employeeId: "", onboarding: "", rate: "", unit: "", location: "Onsite" });
  const [addErr, setAddErr] = useState("");

  const load = useCallback(async () => {
    try {
      const r = await crmGet<{ team: Member[] }>(`/api/projects/${projectId}`);
      setTeam(r.data?.team || []);
      setLoadErr("");
    } catch (e: any) {
      setLoadErr(e?.message || "Could not load the team");
    }
  }, [projectId]);
  useEffect(() => { void load(); }, [load]);

  const after = async (msg: string) => {
    notify(msg);
    await load();
    onChanged?.();
  };
  const choices = useMemo(() => addableOptions(options, team || []), [options, team]);
  const sym = symbolOf(currency);

  const saveChange = async (m: Member) => {
    if (!newPerson) { setRowErr("Pick the employee who works on this project"); return; }
    if (reason.trim().length < 5) { setRowErr("Say in a few words why the employee changes"); return; }
    setBusy(true); setRowErr("");
    try {
      const r = await crmPost<any>(`/api/projects/${projectId}/employees/${m.id}/change-employee`,
        { employee_id: Number(newPerson), reason: reason.trim() });
      setChanging(null); setNewPerson(""); setReason("");
      await after(r.message || "Employee changed");
    } catch (e: any) {
      setRowErr(e?.message || "Could not change the employee");
    } finally { setBusy(false); }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true); setRemoveErr("");
    try {
      await crmDelete(`/api/projects/employees/${removing.id}`);
      const who = removing.employee_name || "Employee";
      setRemoving(null);
      await after(`${who} removed from the project`);
    } catch (e: any) {
      setRemoveErr(e?.message || "Could not remove the employee");
    } finally { setBusy(false); }
  };

  const saveAdd = async () => {
    if (!add.employeeId) { setAddErr("Pick the employee"); return; }
    if (!isSow && !(Number(add.rate) > 0)) { setAddErr(`Type the billing rate in ${currency}`); return; }
    if (!isSow && !add.unit) { setAddErr("Pick what the rate is priced per"); return; }
    setBusy(true); setAddErr("");
    const effFrom = add.onboarding || new Date().toISOString().slice(0, 10);
    try {
      await crmPost(`/api/projects/${projectId}/employees`, isSow
        ? { employee_id: Number(add.employeeId), billing_rate: 0, billing_unit: "Monthly",
          work_mode: add.location, onboarding_date: add.onboarding || null }
        : { employee_id: Number(add.employeeId), billing_rate: Number(add.rate), billing_unit: add.unit,
          work_mode: add.location, onboarding_date: add.onboarding || null,
          rates: [{ effective_from: effFrom, rate: Number(add.rate) }] });
      const who = options.find((o) => String(o.id) === add.employeeId)?.label || "Employee";
      setAdd({ employeeId: "", onboarding: "", rate: "", unit: "", location: "Onsite" });
      setAdding(false);
      await after(`${who} added to the project`);
    } catch (e: any) {
      setAddErr(e?.message || "Could not add the employee");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3" data-wizard-enter-off>
      <p className="text-xs text-[color:var(--wiz-muted)]">
        Each change here saves at once. Changing the employee keeps the assignment&rsquo;s dates, rates and leave —
        only the person on it changes. Rates are in <b>{currency === "USD" ? "US dollars ($)" : "rupees (₹)"}</b>, the project&rsquo;s currency.
      </p>
      {empError && <p className="text-xs font-semibold text-danger">{empError}</p>}
      {loadErr ? <p className="text-sm text-danger">{loadErr}</p> : team === null ? (
        <p className="text-sm text-muted">Loading the team…</p>
      ) : team.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[color:var(--wiz-border)] px-4 py-3 text-sm text-[color:var(--wiz-muted)]">
          Nobody is on this project yet — add the first employee below.
        </p>
      ) : team.map((m) => {
        const name = m.employee_name || `Employee #${m.employee_id}`;
        const open = changing === m.id;
        return (
          <div key={m.id} className="rounded-2xl border border-[color:var(--wiz-border)] bg-[color:var(--wiz-elevated)] p-3 shadow-raised">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-600 text-sm font-bold text-[#fff]">
                {initials(name)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[color:var(--wiz-text)]">{name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${m.is_active
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                    {m.is_active ? "Active" : m.is_exit ? `Exited ${fmtD(m.exit_date)}` : "Inactive"}
                  </span>
                </div>
                <p className="text-xs text-[color:var(--wiz-muted)]">
                  From {fmtD(m.onboarding_date)}
                  {!isSow && m.billing_rate != null ? ` · ${fmtMoney(m.billing_rate, currency)} / ${m.billing_unit || "—"}` : ""}
                  {m.employee_email ? ` · ${m.employee_email}` : ""}
                </p>
              </div>
              {m.change_block ? (
                <p className="max-w-sm text-[11px] text-amber-700 dark:text-amber-300">{m.change_block}.</p>
              ) : (
                <div className="flex gap-2">
                  <button type="button" disabled={busy}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-200"
                    onClick={() => { setChanging(open ? null : m.id); setNewPerson(""); setReason(""); setRowErr(""); }}>
                    <ArrowRightLeft size={13} aria-hidden /> {open ? "Keep" : "Change employee"}
                  </button>
                  <button type="button" disabled={busy} aria-label={`Remove ${name} from the project`}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-200"
                    onClick={() => { setRemoving(m); setRemoveErr(""); }}>
                    <Trash2 size={13} aria-hidden /> Remove
                  </button>
                </div>
              )}
            </div>
            {open && (
              <div className="mt-3 grid gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-3 dark:border-indigo-900 dark:bg-indigo-950/30 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[color:var(--wiz-text)]">
                  Who works on it instead
                  <div className="mt-1">
                    <SearchableSelect value={newPerson} onChange={setNewPerson} options={choices}
                      placeholder={empLoading ? "Loading employees…" : "Search every employee…"} />
                  </div>
                </label>
                <label className="block text-xs font-semibold text-[color:var(--wiz-text)]">
                  Why (kept on the customer&rsquo;s Activity Log)
                  <input className={`${inputCls} mt-1`} value={reason} maxLength={300}
                    onChange={(e) => setReason(e.target.value)} placeholder="e.g. Wrong person mapped" />
                  <span className="mt-1 flex flex-wrap gap-1">
                    {REASON_PICKS.map((p) => (
                      <button key={p} type="button" onClick={() => setReason(p)}
                        className="rounded-full bg-[color:var(--wiz-elevated)] px-2 py-0.5 text-[11px] font-medium text-secondary ring-1 ring-[color:var(--wiz-border)] hover:text-primary">
                        {p}
                      </button>
                    ))}
                  </span>
                </label>
                <p className="text-[11px] text-[color:var(--wiz-muted)] sm:col-span-2">
                  {name}&rsquo;s draft timesheets, leave rows and dates move to the new person. Nothing billed changes.
                </p>
                {rowErr && <p className="text-xs font-semibold text-danger sm:col-span-2">{rowErr}</p>}
                <div className="sm:col-span-2">
                  <button type="button" disabled={busy} onClick={() => void saveChange(m)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 px-4 text-sm font-semibold text-[#fff] disabled:opacity-60">
                    <ArrowRightLeft size={14} aria-hidden /> {busy ? "Saving…" : "Change employee"}
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {adding ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-[color:var(--wiz-text)]">
            <UserPlus size={16} aria-hidden /> Add an employee to the project
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <label className="block text-xs font-semibold sm:col-span-2">
              Employee
              <div className="mt-1">
                <SearchableSelect value={add.employeeId} onChange={(v) => setAdd((a) => ({ ...a, employeeId: v }))}
                  options={choices} placeholder={empLoading ? "Loading employees…" : "Search every employee…"} />
              </div>
            </label>
            <label className="block text-xs font-semibold">
              Onboarding date
              <input type="date" className={`${inputCls} mt-1`} value={add.onboarding}
                onChange={(e) => setAdd((a) => ({ ...a, onboarding: e.target.value }))} />
            </label>
            {!isSow && (<>
              <label className="block text-xs font-semibold">
                Billing rate ({sym})
                <div className="relative mt-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{sym}</span>
                  <input type="number" min={0} step="0.01" className={`${inputCls} !pl-7`} value={add.rate}
                    onChange={(e) => setAdd((a) => ({ ...a, rate: e.target.value }))} />
                </div>
              </label>
              <label className="block text-xs font-semibold">
                Priced per
                <select className={`${inputCls} mt-1`} value={add.unit} onChange={(e) => setAdd((a) => ({ ...a, unit: e.target.value }))}>
                  <option value="">Select…</option>
                  {BILLING_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                </select>
              </label>
            </>)}
            <label className="block text-xs font-semibold">
              Location
              <select className={`${inputCls} mt-1`} value={add.location} onChange={(e) => setAdd((a) => ({ ...a, location: e.target.value }))}>
                {LOCATIONS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
              </select>
            </label>
          </div>
          {addErr && <p className="mt-2 text-xs font-semibold text-danger">{addErr}</p>}
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => { setAdding(false); setAddErr(""); }}
              className="h-9 rounded-xl px-3 text-sm font-semibold text-secondary hover:text-primary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void saveAdd()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 text-sm font-semibold text-[#fff] disabled:opacity-60">
              <Plus size={14} aria-hidden /> {busy ? "Adding…" : "Add to project"}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)}
          className="inline-flex items-center gap-1.5 rounded-control border border-[color:var(--wiz-border)] px-3 py-2 text-sm font-semibold text-secondary hover:border-strong hover:text-primary">
          <Users size={14} aria-hidden /> Add employee
        </button>
      )}

      {removing && (
        <ConfirmModal
          title={`Remove ${removing.employee_name || "this employee"}?`}
          message="They come off this project and their draft timesheets are deleted. Nothing was billed for them, so no invoice changes. To end someone who has worked here, use Exit on the project's Team tab instead."
          confirmLabel="Remove from project"
          danger
          busy={busy}
          error={removeErr}
          onConfirm={() => void remove()}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
}
