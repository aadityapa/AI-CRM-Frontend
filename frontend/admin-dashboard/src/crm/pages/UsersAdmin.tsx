/** Users administration (Admin/CEO): create login accounts (email + password),
 * assign CRM roles, activate/deactivate, and delete access. Users update their
 * own profile details from My Profile after first login. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { HERO_BTN, HERO_BTN_SOLID, PageHeader } from "../components/PageHeader";
import { Lock, MailX, Plus, Send, Shield, ShieldCheck, UserCog, Crown, Briefcase, Users, Wallet } from "lucide-react";
import { crmGet, crmPost, qs } from "../api";
import type { Meta } from "../api";
import { useHasRole, useMe } from "../CrmApp";
import { RolesPanel } from "./RolesAdmin";
import { ResetPasswordModal } from "../components/ResetPasswordModal";
import { AccessAuditLog } from "../components/access/AccessAuditLog";
import { DeactivateUserModal, DeleteUserModal } from "../components/access/UserLifecycle";
import { UserManageModal } from "../components/access/UserManageModal";
import { RolesPickerCell } from "../components/access/RolesPickerCell";
import { ActionPermissionsPanel, EmailFlowsPanel, type ActionPerm, type EmailFlow } from "../components/access/PermissionsPanels";
import { StagePills } from "../components/PageHeader";
import { CONTROL } from "../components/controlTower";
import { initials } from "../components/dialogKit";
import { fmtDateTime12 } from "../../lib/datetime";
import {
  allManageableTabKeys,
  manageableTabsForRoles,
  MANAGEABLE_TABS,
  TAB_FIELDS,
  tabHasFields,
  fieldAllowed,
  type ManageableTab,
  type TabGroup,
} from "../../lib/rbac";
import { DataTable } from "../components/DataTable";
import type { Column } from "../components/DataTable";
import {
  ConfirmModal, ErrorBox, Modal, Spinner, StatusBadge, Tabs,
  btnPrimary, btnSecondary, inputCls, useToast,
} from "../components/ui";
import { SectionHeaderBanner, WizardField, FieldLabel } from "../components/wizard";
import { usePageTab } from "../lib/pageState";
import { crmUrl } from "../router";
import { EmailStopDialog } from "../components/access/EmailStopDialog";
import { replaceAppHistory } from "../../lib/appHistory";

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

const CRM_ROLES = ["CEO", "Admin", "Sales", "Sales_Head", "RMG", "TA", "HR", "Finance"] as const;

type RoleGroup = "Governance" | "Sales" | "Recruitment" | "HR & Finance";

const ROLE_GROUPS: RoleGroup[] = ["Governance", "Sales", "Recruitment", "HR & Finance"];

const ROLE_META: Record<
  (typeof CRM_ROLES)[number],
  { label: string; group: RoleGroup; description: string; accent: "violet" | "sky" | "emerald" | "amber" }
> = {
  CEO: {
    label: "CEO",
    group: "Governance",
    description: "Super-admin — full platform access and per-user tab control",
    accent: "violet",
  },
  Admin: {
    label: "Admin",
    group: "Governance",
    description: "CRM & interview platform administrator",
    accent: "violet",
  },
  Sales: {
    label: "Sales",
    group: "Sales",
    description: "Customers, opportunities, requirements, and profiles",
    accent: "sky",
  },
  Sales_Head: {
    label: "Sales Head",
    group: "Sales",
    description: "Approvals, executive dashboards, and offer workflows",
    accent: "sky",
  },
  RMG: {
    label: "RMG",
    group: "Recruitment",
    description: "Engineering review, sourcing, and candidate profiles",
    accent: "emerald",
  },
  TA: {
    label: "TA",
    group: "Recruitment",
    description: "Resumes, ATS scoring, and AI interview scheduling",
    accent: "emerald",
  },
  HR: {
    label: "HR",
    group: "HR & Finance",
    description: "Employees, timesheets, staffing, and onboarding",
    accent: "amber",
  },
  Finance: {
    label: "Finance",
    group: "HR & Finance",
    description: "Purchase orders, invoices, payments, and TDS",
    accent: "amber",
  },
};

const GROUP_ICON: Record<RoleGroup, React.ComponentType<{ size?: number | string; className?: string }>> = {
  Governance: Crown,
  Sales: Briefcase,
  Recruitment: Users,
  "HR & Finance": Wallet,
};

const ACCENT_SELECTED: Record<(typeof ROLE_META)[keyof typeof ROLE_META]["accent"], string> = {
  violet:
    "border-violet-300 bg-violet-50/70 dark:border-violet-800/60 dark:bg-violet-950/30",
  sky: "border-sky-300 bg-sky-50/60 dark:border-sky-800/60 dark:bg-sky-950/30",
  emerald:
    "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800/60 dark:bg-emerald-950/30",
  amber:
    "border-amber-300 bg-amber-50/60 dark:border-amber-800/60 dark:bg-amber-950/30",
};

const ACCENT_CHIP: Record<(typeof ROLE_META)[keyof typeof ROLE_META]["accent"], string> = {
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300",
  sky: "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300",
  emerald: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300",
  amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
};

type UserRow = {
  id: number;
  full_name: string;
  email: string;
  username: string;
  legacy_role: string;
  is_active: boolean;
  roles: string[];
  /** Admin/CEO-defined roles (Access Control ▸ Roles). */
  custom_roles?: string[];
  tab_access?: string[] | null;
  /** Last successful sign-in (ISO) — 7 Oct 2026. */
  last_login?: string | null;
  /** An Admin reset is waiting for the user's own password. */
  must_change_password?: boolean;
  /** Linked to an employee record (the portal-access switch applies). */
  has_employee?: boolean;
};

type UserCounts = { total: number; active: number; inactive: number; no_role: number; password_pending: number };
type UserStatusFilter = "" | "active" | "inactive" | "no_role" | "password_pending";
/** Access Templates were merged into Roles (27 Oct 2026, B-V2 migration 0149):
 *  every role carries its own permissions, so the hub is Users · Roles &
 *  permissions · Audit log. An old `?tab=templates` link opens Roles. */
type HubTab = "users" | "roles" | "audit";
const HUB_TABS: { key: HubTab; label: string }[] = [
  { key: "users", label: "Users" }, { key: "roles", label: "Roles & permissions" },
  { key: "audit", label: "Audit log" },
];

type Notify = (msg: string, kind?: "ok" | "err") => void;

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

function RoleChips({ roles, custom = [] }: { roles: string[]; custom?: string[] }) {
  if (!roles.length && !custom.length) return <span className="text-xs text-muted">No CRM roles</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {custom.map((r) => (
        <span key={`c-${r}`} title="Custom role (Access Control ▸ Roles)"
          className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
          {r}
        </span>
      ))}
      {roles.map((r) => (
        <span
          key={r}
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
            r === "Admin"
              ? "bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300"
              : "bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300"
          }`}
        >
          {r.replace(/_/g, " ")}
        </span>
      ))}
    </span>
  );
}

/** A custom role as `GET /api/roles` lists it (Access Control ▸ Roles). */
type CustomRoleOpt = { id: number; name: string; description: string; is_active: boolean; tab_access: Record<string, string> };

const CUSTOM_SELECTED = "border-emerald-300 bg-emerald-50/60 dark:border-emerald-700 dark:bg-emerald-950/30";
const CUSTOM_CHIP = "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";

function customRoleSummary(r: CustomRoleOpt): string {
  const keys = Object.keys(r.tab_access || {}).filter((k) => r.tab_access[k]);
  if (!keys.length) return r.description || "Custom role";
  const tabs = keys.slice(0, 4).map((k) => k.replace(/-/g, " ")).join(", ") + (keys.length > 4 ? ` +${keys.length - 4}` : "");
  return r.description ? `${r.description} · ${tabs}` : tabs;
}

function RoleSelector({
  selected,
  onChange,
  userName,
  customRoles,
  selectedCustom = [],
  onCustomChange,
}: {
  selected: string[];
  onChange: (roles: string[]) => void;
  userName?: string;
  /** Custom roles to offer as their own group (23 Sep 2026). Omit to show built-in only. */
  customRoles?: CustomRoleOpt[];
  selectedCustom?: number[];
  onCustomChange?: (ids: number[]) => void;
}) {
  const toggle = (role: string, checked: boolean) =>
    onChange(checked ? [...selected, role] : selected.filter((r) => r !== role));
  const toggleCustom = (id: number, checked: boolean) =>
    onCustomChange?.(checked ? [...selectedCustom, id] : selectedCustom.filter((r) => r !== id));

  const byGroup = (g: RoleGroup) =>
    CRM_ROLES.filter((r) => ROLE_META[r].group === g);
  const customs = (customRoles || []).filter((r) => r.is_active || selectedCustom.includes(r.id));
  const totalOffered = CRM_ROLES.length + customs.length;
  const totalSelected = selected.length + selectedCustom.length;

  return (
    <div className="space-y-4">
      {userName && (
        <div className="rounded-card border border-subtle bg-surface-2 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-muted">Assigning roles for</div>
              <div className="text-sm font-bold text-primary">{userName}</div>
            </div>
            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
              {totalSelected} of {totalOffered} selected
            </span>
          </div>
        </div>
      )}

      <div className="max-h-[56vh] space-y-4 overflow-y-auto pr-1">
        {ROLE_GROUPS.map((g) => {
          const items = byGroup(g);
          const Icon = GROUP_ICON[g];
          return (
            <div key={g}>
              <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
                <Icon size={13} className="opacity-70" />
                {g}
              </div>
              <div className="space-y-1.5">
                {items.map((r) => {
                  const meta = ROLE_META[r];
                  const checked = selected.includes(r);
                  return (
                    <label
                      key={r}
                      className={`flex cursor-pointer items-start gap-3 rounded-card border px-3 py-2.5 transition-colors duration-micro ${
                        checked
                          ? ACCENT_SELECTED[meta.accent]
                          : "border-subtle hover:border-strong hover:bg-surface-2"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-sky-600"
                        checked={checked}
                        onChange={(e) => toggle(r, e.target.checked)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-primary">{meta.label}</span>
                          {checked && (
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${ACCENT_CHIP[meta.accent]}`}
                            >
                              Active
                            </span>
                          )}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                          {meta.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}

        {customRoles && (
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted">
              <ShieldCheck size={13} className="opacity-70" />
              Custom roles
              <span className="font-semibold normal-case tracking-normal text-muted">— created in Access Control ▸ Roles</span>
            </div>
            {customs.length === 0 ? (
              <p className="rounded-card border border-dashed border-subtle px-3 py-2.5 text-xs text-muted">
                No custom roles yet. Create one (e.g. <b>GM</b>) on the Roles tab and it will appear here.
              </p>
            ) : (
              <div className="space-y-1.5">
                {customs.map((r) => {
                  const checked = selectedCustom.includes(r.id);
                  return (
                    <label
                      key={`custom-${r.id}`}
                      className={`flex cursor-pointer items-start gap-3 rounded-card border px-3 py-2.5 transition-colors duration-micro ${
                        checked ? CUSTOM_SELECTED : "border-subtle hover:border-strong hover:bg-surface-2"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 accent-emerald-600"
                        checked={checked}
                        onChange={(e) => toggleCustom(r.id, e.target.checked)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-primary">{r.name}</span>
                          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${CUSTOM_CHIP}`}>Custom</span>
                          {!r.is_active && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-xs font-semibold text-muted">Inactive</span>}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{customRoleSummary(r)}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {totalSelected > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-subtle pt-3">
          {selectedCustom.map((id) => {
            const r = (customRoles || []).find((c) => c.id === id);
            return (
              <span key={`cc-${id}`} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${CUSTOM_CHIP}`}>
                {r?.name || `Role #${id}`}
                <button type="button" className="rounded-full px-0.5 opacity-70 hover:opacity-100"
                  aria-label={`Remove ${r?.name || id}`} onClick={() => toggleCustom(id, false)}>
                  ×
                </button>
              </span>
            );
          })}
          {selected.map((r) => (
            <span
              key={r}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${ACCENT_CHIP[ROLE_META[r as (typeof CRM_ROLES)[number]].accent]}`}
            >
              {ROLE_META[r as (typeof CRM_ROLES)[number]].label}
              <button
                type="button"
                className="rounded-full px-0.5 opacity-70 hover:opacity-100"
                aria-label={`Remove ${r}`}
                onClick={() => toggle(r, false)}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Role picker for Create User / Invite (same visual language, less chrome).
 * 25 Sep 2026: offers the custom roles too, so a GM or Sales Manager is
 * created in one step — a custom role alone is enough to reach the CRM. A
 * failed /api/roles fetch just hides the custom group. */
function RoleCheckboxes({
  selected,
  onChange,
  selectedCustom,
  onCustomChange,
}: {
  selected: string[];
  onChange: (roles: string[]) => void;
  selectedCustom: number[];
  onCustomChange: (ids: number[]) => void;
}) {
  const [customRoles, setCustomRoles] = useState<CustomRoleOpt[] | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    crmGet<{ custom: CustomRoleOpt[] }>("/api/roles")
      .then((res) => { if (alive) setCustomRoles((res.data?.custom || []).filter((r) => r.is_active)); })
      .catch(() => { if (alive) setCustomRoles(undefined); });
    return () => { alive = false; };
  }, []);
  return (
    <RoleSelector
      selected={selected}
      onChange={onChange}
      customRoles={customRoles}
      selectedCustom={selectedCustom}
      onCustomChange={onCustomChange}
    />
  );
}

/* -------------------------------------------------------- invite user */

/** Add someone by EMAIL alone. The account is created with roles and an
 * unusable password; they receive an invitation mail with a set-password link
 * and complete their own details after first login. This is the "new RMG
 * joins" path: no password exchange, no profile typing by the admin. */
function InviteUserModal({ onClose, onSaved, notify }: {
  onClose: () => void; onSaved: () => void; notify: (m: string, k?: "ok" | "err") => void;
}) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [roles, setRoles] = useState<string[]>([]);
  const [customIds, setCustomIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError("Enter a valid email address");
      return;
    }
    if (!roles.length && !customIds.length) {
      setError("Pick at least one role");
      return;
    }
    setError("");
    setSaving(true);
    try {
      const res = await crmPost("/api/users/invite", {
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        roles,
        custom_roles: customIds,
      });
      notify(res.message || "Invitation sent");
      onSaved();
      onClose();
    } catch (err: any) {
      notify(err?.message || "Failed to send invitation", "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Invite user" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-xs text-muted">
          They receive an email with a set-password link (valid 7 days), sign in, and fill
          their own profile. You only choose the address and the roles.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-secondary">Email <span className="text-danger">*</span></span>
          <input className={inputCls} type="email" value={email} placeholder="new.person@karnex.in"
            onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-secondary">Full name (optional)</span>
          <input className={inputCls} value={fullName} placeholder="Derived from the email if left blank"
            onChange={(e) => setFullName(e.target.value)} />
        </label>
        <div>
          <span className="mb-1 block text-xs font-semibold text-secondary">CRM roles <span className="text-danger">*</span></span>
          <RoleCheckboxes selected={roles} onChange={(r) => { setRoles(r); setError(""); }}
            selectedCustom={customIds} onCustomChange={(ids) => { setCustomIds(ids); setError(""); }} />
        </div>
        {error && <div className="text-xs font-semibold text-danger" role="alert">{error}</div>}
        <div className="flex justify-end gap-2 border-t border-subtle pt-4">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className={btnPrimary} disabled={saving}>
            {saving ? "Sending…" : "Send invitation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* The Action permissions + Email flows panels live in
   components/access/PermissionsPanels.tsx (redesigned 7 Oct 2026). */

/* -------------------------------------------------------- create user */

function CreateUserModal({
  onClose,
  onSaved,
  notify,
}: {
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
}) {
  const [form, setForm] = useState({ full_name: "", email: "", username: "", password: "" });
  const [roles, setRoles] = useState<string[]>([]);
  const [customIds, setCustomIds] = useState<number[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const onEmailChange = (email: string) => {
    set("email", email);
    if (!usernameTouched) {
      const local = email.trim().split("@")[0] || "";
      set("username", local.toLowerCase().replace(/[^a-z0-9._-]/g, ""));
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.full_name.trim()) errs.full_name = "Full name is required";
    if (!form.email.trim()) errs.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = "Enter a valid email address";
    if (!form.username.trim()) errs.username = "Username is required";
    if (!form.password) errs.password = "Password is required";
    else if (form.password.length < 8) errs.password = "Password must be at least 8 characters";
    if (roles.length === 0 && customIds.length === 0) errs.roles = "Assign at least one CRM role so they can access the app";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const res = await crmPost("/api/users", {
        full_name: form.full_name.trim(),
        email: form.email.trim().toLowerCase(),
        username: form.username.trim().toLowerCase(),
        password: form.password,
        roles,
        custom_roles: customIds,
      });
      notify(res.message || "User created — they can log in with this email or username");
      onSaved();
      onClose();
    } catch (err: any) {
      notify(err?.message || "Failed to create user", "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={<span className="sr-only">Create User</span>}
      onClose={onClose}
      fullScreen
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0 sm:!px-0 sm:!py-0"
    >
      <WizFormShell
        title="Create User"
        subtitle="Admin/CEO grants app access here — email + password for login. The user updates their own profile details after signing in."
        icon={<UserCog size={20} aria-hidden />}
      >
        <form onSubmit={submit} className="space-y-5">
          <WizardField label="Full name" required error={errors.full_name} icon="user" filled={!!form.full_name.trim() && !errors.full_name}>
            <input className={inputCls} value={form.full_name} onChange={(e) => set("full_name", e.target.value)} />
          </WizardField>
          <WizardField label="Email" required error={errors.email} icon="mail" filled={!!form.email.trim() && !errors.email}>
            <input
              className={inputCls}
              type="email"
              value={form.email}
              onChange={(e) => onEmailChange(e.target.value)}
              placeholder="name@karnex.in"
              autoComplete="off"
            />
          </WizardField>
          <div className="grid grid-cols-1 gap-x-6 gap-y-5 sm:grid-cols-2">
            <WizardField label="Username" required error={errors.username} icon="user" filled={!!form.username.trim() && !errors.username}>
              <input
                className={inputCls}
                value={form.username}
                onChange={(e) => {
                  setUsernameTouched(true);
                  set("username", e.target.value);
                }}
                autoComplete="off"
              />
            </WizardField>
            <WizardField label="Password" required error={errors.password} icon="lock">
              <input
                type="password"
                className={inputCls}
                value={form.password}
                onChange={(e) => set("password", e.target.value)}
                placeholder="Min 8 characters"
                autoComplete="new-password"
              />
            </WizardField>
          </div>
          <div>
            <FieldLabel label="CRM roles" required />
            {errors.roles && <p className="mb-2 text-xs text-red-600 dark:text-red-400">{errors.roles}</p>}
            <RoleCheckboxes selected={roles} onChange={setRoles}
              selectedCustom={customIds} onCustomChange={setCustomIds} />
          </div>
          <div className={wizFooterRow}>
            <button type="button" className={`${btnSecondary} h-10 rounded-xl`} onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className={`${btnPrimary} ml-auto h-10 rounded-xl px-4`} disabled={saving}>{saving ? "Creating…" : "Create user"}</button>
          </div>
        </form>
      </WizFormShell>
    </Modal>
  );
}

/* --------------------------------------------------------- edit roles */

function EditRolesModal({
  user,
  onClose,
  onSaved,
  notify,
}: {
  user: UserRow;
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
}) {
  const [roles, setRoles] = useState<string[]>(user.roles);
  const [customRoles, setCustomRoles] = useState<CustomRoleOpt[] | null>(null);
  const [customIds, setCustomIds] = useState<number[]>([]);
  const [customLoadError, setCustomLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const displayName = user.full_name || user.username;
  const currentCustomNames = user.custom_roles || [];

  // The user row carries custom-role NAMES; the dialog needs ids. One fetch,
  // and the initial selection is derived from it so "Reset to current" works.
  useEffect(() => {
    let alive = true;
    crmGet<{ custom: CustomRoleOpt[] }>("/api/roles")
      .then((res) => {
        if (!alive) return;
        const list = res.data?.custom || [];
        setCustomRoles(list);
        setCustomIds(list.filter((r) => currentCustomNames.includes(r.name)).map((r) => r.id));
      })
      .catch((err: any) => {
        if (!alive) return;
        setCustomRoles([]);
        setCustomLoadError(err?.message || "Could not load custom roles");
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  const currentCustomIds = (customRoles || []).filter((r) => currentCustomNames.includes(r.name)).map((r) => r.id);
  const sameSet = (a: (string | number)[], b: (string | number)[]) =>
    a.length === b.length && a.every((x) => b.includes(x));
  const unchanged = sameSet(roles, user.roles) && sameSet(customIds, currentCustomIds);
  const nothingSelected = roles.length === 0 && customIds.length === 0;

  const submit = async () => {
    setSaving(true);
    try {
      // Only send the custom set once the list resolved — a failed fetch must
      // not silently strip the roles the user already holds.
      const res = await crmPost(`/api/users/${user.id}/roles`, {
        roles,
        ...(customRoles && !customLoadError ? { custom_roles: customIds } : {}),
      });
      notify(res.message || "Roles updated");
      onSaved();
      onClose();
    } catch (err: any) {
      notify(err?.message || "Failed to update roles", "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={<span className="sr-only">{`Edit Roles — ${user.username}`}</span>}
      onClose={onClose}
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0"
    >
      <WizFormShell
        title={`Edit Roles — ${user.username}`}
        subtitle="Select the CRM roles for this user — the selection replaces all existing roles."
        icon={<Shield size={20} aria-hidden />}
      >
      <p className="mb-3 text-sm text-muted">
        Choose which CRM roles <b>{displayName}</b> should have — built-in roles and any custom roles
        (e.g. <b>GM</b>, <b>Sales Manager</b>). The selection below <b>replaces all existing roles</b>.
        Their permissions are those of every role ticked here, added up.
      </p>
      {nothingSelected && (
        <p className="mb-3 rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          No roles selected — this user will lose access to the CRM until roles are assigned.
        </p>
      )}
      {customLoadError && (
        <p className="mb-3 rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          Custom roles could not be loaded ({customLoadError}) — saving will change built-in roles only.
        </p>
      )}
      <RoleSelector
        selected={roles}
        onChange={setRoles}
        userName={displayName}
        customRoles={customRoles || []}
        selectedCustom={customIds}
        onCustomChange={setCustomIds}
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--wiz-border)] pt-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => setRoles([...CRM_ROLES])}
            disabled={saving}
          >
            Select all built-in
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => { setRoles(user.roles); setCustomIds(currentCustomIds); }}
            disabled={saving || unchanged}
          >
            Reset to current
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => { setRoles([]); setCustomIds([]); }}
            disabled={saving || nothingSelected}
          >
            Clear all
          </button>
        </div>
        <div className="flex gap-2">
          <button className={btnSecondary} onClick={onClose} disabled={saving}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={saving || unchanged}>
            {saving ? "Saving…" : "Save roles"}
          </button>
        </div>
      </div>
      </WizFormShell>
    </Modal>
  );
}

/* ----------------------------------------------------- edit tab access */

function TabAccessModal({
  user,
  onClose,
  onSaved,
  notify,
}: {
  user: UserRow;
  onClose: () => void;
  onSaved: () => void;
  notify: Notify;
}) {
  // Admin sees every tab; role defaults only pre-check the boxes.
  const allTabs = MANAGEABLE_TABS;
  const allTabKeys = useMemo(() => allManageableTabKeys(), []);
  const rolePermittedKeys = useMemo(
    () => manageableTabsForRoles(user.roles).map((t) => t.key),
    [user.roles],
  );
  const mandatoryKeys = useMemo(
    () => allTabs.filter((t) => t.mandatory).map((t) => t.key),
    [allTabs],
  );

  const initial = useMemo(() => {
    const base =
      user.tab_access == null
        ? rolePermittedKeys
        : user.tab_access.filter((k) => allTabKeys.includes(k));
    return Array.from(new Set([...base, ...mandatoryKeys]));
  }, [user.tab_access, rolePermittedKeys, mandatoryKeys, allTabKeys]);

  const [selected, setSelected] = useState<string[]>(initial);
  const [saving, setSaving] = useState(false);
  // Per-tab field access. A tab absent = all its fields allowed.
  const [fieldAccess, setFieldAccess] = useState<Record<string, string[]>>({});
  const [expanded, setExpanded] = useState<string | null>(null);

  // Load the saved field_access for this user (GET returns tab_access + field_access).
  useEffect(() => {
    crmGet<{ field_access?: Record<string, string[]> | null }>(`/api/users/${user.id}/tab-access`)
      .then((r) => { if (r.data?.field_access) setFieldAccess(r.data.field_access); })
      .catch(() => {});
  }, [user.id]);

  const toggle = (key: string, on: boolean) => {
    if (mandatoryKeys.includes(key)) return; // can't hide mandatory tabs
    setSelected((cur) => (on ? Array.from(new Set([...cur, key])) : cur.filter((k) => k !== key)));
  };

  const toggleField = (tabKey: string, fieldKey: string, on: boolean) => {
    setFieldAccess((prev) => {
      const all = (TAB_FIELDS[tabKey] || []).map((f) => f.key);
      const cur = prev[tabKey] ?? all; // absent = all allowed
      const nextList = on ? Array.from(new Set([...cur, fieldKey])) : cur.filter((k) => k !== fieldKey);
      const next = { ...prev };
      if (nextList.length >= all.length) delete next[tabKey]; // full = no restriction
      else next[tabKey] = nextList;
      return next;
    });
  };

  const groups: TabGroup[] = ["Interview Platform", "CRM"];
  const byGroup = (g: TabGroup): ManageableTab[] => allTabs.filter((t) => t.group === g);

  const sameAsRoleDefaults = (keys: string[]) => {
    const withMandatory = Array.from(new Set([...keys, ...mandatoryKeys]));
    if (withMandatory.length !== rolePermittedKeys.length) return false;
    return rolePermittedKeys.every((k) => withMandatory.includes(k));
  };

  const submit = async () => {
    setSaving(true);
    try {
      const withMandatory = Array.from(new Set([...selected, ...mandatoryKeys]));
      const tabs = sameAsRoleDefaults(withMandatory) ? null : withMandatory;
      // Only keep field restrictions for tabs the user can actually see.
      const field_access: Record<string, string[]> = {};
      Object.entries(fieldAccess).forEach(([k, v]) => {
        if (withMandatory.includes(k) && v.length) field_access[k] = v;
      });
      const res = await crmPost(`/api/users/${user.id}/tab-access`, { tabs, field_access });
      notify(res.message || "Tab access updated");
      onSaved();
      onClose();
    } catch (err: any) {
      notify(err?.message || "Failed to update tab access", "err");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={<span className="sr-only">{`Edit Tab Access — ${user.username}`}</span>}
      onClose={onClose}
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0"
    >
      <WizFormShell
        title={`Edit Tab Access — ${user.username}`}
        subtitle="Choose which tabs and fields this user can see — a per-user override on top of their roles' permissions."
        icon={<Lock size={20} aria-hidden />}
      >
      <p className="mb-3 text-sm text-muted">
        Per-user override on top of their <b>roles' permissions</b> (override wins per tab/field).
        Choose which tabs <b>{user.full_name || user.username}</b> can see. Unchecked tabs are hidden.
      </p>
      {user.roles.length === 0 && (
        <p className="mb-3 text-xs text-amber-600 dark:text-amber-400">
          This user has no CRM roles yet. You can still set tab access; assign roles so they can sign in.
        </p>
      )}
      <div className="space-y-4 max-h-[56vh] overflow-y-auto pr-1">
        {groups.map((g) => {
          const items = byGroup(g);
          if (!items.length) return null;
          return (
            <div key={g}>
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">{g}</div>
              <div className="space-y-1.5">
                {items.map((t) => {
                  const isMandatory = t.mandatory;
                  const checked = selected.includes(t.key) || isMandatory;
                  const hasFields = tabHasFields(t.key);
                  const isOpen = expanded === t.key;
                  const restricted = !!fieldAccess[t.key]?.length;
                  return (
                    <div
                      key={t.key}
                      className={`rounded-card border transition-colors ${
                        checked
                          ? "border-sky-300 bg-sky-50/60 dark:border-sky-800/60 dark:bg-sky-950/30"
                          : "border-subtle"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <label
                          className={`flex flex-1 items-center gap-2.5 text-sm font-semibold ${
                            isMandatory ? "text-muted" : "text-primary"
                          }`}
                          title={isMandatory ? "Always available — cannot be hidden" : undefined}
                        >
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-sky-600"
                            checked={checked}
                            disabled={isMandatory}
                            onChange={(e) => toggle(t.key, e.target.checked)}
                          />
                          {t.label}
                          {restricted && checked && (
                            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                              some fields
                            </span>
                          )}
                        </label>
                        {checked && hasFields && (
                          <button
                            type="button"
                            className="rounded-control px-2 py-0.5 text-xs font-semibold text-sky-600 hover:bg-sky-100/70 dark:text-sky-300 dark:hover:bg-sky-900/40"
                            onClick={() => setExpanded(isOpen ? null : t.key)}
                          >
                            {isOpen ? "Hide fields" : "Fields"}
                          </button>
                        )}
                      </div>
                      {checked && hasFields && isOpen && (
                        <div className="border-t border-subtle px-3 py-2">
                          <p className="mb-1.5 text-xs text-muted">
                            Uncheck a field to hide it from this user on this page.
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {(TAB_FIELDS[t.key] || []).map((f) => {
                              const on = fieldAllowed(fieldAccess, t.key, f.key);
                              return (
                                <button
                                  key={f.key}
                                  type="button"
                                  onClick={() => toggleField(t.key, f.key, !on)}
                                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                                    on
                                      ? "border-sky-300 bg-sky-100 text-sky-700 dark:border-sky-700 dark:bg-sky-900/50 dark:text-sky-200"
                                      : "border-subtle bg-transparent text-muted line-through"
                                  }`}
                                >
                                  {f.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[color:var(--wiz-border)] pt-5">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => setSelected(allTabKeys)}
            disabled={saving}
          >
            Select all tabs
          </button>
          <button
            type="button"
            className={btnSecondary}
            onClick={() => setSelected(rolePermittedKeys)}
            disabled={saving}
          >
            Reset to role defaults
          </button>
        </div>
        <div className="flex gap-2">
          <button className={btnSecondary} onClick={onClose} disabled={saving}>Cancel</button>
          <button className={btnPrimary} onClick={submit} disabled={saving}>
            {saving ? "Saving…" : "Save tab access"}
          </button>
        </div>
      </div>
      </WizFormShell>
    </Modal>
  );
}

/* --------------------------------------------------------------- page */

/** The old Access Templates page (merged into Roles, 27 Oct 2026): a saved
 *  link or bookmark lands on Access Control ▸ Roles & permissions. */
export function AccessTemplatesRedirect() {
  useEffect(() => {
    replaceAppHistory(crmUrl("users?tab=roles"));
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, []);
  return <Spinner label="Opening Roles & permissions…" />;
}

export function UsersAdminPage() {
  const isAdmin = useHasRole();
  const me = useMe();
  // Access Control hub (target IA): ONE sidebar entry with Users, Roles &
  // permissions and (7 Oct 2026) the Audit log as tabs inside it.
  // Read BEFORE usePageTab normalises an unknown tab away.
  const [cameForTemplates] = useState(() => new URLSearchParams(window.location.search).get("tab") === "templates");
  const [hubTab, setHubTab] = usePageTab<HubTab>("tab", "users", HUB_TABS.map((t) => t.key));
  useEffect(() => {
    // A bookmark / link to the old Access Templates tab lands on Roles.
    if (cameForTemplates) setHubTab("roles", { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [resetFor, setResetFor] = useState<UserRow | null>(null);
  const [toast, notify] = useToast();
  const [rows, setRows] = useState<UserRow[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [rolesFor, setRolesFor] = useState<UserRow | null>(null);
  const [tabAccessFor, setTabAccessFor] = useState<UserRow | null>(null);
  const [activateFor, setActivateFor] = useState<UserRow | null>(null);
  const [deactivateFor, setDeactivateFor] = useState<UserRow | null>(null);
  const [deleteFor, setDeleteFor] = useState<UserRow | null>(null);
  const [manageId, setManageId] = useState<number | null>(null);
  const [auditKey, setAuditKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [customRoles, setCustomRoles] = useState<{ id: number; name: string; is_active: boolean }[]>([]);
  const [sourceBusyId, setSourceBusyId] = useState<number | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [flows, setFlows] = useState<EmailFlow[]>([]);
  const [perms, setPerms] = useState<ActionPerm[]>([]);
  const [allRoles, setAllRoles] = useState<string[]>([]);
  const [pausedIds, setPausedIds] = useState<Set<number>>(new Set());
  const [pauseBusyId, setPauseBusyId] = useState<number | null>(null);
  const [showStops, setShowStops] = useState(false);
  const dSearch = useDebounced(search);
  const counts = (meta as (Meta & { counts?: UserCounts }) | undefined)?.counts;

  const loadFlows = useCallback(async () => {
    try {
      const res = await crmGet<{ flows: EmailFlow[]; all_roles: string[]; paused_user_ids: number[] }>(
        "/api/email-flows",
      );
      setFlows(res.data?.flows || []);
      setAllRoles(res.data?.all_roles || []);
      setPausedIds(new Set(res.data?.paused_user_ids || []));
    } catch { /* flows panel simply stays empty pre-migration */ }
    try {
      const res = await crmGet<{ actions: ActionPerm[] }>("/api/action-permissions");
      setPerms(res.data?.actions || []);
    } catch { /* permissions panel stays empty pre-migration */ }
  }, []);
  useEffect(() => { if (isAdmin) loadFlows(); }, [isAdmin, loadFlows]);

  const toggleEmailPause = async (u: UserRow) => {
    const paused = pausedIds.has(u.id);
    setPauseBusyId(u.id);
    try {
      const res = await crmPost(`/api/users/${u.id}/email-pause`, { paused: !paused });
      notify(res.message || "Email preference updated");
      setPausedIds((prev) => {
        const next = new Set(prev);
        if (paused) next.delete(u.id); else next.add(u.id);
        return next;
      });
    } catch (e: any) {
      notify(e?.message || "Failed to update email preference", "err");
    } finally {
      setPauseBusyId(null);
    }
  };

  useEffect(() => {
    crmGet<{ custom: { id: number; name: string; is_active: boolean }[] }>("/api/roles")
      // Every custom role — the picker offers active ones and keeps a held
      // inactive one ticked, so saving never drops it by accident.
      .then((r) => setCustomRoles(r.data?.custom || []))
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await crmGet<UserRow[]>(`/api/users${qs({
        page, limit: 20, search: dSearch, status: statusFilter || undefined, role: roleFilter || undefined,
      })}`);
      setRows(res.data || []);
      setMeta(res.meta);
    } catch (e: any) {
      setError(e?.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [page, dSearch, statusFilter, roleFilter]);
  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);
  useEffect(() => { setPage(1); }, [dSearch, statusFilter, roleFilter]);

  /** Something changed — reload the list and the audit log. */
  const changed = useCallback((message?: string) => {
    if (message) notify(message);
    void load();
    setAuditKey((k) => k + 1);
  }, [load, notify]);

  if (!isAdmin) {
    return <ErrorBox error="Access denied: the Users page is available to Admin and CEO only." />;
  }

  const activate = async () => {
    if (!activateFor) return;
    setBusy(true);
    try {
      const res = await crmPost(`/api/users/${activateFor.id}/activate`);
      setActivateFor(null);
      changed(res.message || "User activated");
    } catch (e: any) {
      notify(e?.message || "Failed to activate user", "err");
    } finally {
      setBusy(false);
    }
  };

  /** Where a user's permissions come from: ANY number of custom roles plus
   *  their built-in roles — every role's permissions, added up (25 Nov 2026:
   *  the old single select replaced every custom role with the one picked).
   *  Same endpoint as Edit Roles; built-in roles are sent unchanged. Throws so
   *  the picker can show the refusal in place. */
  const saveCustomRoles = async (user: UserRow, ids: number[]) => {
    setSourceBusyId(user.id);
    try {
      const res = await crmPost<{ custom_roles: string[]; roles?: string[] }>(
        `/api/users/${user.id}/roles`,
        { roles: user.roles, custom_roles: ids },
      );
      const names = res.data?.custom_roles ?? [];
      notify(res.message || (names.length
        ? `${user.full_name || user.username} now has ${names.join(" + ")}`
        : "Custom roles removed — their built-in roles decide"));
      setRows((prev) =>
        prev.map((r) => (r.id === user.id
          ? { ...r, custom_roles: names, roles: res.data?.roles ?? r.roles }
          : r)),
      );
      setAuditKey((k) => k + 1);
    } finally {
      setSourceBusyId(null);
    }
  };

  const togglePortal = async (user: UserRow) => {
    try {
      const res = await crmPost(`/api/users/${user.id}/portal-access`);
      changed(res.message || "Portal access updated");
    } catch (e: any) {
      // e.g. 404 "No employee is linked to this user"
      notify(e?.message || "Failed to toggle portal access", "err");
    }
  };

  /** Where this user's tabs come from — the Manage dialog's one-liner. */
  const accessLabelFor = (r: UserRow): string => {
    const held = [...r.roles.map((x) => x.replace(/_/g, " ")), ...(r.custom_roles || [])];
    if (!held.length) return "no role yet";
    return `the permissions of ${held.join(" + ")}`;
  };
  const managed = manageId != null ? rows.find((r) => r.id === manageId) || null : null;

  const columns: Column<UserRow>[] = [
    {
      key: "username", label: "User",
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold text-[#fff] ${
            r.is_active ? "bg-gradient-to-br from-indigo-500 to-blue-600" : "bg-slate-400 dark:bg-slate-600"}`} aria-hidden>
            {initials(r.full_name || r.username)}
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="truncate font-semibold text-primary">{r.full_name || r.username}</span>
              {r.id === me.id && <span className="rounded-full bg-surface-2 px-1.5 py-px text-[10px] font-bold text-muted">You</span>}
            </span>
            <span className="block truncate text-xs text-muted">{r.email || r.username}</span>
          </span>
        </span>
      ),
    },
    {
      key: "roles", label: "Roles",
      // No role at all = the CRM refuses them ("No CRM role is assigned").
      // Say so on the row, where it can be fixed.
      render: (r) => (r.roles.length || (r.custom_roles || []).length)
        ? <RoleChips roles={r.roles} custom={r.custom_roles} />
        : (
          <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[11px] font-semibold text-danger"
            title="A role is what lets someone into the CRM and decides what they see. Use Edit Roles.">
            No role — cannot open the CRM
          </span>
        ),
    },
    {
      key: "permissions_from",
      label: "Permissions from",
      render: (r) => {
        // Any number of custom roles + the built-in ones (Edit Roles); the
        // person's permissions are every role's, added up (25 Nov 2026).
        const held = r.custom_roles || [];
        const isAdminRow = r.roles.includes("Admin") || r.roles.includes("CEO");
        if (isAdminRow && !held.length) {
          return <span className="text-xs font-semibold text-muted" title="Admin and CEO open every tab">Full access</span>;
        }
        return (
          <RolesPickerCell
            userName={r.full_name || r.username}
            builtin={r.roles}
            customNames={held}
            roles={customRoles}
            disabled={sourceBusyId === r.id}
            onSave={(ids) => saveCustomRoles(r, ids)}
            onEditBuiltin={() => setRolesFor(r)}
          />
        );
      },
    },
    {
      key: "is_active", label: "Status",
      render: (r) => (
        <span className="flex flex-col items-start gap-1">
          <StatusBadge status={r.is_active ? "Active" : "Inactive"} label={r.is_active ? "Active" : "Deactivated"} />
          {r.must_change_password && (
            <span className="rounded-full bg-amber-100 px-2 py-px text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300"
              title="An Admin reset the password — they must set their own at next sign-in">
              Password reset pending
            </span>
          )}
        </span>
      ),
    },
    {
      key: "last_login", label: "Last sign-in",
      render: (r) => r.last_login
        ? <span className="whitespace-nowrap text-xs text-secondary">{fmtDateTime12(r.last_login)}</span>
        : <span className="text-xs text-muted">Never</span>,
    },
    {
      key: "_email",
      label: "Emails",
      render: (r) => {
        const paused = pausedIds.has(r.id);
        return (
          <button
            type="button"
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
              paused
                ? "bg-warning-soft text-warning"
                : "bg-success-soft text-success"
            } disabled:opacity-50`}
            title={paused ? "No email goes to this login — click to turn emails back on"
              : "Emails are on — click to stop every email to this login (test accounts, leavers)"}
            disabled={pauseBusyId === r.id}
            onClick={(e) => { e.stopPropagation(); toggleEmailPause(r); }}
          >
            {pauseBusyId === r.id ? "…" : paused ? "Stopped" : "On"}
          </button>
        );
      },
    },
  ];

  const statusTabs: { key: string; label: string }[] = [
    { key: "", label: `All${counts ? ` · ${counts.total}` : ""}` },
    { key: "active", label: `Active${counts ? ` · ${counts.active}` : ""}` },
    { key: "inactive", label: `Deactivated${counts ? ` · ${counts.inactive}` : ""}` },
    ...(counts?.no_role ? [{ key: "no_role", label: `No role · ${counts.no_role}` }] : []),
    ...(counts?.password_pending ? [{ key: "password_pending", label: `Password pending · ${counts.password_pending}` }] : []),
  ];
  const roleOptions = [
    ...CRM_ROLES.map((r) => ({ value: r, label: r.replace(/_/g, " ") })),
    ...customRoles.filter((c) => c.is_active).map((c) => ({ value: c.name, label: `${c.name} (custom)` })),
  ];

  const header = (
    <div className="mb-4">
      <PageHeader
        icon={ShieldCheck}
        accent="slate"
        eyebrow="Admin · CEO"
        title="Access Control"
        subtitle={hubTab === "roles"
          ? "Roles are the job titles people sign in as — and each one carries its own tabs, fields and buttons. Set a built-in role's permissions or create a custom role, then add its members."
          : hubTab === "audit"
              ? "Every change to who may do what — roles, access, passwords, deactivations — with who made it and why."
              : "Who can sign in and what they can open. Manage a person to change roles, reset a password or end access — every change is recorded."}
        stats={counts ? [
          { label: "users", value: counts.total },
          { label: "active", value: counts.active },
          ...(counts.inactive ? [{ label: "deactivated", value: counts.inactive }] : []),
          ...(counts.password_pending ? [{ label: "password pending", value: counts.password_pending }] : []),
        ] : undefined}
        actions={hubTab === "users" ? (
          <>
            <button className={HERO_BTN} onClick={() => setShowStops(true)}
              title="Choose which logins get no email at all (test accounts, leavers)">
              <MailX size={15} /> Stop emails{pausedIds.size ? ` · ${pausedIds.size}` : ""}
            </button>
            <button className={HERO_BTN} onClick={() => setShowInvite(true)}>
              <Send size={15} /> Invite User
            </button>
            <button className={HERO_BTN_SOLID} onClick={() => setShowCreate(true)}>
              <Plus size={15} /> Create User
            </button>
          </>
        ) : undefined}
      >
        <Tabs tabs={HUB_TABS} active={hubTab} onChange={(k) => setHubTab(k as HubTab)} />
      </PageHeader>
    </div>
  );

  if (hubTab !== "users") {
    return (
      <div>
        {toast}
        {header}
        {hubTab === "roles" ? <RolesPanel notify={notify} /> : <AccessAuditLog refreshKey={auditKey} />}
      </div>
    );
  }
  return (
    <div>
      {toast}
      {header}
      {showStops && <EmailStopDialog notify={notify} onClose={() => setShowStops(false)} onChanged={setPausedIds} />}
      {error && <div className="mb-3"><ErrorBox error={error} onRetry={load} /></div>}
      <DataTable
        columns={columns}
        rows={rows}
        meta={meta}
        headerRight={meta ? <span className="whitespace-nowrap text-xs font-medium text-muted">{meta.total} {meta.total === 1 ? "user" : "users"}, page {meta.page}/{Math.max(1, meta.pages || 1)}</span> : undefined}
        loading={loading}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search people…"
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <StagePills label="User status" tabs={statusTabs} active={statusFilter}
              onChange={(k) => setStatusFilter(k as UserStatusFilter)} />
            <select className={`${CONTROL} min-w-[11rem]`} aria-label="Filter by role" value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              {roleOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
        }
        onPage={setPage}
        onRowClick={(r) => setManageId(r.id)}
        rowActionsLabel="Actions"
        rowActions={(r) => (
          <span className="inline-flex items-center gap-1.5">
            <button type="button" onClick={() => setRolesFor(r)} title="Edit roles"
              className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-primary" aria-label={`Edit roles of ${r.full_name || r.username}`}>
              <ShieldCheck size={15} />
            </button>
            <button type="button" onClick={() => setManageId(r.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-semibold text-[#fff] shadow hover:brightness-110">
              <UserCog size={14} aria-hidden /> Manage
            </button>
          </span>
        )}
        emptyMessage={statusFilter || roleFilter || search ? "No users match these filters" : "No users found"}
      />
      {perms.length > 0 && (
        <ActionPermissionsPanel allRoles={allRoles} actions={perms} reload={loadFlows} notify={notify} />
      )}
      {flows.length > 0 && (
        <EmailFlowsPanel allRoles={allRoles} flows={flows} reload={loadFlows} notify={notify} />
      )}
      {managed && (
        <UserManageModal
          user={managed}
          accessLabel={accessLabelFor(managed)}
          isSelf={managed.id === me.id}
          emailPaused={pausedIds.has(managed.id)}
          refreshKey={auditKey}
          toast={(m, k) => { notify(m, k); void load(); }}
          onClose={() => setManageId(null)}
          actions={{
            editRoles: () => setRolesFor(managed),
            tabExceptions: () => setTabAccessFor(managed),
            resetPassword: () => setResetFor(managed),
            togglePortal: () => void togglePortal(managed),
            toggleEmail: () => void toggleEmailPause(managed),
            deactivate: () => setDeactivateFor(managed),
            activate: () => setActivateFor(managed),
            remove: () => setDeleteFor(managed),
          }}
        />
      )}
      {showCreate && <CreateUserModal onClose={() => setShowCreate(false)} onSaved={() => changed()} notify={notify} />}
      {showInvite && <InviteUserModal onClose={() => setShowInvite(false)} onSaved={() => changed()} notify={notify} />}
      {rolesFor && <EditRolesModal user={rolesFor} onClose={() => setRolesFor(null)} onSaved={() => changed()} notify={notify} />}
      {tabAccessFor && <TabAccessModal user={tabAccessFor} onClose={() => setTabAccessFor(null)} onSaved={() => changed()} notify={notify} />}
      {resetFor && <ResetPasswordModal user={resetFor} onClose={() => { setResetFor(null); changed(); }} notify={notify} />}
      {activateFor && (
        <ConfirmModal
          title="Activate user"
          message={<>Activate <b>{activateFor.full_name || activateFor.username}</b>? They will be able to sign in again with their current roles.</>}
          confirmLabel="Activate"
          busy={busy}
          onConfirm={activate}
          onClose={() => setActivateFor(null)}
        />
      )}
      {deactivateFor && (
        <DeactivateUserModal user={deactivateFor} onClose={() => setDeactivateFor(null)}
          onDone={(m) => { setDeactivateFor(null); changed(m); }} />
      )}
      {deleteFor && (
        <DeleteUserModal user={deleteFor} onClose={() => setDeleteFor(null)}
          onDone={(m) => { setDeleteFor(null); setManageId(null); changed(m); }}
          onDeactivateInstead={() => { const u = deleteFor; setDeleteFor(null); setDeactivateFor(u); }} />
      )}
    </div>
  );
}
