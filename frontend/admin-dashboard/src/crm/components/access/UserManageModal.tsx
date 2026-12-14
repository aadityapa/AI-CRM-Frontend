/**
 * UserManageModal (7 Oct 2026) — everything about one login in one place.
 *
 * Replaces the wall of seven buttons on every Users row (Edit Roles · Edit Tab
 * Access · Reset Password · Deactivate · Portal access · Delete …). The row keeps
 * one "Manage" button; this dialog groups the actions by what they change:
 *   Overview — who (identity, last sign-in, pending password change), access
 *              (roles, where the tabs come from, exceptions), security, account;
 *   History  — the access audit log for this person.
 * Destructive actions sit in their own "Account" card, never next to a routine one.
 * The page owns the dialogs each action opens (they already exist there).
 */
import { useCallback, useEffect, useState } from "react";
import {
  Clock, History, IdCard, KeyRound, LayoutGrid, Link2, Link2Off, Mail, ShieldCheck, SlidersHorizontal, Trash2,
  UserCheck, UserCog, UserPlus, UserX,
  type LucideIcon,
} from "lucide-react";

import { fmtDateTime12 } from "../../../lib/datetime";
import { crmDelete, crmGet, crmPost } from "../../api";
import { CrmLink } from "../../router";
import { DialogHero } from "../dialogKit";
import { Modal, btnSecondary } from "../ui";
import { AccessAuditLog } from "./AccessAuditLog";

export type ManagedUser = {
  id: number;
  full_name: string;
  username: string;
  email: string;
  is_active: boolean;
  roles: string[];
  custom_roles?: string[];
  tab_access?: string[] | null;
  last_login?: string | null;
  must_change_password?: boolean;
  has_employee?: boolean;
};

export type ManageActions = {
  editRoles: () => void;
  tabExceptions: () => void;
  resetPassword: () => void;
  togglePortal: () => void;
  toggleEmail: () => void;
  deactivate: () => void;
  activate: () => void;
  remove: () => void;
};

function Card({ icon: Icon, title, hint, children, danger }: {
  icon: LucideIcon; title: string; hint?: string; children: React.ReactNode; danger?: boolean;
}) {
  return (
    <section className={`rounded-xl border p-4 ${danger ? "border-rose-200 bg-rose-50/40 dark:border-rose-900 dark:bg-rose-950/20" : "border-subtle bg-surface-1"}`}>
      <header className="mb-3 flex items-start gap-2.5">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${danger ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300" : "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"}`}>
          <Icon size={16} aria-hidden />
        </span>
        <span>
          <span className="block text-sm font-bold text-primary">{title}</span>
          {hint && <span className="block text-xs text-muted">{hint}</span>}
        </span>
      </header>
      {children}
    </section>
  );
}

function Action({ icon: Icon, label, hint, onClick, disabled, title, tone = "neutral" }: {
  icon: LucideIcon; label: string; hint?: string; onClick: () => void; disabled?: boolean; title?: string;
  tone?: "neutral" | "danger" | "success";
}) {
  const toneCls = tone === "danger"
    ? "text-rose-700 hover:border-rose-300 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40"
    : tone === "success"
      ? "text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-950/40"
      : "text-primary hover:border-strong hover:bg-surface-2";
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={title}
      className={`flex w-full items-start gap-2.5 rounded-lg border border-subtle bg-surface-1 px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${toneCls}`}>
      <Icon size={15} className="mt-0.5 shrink-0" aria-hidden />
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </button>
  );
}

type EmpBrief = { id: number; name: string; employee_code: string | null; email: string; personal_email: string | null; is_active: boolean; user_id: number | null };
type LinkInfo = {
  login: { email: string; full_name?: string | null };
  linked: EmpBrief | null;
  matches: EmpBrief[];
  /** Same first + last name, another mailbox (30 Nov 2026). Older servers omit it. */
  name_matches?: EmpBrief[];
  /** Results of `?q=` (30 Nov 2026). */
  search?: EmpBrief[];
};

/** One Employees record with its Link button (or why it cannot be linked). */
function EmpLinkRow({ m, userId, busy, onLink }: { m: EmpBrief; userId: number; busy: boolean; onLink: (id: number) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-subtle px-3 py-2 text-sm">
      <span className="min-w-0 flex-1 text-primary">
        <b>{m.name}</b>{m.employee_code ? ` · ${m.employee_code}` : ""}{m.is_active ? "" : " · inactive"}
        <span className="block truncate text-xs text-muted">{[m.email, m.personal_email].filter(Boolean).join(" · ") || "No email on the record"}</span>
      </span>
      {m.user_id && m.user_id !== userId
        ? <span className="text-xs text-muted">linked to another login</span>
        : <button type="button" className={btnSecondary} disabled={busy} onClick={() => onLink(m.id)}><Link2 size={13} /> Link</button>}
    </div>
  );
}

/**
 * Which Employees record this login IS (27 Nov 2026). An employee whose login is
 * not linked reads "Your login is not linked to an Employees record" on My
 * Workspace; Admin fixes it here — link a matching record, or create one from the
 * login. Server: `/api/users/{id}/employee-link`.
 */
function EmployeeLinkCard({ userId, onChanged }: { userId: number; onChanged: (msg: string) => void }) {
  const [info, setInfo] = useState<LinkInfo | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<EmpBrief[] | null>(null);
  const load = useCallback(async () => {
    setError("");
    try { const r = await crmGet<LinkInfo>(`/api/users/${userId}/employee-link`); setInfo(r.data); }
    catch (e) { setError((e as Error).message); }
  }, [userId]);
  useEffect(() => { void load(); }, [load]);
  // Find any record by name / Emp ID / email — the record HR made may carry
  // another mailbox than the login (30 Nov 2026).
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setFound(null); return; }
    const t = window.setTimeout(async () => {
      try {
        const r = await crmGet<LinkInfo>(`/api/users/${userId}/employee-link?q=${encodeURIComponent(term)}`);
        setFound(r.data.search ?? []);
      } catch (e) { setError((e as Error).message); }
    }, 350);
    return () => window.clearTimeout(t);
  }, [q, userId]);
  const link = (id: number) => void act(() => crmPost(`/api/users/${userId}/employee-link`, { employee_id: id }));
  const act = async (fn: () => Promise<{ message?: string }>) => {
    setBusy(true); setError("");
    try { const r = await fn(); onChanged(r.message || "Saved"); await load(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <Card icon={IdCard} title="Employees record" hint="The person My Workspace, My Interviews and Bench & Deployed show for this login">
      {!info && !error && <p className="text-xs text-muted">Loading…</p>}
      {error && <p className="mb-2 text-xs text-danger">{error}</p>}
      {info && (
        <div className="space-y-2">
          {info.linked ? (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
              <Link2 size={14} className="text-emerald-700 dark:text-emerald-300" />
              <span className="min-w-0 flex-1 text-primary">
                <b>{info.linked.name}</b>{info.linked.employee_code ? ` · ${info.linked.employee_code}` : ""}
                <span className="block text-xs text-muted">{info.linked.email}{info.linked.is_active ? "" : " · inactive"}</span>
              </span>
              <CrmLink to={`employees/${info.linked.id}`} className="text-xs font-semibold text-brand-600 hover:underline">Open</CrmLink>
              <button type="button" className={btnSecondary} disabled={busy} onClick={() => void act(() => crmDelete(`/api/users/${userId}/employee-link`))}>
                <Link2Off size={13} /> Unlink
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
              Not linked — this login cannot open My Workspace until it is.
            </div>
          )}
          {info.matches.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-secondary">Records with this login's email</span>
              {info.matches.map((m) => <EmpLinkRow key={m.id} m={m} userId={userId} busy={busy} onLink={link} />)}
            </div>
          )}
          {!info.linked && (info.name_matches?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-secondary">Same name, another email — is this them?</span>
              {info.name_matches!.map((m) => <EmpLinkRow key={m.id} m={m} userId={userId} busy={busy} onLink={link} />)}
            </div>
          )}
          {!info.linked && (
            <div className="space-y-1.5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Find their Employees record</span>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, Emp ID or email"
                  className="w-full rounded-lg border border-subtle bg-surface-1 px-3 py-1.5 text-sm text-primary outline-none focus:border-brand-500" />
              </label>
              {found && found.length === 0 && <p className="text-xs text-muted">No Employees record matches “{q.trim()}”.</p>}
              {found?.map((m) => <EmpLinkRow key={m.id} m={m} userId={userId} busy={busy} onLink={link} />)}
            </div>
          )}
          {!info.linked && (
            <Action icon={UserPlus} label="Create an Employees record from this login" tone="success"
              hint={`Name and email from the login (${info.login.email || "no email"}) — HR fills the rest on the Employees page`}
              disabled={busy || !info.login.email}
              onClick={() => void act(() => crmPost(`/api/users/${userId}/employee-link`, { create: true }))} />
          )}
        </div>
      )}
    </Card>
  );
}

export function UserManageModal({ user, accessLabel, isSelf, emailPaused, actions, onClose, refreshKey = 0, toast }: {
  user: ManagedUser;
  /** "the permissions of Sales + GM" / "no role yet". */
  accessLabel: string;
  isSelf: boolean;
  emailPaused: boolean;
  actions: ManageActions;
  onClose: () => void;
  refreshKey?: number;
  toast?: (m: string, k?: "ok" | "err") => void;
}) {
  const [tab, setTab] = useState<"overview" | "history">("overview");
  const name = user.full_name || user.username;
  const allRoles = [...(user.custom_roles || []), ...user.roles.map((r) => r.replace(/_/g, " "))];
  const exceptions = user.tab_access?.length || 0;

  return (
    <Modal title={`Manage ${name}`} xl onClose={onClose}
      hero={<DialogHero tone="slate" icon={UserCog} eyebrow="Access Control · manage user" title={name}
        subtitle={user.email}
        chips={<>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${user.is_active ? "bg-emerald-400/25 ring-emerald-200/40" : "bg-rose-400/30 ring-rose-200/40"}`}>
            {user.is_active ? "Active" : "Deactivated"}
          </span>
          {user.must_change_password && (
            <span className="rounded-full bg-amber-400/30 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-amber-200/40">Must set a new password</span>
          )}
          {isSelf && <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold ring-1 ring-white/20">This is you</span>}
        </>} />}>
      <div role="tablist" aria-label="Manage user" className="mb-4 inline-flex rounded-lg border border-subtle bg-surface-2 p-1">
        {([["overview", "Overview", LayoutGrid], ["history", "History", History]] as const).map(([k, label, Icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${tab === k ? "bg-surface-1 text-primary shadow-raised" : "text-muted hover:text-primary"}`}>
            <Icon size={13} aria-hidden /> {label}
          </button>
        ))}
      </div>

      {tab === "history" ? (
        <AccessAuditLog userId={user.id} compact refreshKey={refreshKey} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card icon={UserCog} title="Who" hint="Identity and sign-in">
            <dl className="grid grid-cols-[7rem_1fr] gap-y-1.5 text-sm">
              <dt className="text-muted">Username</dt><dd className="font-semibold text-primary">{user.username}</dd>
              <dt className="text-muted">Email</dt><dd className="truncate text-primary">{user.email || "—"}</dd>
              <dt className="text-muted">Last sign-in</dt>
              <dd className="text-primary">{user.last_login ? fmtDateTime12(user.last_login) : <span className="text-muted">Never</span>}</dd>
              <dt className="text-muted">Password</dt>
              <dd>{user.must_change_password
                ? <span className="font-semibold text-amber-700 dark:text-amber-300">Reset — must set a new one at next sign-in</span>
                : <span className="text-primary">Set by the user</span>}</dd>
            </dl>
          </Card>

          <Card icon={ShieldCheck} title="Access" hint="What they can open and approve">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {allRoles.length
                ? allRoles.map((r) => <span key={r} className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">{r}</span>)
                : <span className="rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">No role — cannot open the CRM</span>}
            </div>
            <p className="mb-3 text-xs text-secondary">
              Tabs come from <b className="text-primary">{accessLabel}</b>
              {exceptions ? <> · <b className="text-primary">{exceptions}</b> tab exception{exceptions === 1 ? "" : "s"}</> : null}.
            </p>
            <div className="grid gap-2">
              <Action icon={ShieldCheck} label="Edit roles" hint="Built-in and custom roles" onClick={actions.editRoles} />
              <Action icon={SlidersHorizontal} label="Tab exceptions" hint="Extra or fewer tabs for this person only" onClick={actions.tabExceptions} />
            </div>
          </Card>

          <Card icon={KeyRound} title="Security & notifications">
            <div className="grid gap-2">
              <Action icon={KeyRound} label="Reset password" disabled={isSelf}
                title={isSelf ? "Use Change password on My Profile for your own account" : undefined}
                hint="Generate a temporary one — they must change it at next sign-in" onClick={actions.resetPassword} />
              <Action icon={Mail} label={emailPaused ? "Turn emails back on" : "Stop all emails"}
                hint={emailPaused ? "No email goes to this login" : "Emails are being sent — stop them for a test account or a leaver"} onClick={actions.toggleEmail} />
              {user.has_employee && (
                <Action icon={Clock} label="Employee portal access" hint="Turn their employee self-service on or off" onClick={actions.togglePortal} />
              )}
            </div>
          </Card>

          <EmployeeLinkCard userId={user.id} onChanged={(m) => toast?.(m)} />

          <Card icon={UserX} title="Account" hint="Ends or restores access — recorded in the audit log" danger>
            <div className="grid gap-2">
              {user.is_active ? (
                <Action icon={UserX} tone="danger" label="Deactivate" disabled={isSelf}
                  title={isSelf ? "You cannot deactivate your own account" : undefined}
                  hint="They cannot sign in; their records keep their name" onClick={actions.deactivate} />
              ) : (
                <Action icon={UserCheck} tone="success" label="Activate" hint="They can sign in again" onClick={actions.activate} />
              )}
              <Action icon={Trash2} tone="danger" label="Delete account" disabled={isSelf}
                title={isSelf ? "You cannot delete your own account" : undefined}
                hint="Only for an account that never did anything" onClick={actions.remove} />
            </div>
          </Card>
        </div>
      )}
    </Modal>
  );
}
