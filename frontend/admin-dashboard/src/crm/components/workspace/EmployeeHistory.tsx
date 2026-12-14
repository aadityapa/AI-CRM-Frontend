/**
 * The employee's own history + Refer a friend (27 Nov 2026).
 *
 * User ask: "give a button to the employee to add their project history so they
 * can add / update it; when anyone opens their details it shows; if anything is
 * wrong Admin can delete it from his end" and "refer a friend".
 *
 *  - `CareerEntriesPanel` — the entries a person wrote about themselves (projects,
 *    jobs, education, certifications). Mounted in My Workspace (own entries, full
 *    edit) and on the Bench person page / Employees record (read; Admin / CEO edit
 *    and remove). Server: `/api/my-workspace/history` and
 *    `/api/employees/{id}/career-entries`.
 *  - `ReferFriend` — refer someone to an open position (or to the Talent Pool),
 *    and see where each referral stands. Server: `/api/my-workspace/referrals`.
 */
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Award, Briefcase, Building2, Calendar, CheckCircle2, FileUp, GraduationCap, HeartHandshake, History,
  MapPin, Pencil, Plus, Send, Trash2, UserPlus, X,
} from "lucide-react";
import { crmDelete, crmGet, crmPut } from "../../api";
import { CrmLink } from "../../router";
import { authFetch } from "../../../api/client";
import { ConfirmModal, ErrorBox, Modal, btnPrimary, btnSecondary, inputCls } from "../ui";
import { BenchCard as Card, chip } from "../bench/BenchParts";
import { APP_LOOK, type AppState } from "./EmployeePortal";
import { fmtDateShort } from "../../../lib/datetime";
import { ReferralPolicyCard } from "./ReferralPolicy";
import { HERO_BG, HeroOrbit } from "../../pages/employee/parts";

type Toast = (m: string, k?: "ok" | "err") => void;

/* ------------------------------------------------------------------ types */

export type CareerKind = "project" | "employment" | "education" | "certification";
export type CareerEntry = {
  id: number; employee_id: number; kind: CareerKind; kind_label: string; title: string;
  organisation: string | null; role: string | null; location: string | null;
  start_date: string | null; end_date: string | null; is_current: boolean; description: string | null;
  skills: string[]; added_by_name: string | null; updated_by_name: string | null;
  created_at: string | null; updated_at: string | null;
};
export type CareerDraft = {
  kind: CareerKind; title: string; organisation: string; role: string; location: string;
  start_date: string; end_date: string; is_current: boolean; description: string; skills: string;
};

export const KIND_LOOK: Record<CareerKind, { label: string; icon: LucideIcon; tone: string; hint: string }> = {
  project: { label: "Project", icon: Briefcase, tone: "from-teal-500 to-emerald-600",
             hint: "Something you built or delivered — at a previous company or on your own." },
  employment: { label: "Job", icon: Building2, tone: "from-indigo-500 to-blue-700",
                hint: "A company you worked for before Karnex." },
  education: { label: "Education", icon: GraduationCap, tone: "from-amber-500 to-orange-600",
               hint: "A degree or course." },
  certification: { label: "Certification", icon: Award, tone: "from-fuchsia-500 to-pink-600",
                   hint: "A certificate you earned." },
};

export const EMPTY_DRAFT: CareerDraft = {
  kind: "project", title: "", organisation: "", role: "", location: "", start_date: "", end_date: "",
  is_current: false, description: "", skills: "",
};

/** The form state of an entry. PURE. */
export function draftOf(e: CareerEntry): CareerDraft {
  return {
    kind: e.kind, title: e.title, organisation: e.organisation || "", role: e.role || "", location: e.location || "",
    start_date: e.start_date || "", end_date: e.end_date || "", is_current: e.is_current,
    description: e.description || "", skills: e.skills.join(", "),
  };
}

/** What stops the Save button, in words — the server's rule. PURE. */
export function draftProblem(d: CareerDraft, today = new Date().toISOString().slice(0, 10)): string | null {
  if (!d.title.trim()) return "Give it a title (the project or company name).";
  if (d.start_date && d.start_date > today) return "The start date cannot be in the future.";
  if (!d.is_current && d.end_date && d.end_date > today) return "The end date cannot be in the future.";
  if (!d.is_current && d.start_date && d.end_date && d.end_date < d.start_date) return "The end date is before the start date.";
  if ((d.kind === "project" || d.kind === "employment") && !d.start_date) return "When did it start?";
  return null;
}

/** "Jan 2022 – Jun 2023 · 1 yr 6 mos" from the dates. PURE. */
export function spanText(start: string | null, end: string | null, current: boolean): string {
  const f = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  if (!start) return current ? "Ongoing" : "";
  const to = current ? "Present" : end ? f(end) : "";
  const a = new Date(`${start}T00:00:00`);
  const b = current || !end ? new Date() : new Date(`${end}T00:00:00`);
  // Whole months up to the day AFTER the last day (11 Dec 2026): Jan–Dec read
  // "1 yr" before while the same span's day count said 11 months.
  b.setDate(b.getDate() + 1);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) months -= 1;
  months = Math.max(0, months);
  const y = Math.floor(months / 12); const m = months % 12;
  const len = months >= 1 ? ` · ${[y ? `${y} yr${y > 1 ? "s" : ""}` : "", m ? `${m} mo${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ")}` : "";
  return `${f(start)}${to ? ` – ${to}` : ""}${len}`;
}

/* ------------------------------------------------------------------ entry card + form */

function EntryCard({ e, canEdit, onEdit, onDelete }: { e: CareerEntry; canEdit: boolean; onEdit: () => void; onDelete: () => void }) {
  const look = KIND_LOOK[e.kind] || KIND_LOOK.project;
  return (
    <article className="flex gap-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-gradient-to-br text-[#fff] ${look.tone}`}><look.icon size={18} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-primary">{e.title}</h4>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-secondary">
              <span className={`${chip} bg-surface-2 text-secondary`}>{look.label}</span>
              {e.organisation && <span className="inline-flex items-center gap-1"><Building2 size={11} />{e.organisation}</span>}
              {e.role && <span>{e.role}</span>}
              {e.location && <span className="inline-flex items-center gap-1"><MapPin size={11} />{e.location}</span>}
            </div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted"><Calendar size={11} />{spanText(e.start_date, e.end_date, e.is_current) || "No dates"}
              {e.is_current && <span className={`${chip} ml-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200`}>Current</span>}
            </div>
          </div>
          {canEdit && (
            <div className="flex shrink-0 gap-1">
              <button type="button" onClick={onEdit} className="rounded-control p-1.5 text-secondary hover:bg-surface-2" title="Edit" aria-label={`Edit ${e.title}`}><Pencil size={14} /></button>
              <button type="button" onClick={onDelete} className="rounded-control p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20" title="Remove" aria-label={`Remove ${e.title}`}><Trash2 size={14} /></button>
            </div>
          )}
        </div>
        {e.description && <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-secondary">{e.description}</p>}
        {e.skills.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {e.skills.map((s) => <span key={s} className={`${chip} bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200`}>{s}</span>)}
          </div>
        )}
        {(e.updated_by_name || e.added_by_name) && (
          <p className="mt-2 text-[11px] text-muted">
            {e.updated_by_name && e.updated_at ? `Corrected by ${e.updated_by_name} · ${fmtDateShort(e.updated_at)}` : `Added by ${e.added_by_name}${e.created_at ? ` · ${fmtDateShort(e.created_at)}` : ""}`}
          </p>
        )}
      </div>
    </article>
  );
}

export function EntryForm({ initial, onClose, onSave, saving, title }: {
  initial: CareerDraft; onClose: () => void; onSave: (d: CareerDraft) => Promise<void>; saving: boolean; title: string;
}) {
  const [d, setD] = useState<CareerDraft>(initial);
  const problem = draftProblem(d);
  const set = <K extends keyof CareerDraft>(k: K, v: CareerDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const look = KIND_LOOK[d.kind];
  const dated = d.kind === "project" || d.kind === "employment";
  return (
    <Modal title={title} onClose={onClose} medium dirty={JSON.stringify(d) !== JSON.stringify(initial)}>
      <div className="space-y-4">
        <div>
          <span className="mb-1.5 block text-xs font-semibold text-secondary">What is it?</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Kind">
            {(Object.keys(KIND_LOOK) as CareerKind[]).map((k) => {
              const L = KIND_LOOK[k];
              const on = d.kind === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => set("kind", k)}
                  className={`flex items-center gap-2 rounded-control border px-3 py-2 text-left text-xs font-semibold ${on ? "border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200" : "border-subtle text-secondary hover:bg-surface-2"}`}>
                  <L.icon size={14} />{L.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-muted">{look.hint}</p>
        </div>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">
          {d.kind === "project" ? "Project name *" : d.kind === "employment" ? "Company *" : d.kind === "education" ? "Degree / course *" : "Certificate *"}</span>
          <input className={inputCls} value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={200}
            placeholder={d.kind === "project" ? "e.g. Instrument cluster HMI" : d.kind === "employment" ? "e.g. Bosch Global Software" : d.kind === "education" ? "e.g. B.E. Electronics" : "e.g. AUTOSAR Classic Platform"} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">
            {d.kind === "project" ? "Company / client" : d.kind === "employment" ? "Team / department" : d.kind === "education" ? "University / institute" : "Issued by"}</span>
            <input className={inputCls} value={d.organisation} onChange={(e) => set("organisation", e.target.value)} maxLength={200} />
          </label>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">{d.kind === "education" ? "Specialisation" : "Your role"}</span>
            <input className={inputCls} value={d.role} onChange={(e) => set("role", e.target.value)} maxLength={160}
              placeholder={d.kind === "education" ? "e.g. Electronics & Communication" : "e.g. Embedded developer"} />
          </label>
          <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Location</span>
            <input className={inputCls} value={d.location} onChange={(e) => set("location", e.target.value)} maxLength={120} placeholder="City" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">From{dated ? " *" : ""}</span>
              <input type="date" className={inputCls} value={d.start_date} onChange={(e) => set("start_date", e.target.value)} />
            </label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">To</span>
              <input type="date" className={inputCls} value={d.end_date} disabled={d.is_current} onChange={(e) => set("end_date", e.target.value)} />
            </label>
          </div>
        </div>
        {dated && (
          <label className="inline-flex items-center gap-2 text-sm text-secondary">
            <input type="checkbox" checked={d.is_current} onChange={(e) => set("is_current", e.target.checked)} /> I am still on this
          </label>
        )}
        <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">What you did</span>
          <textarea className={`${inputCls} !min-h-[110px]`} rows={5} value={d.description} onChange={(e) => set("description", e.target.value)} maxLength={4000}
            placeholder={"• Developed the CAN diagnostics stack (UDS) on Aurix\n• Led a team of 3 for the HIL test setup"} />
        </label>
        <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Skills used (comma-separated)</span>
          <input className={inputCls} value={d.skills} onChange={(e) => set("skills", e.target.value)} placeholder="Embedded C, AUTOSAR, CANoe" />
        </label>
        <div className="flex items-center justify-between gap-2 border-t border-subtle pt-3">
          <span className="text-xs text-muted">{problem || "Ready to save"}</span>
          <div className="flex gap-2">
            <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
            <button type="button" className={btnPrimary} disabled={!!problem || saving} onClick={() => void onSave(d)}>{saving ? "Saving…" : "Save"}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ panel */

export function CareerEntriesPanel({ entries, canEdit, onAdd, onEdit, onDelete, title, intro, ownWords }: {
  entries: CareerEntry[]; canEdit: boolean;
  onAdd?: (d: CareerDraft) => Promise<void>; onEdit?: (e: CareerEntry, d: CareerDraft) => Promise<void>; onDelete?: (e: CareerEntry) => Promise<void>;
  title?: string; intro?: string; /** "you" wording (My Workspace) vs "they" (staff view). */ ownWords?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<CareerEntry | null>(null);
  const [removing, setRemoving] = useState<CareerEntry | null>(null);
  const [saving, setSaving] = useState(false);
  const grouped = useMemo(() => {
    const g: Record<CareerKind, CareerEntry[]> = { project: [], employment: [], education: [], certification: [] };
    for (const e of entries) (g[e.kind] || g.project).push(e);
    return g;
  }, [entries]);
  const run = async (fn: () => Promise<void>) => { setSaving(true); try { await fn(); setAdding(false); setEditing(null); setRemoving(null); } finally { setSaving(false); } };
  return (
    <Card title={title || (ownWords ? "My project history & experience" : "Added by the employee")} icon={History}
      action={canEdit && onAdd ? (
        <button type="button" className={btnPrimary} onClick={() => setAdding(true)}><Plus size={14} /> Add</button>
      ) : undefined}>
      {intro && <p className="mb-3 text-xs text-muted">{intro}</p>}
      {entries.length === 0 ? (
        <div className="rounded-card border border-dashed border-subtle p-6 text-center">
          <p className="text-sm text-secondary">{ownWords ? "Nothing added yet. Add the projects and jobs you did before Karnex — RMG and the resume match read them." : "The employee has not added anything about themselves yet."}</p>
          {canEdit && onAdd && <button type="button" className={`${btnPrimary} mt-3`} onClick={() => setAdding(true)}><Plus size={14} /> Add my first entry</button>}
        </div>
      ) : (
        <div className="space-y-5">
          {(Object.keys(KIND_LOOK) as CareerKind[]).filter((k) => grouped[k].length).map((k) => (
            <section key={k}>
              <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted">
                {(() => { const I = KIND_LOOK[k].icon; return <I size={12} />; })()} {KIND_LOOK[k].label}{grouped[k].length > 1 ? "s" : ""} · {grouped[k].length}
              </h3>
              <div className="space-y-2">
                {grouped[k].map((e) => <EntryCard key={e.id} e={e} canEdit={canEdit} onEdit={() => setEditing(e)} onDelete={() => setRemoving(e)} />)}
              </div>
            </section>
          ))}
        </div>
      )}
      {adding && onAdd && <EntryForm title="Add to my history" initial={EMPTY_DRAFT} saving={saving} onClose={() => setAdding(false)} onSave={(d) => run(() => onAdd(d))} />}
      {editing && onEdit && <EntryForm title={`Edit — ${editing.title}`} initial={draftOf(editing)} saving={saving} onClose={() => setEditing(null)} onSave={(d) => run(() => onEdit(editing, d))} />}
      {removing && onDelete && (
        <ConfirmModal title="Remove this entry?" message={`"${removing.title}" will be removed${ownWords ? " from your history" : " from the employee's history"}. This cannot be undone.`}
          confirmLabel="Remove" danger onClose={() => setRemoving(null)} onConfirm={() => void run(() => onDelete(removing))} busy={saving} />
      )}
    </Card>
  );
}

/** My Workspace ▸ My history moved to `CareerJourney.tsx` (28 Nov 2026 redesign). */

/** The staff twin: on the Bench person page and the Employees record. Admin / CEO edit. */
export function EmployeeCareerEntries({ employeeId, toast }: { employeeId: number; toast?: Toast }) {
  const [data, setData] = useState<CareerEntry[] | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<CareerEntry[]>(`/api/employees/${employeeId}/career-entries`);
      setData(r.data); setCanEdit(!!(r.meta as { can_edit?: boolean } | undefined)?.can_edit);
    } catch (e) { setError((e as Error).message); }
  }, [employeeId]);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <div className="p-4 text-sm text-muted">Loading…</div>;
  const say = (m: string, k?: "ok" | "err") => toast?.(m, k);
  const wrap = (p: Promise<{ message?: string }>) => p.then((r) => { say(r.message || "Saved"); return load(); }).catch((e) => { say((e as Error).message, "err"); throw e; });
  return (
    <CareerEntriesPanel entries={data} canEdit={canEdit} title="Added by the employee (My Workspace)"
      intro={canEdit ? "The person's own entries. As Admin you may correct or remove any of them." : "What the person wrote about their work before Karnex. Only Admin / CEO can change it."}
      onEdit={(e, d) => wrap(crmPut(`/api/employees/${employeeId}/career-entries/${e.id}`, d))}
      onDelete={(e) => wrap(crmDelete(`/api/employees/${employeeId}/career-entries/${e.id}`))} />
  );
}

/** The staff view of who an employee referred (27 Nov 2026, user ask: "this also
 * in record") — on the Employees record and the Bench person page; each row opens
 * the candidate / candidacy. */
export function EmployeeReferrals({ employeeId }: { employeeId: number }) {
  const [rows, setRows] = useState<(Referral & { candidate_id?: number | null; profile_id?: number | null })[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { const r = await crmGet<typeof rows>(`/api/employees/${employeeId}/referrals`); setRows(r.data || []); }
    catch (e) { setError((e as Error).message); }
  }, [employeeId]);
  useEffect(() => { void load(); }, [load]);
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!rows) return null;
  return (
    <Card title={`Referred by the employee (${rows.length})`} icon={HeartHandshake}>
      {rows.length === 0 ? <p className="text-sm text-muted">No referrals yet.</p> : (
        <ul className="divide-y divide-subtle">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">{r.friend_name.slice(0, 1).toUpperCase()}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-primary">
                  {r.profile_id ? <CrmLink to={`profiles/${r.profile_id}`} className="hover:underline">{r.friend_name}</CrmLink>
                    : r.candidate_id ? <CrmLink to={`candidates/${r.candidate_id}`} className="hover:underline">{r.friend_name}</CrmLink>
                      : r.friend_name}
                </div>
                <div className="text-xs text-muted">{r.title ? `For ${r.title}` : "Talent Pool"}{r.referred_on ? ` · ${fmtDateShort(r.referred_on)}` : ""}{r.friend_email ? ` · ${r.friend_email}` : ""}</div>
                {r.note && <div className="mt-0.5 text-xs text-secondary">“{r.note}”</div>}
              </div>
              <span className={`${chip} ${r.state === "pool" ? POOL_LOOK : APP_LOOK[r.state as AppState] || ""}`}>{r.label}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ refer a friend */

export type Referral = {
  id: number; friend_name: string; friend_email: string | null; friend_phone: string | null; note: string | null;
  requirement_id: number | null; title: string | null; referred_on: string | null;
  state: AppState | "pool"; label: string; stage: string;
};
type RefPosition = { id: number; title: string; location?: string; experience?: string };

export function referralProblem(name: string, email: string, requirementId: number | null, hasFile: boolean): string | null {
  if (name.trim().length < 2) return "Your friend's full name.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return "A valid email for your friend.";
  if (requirementId && !hasFile) return "Attach their resume to refer them to a position.";
  return null;
}

const POOL_LOOK = "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-200";

export function ReferFriend({ toast, extra }: { toast: Toast; /** shown under the hero (13 Dec 2026: the how-it-works steps) */ extra?: ReactNode }) {
  const [rows, setRows] = useState<Referral[] | null>(null);
  const [positions, setPositions] = useState<RefPosition[]>([]);
  const [counts, setCounts] = useState<{ total: number; live: number; joined: number }>({ total: 0, live: 0, joined: 0 });
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(""); const [email, setEmail] = useState(""); const [phone, setPhone] = useState("");
  const [reqId, setReqId] = useState<number | null>(null); const [note, setNote] = useState("");
  const [exp, setExp] = useState(""); const [loc, setLoc] = useState(""); const [file, setFile] = useState<File | null>(null);
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<Referral[]>("/api/my-workspace/referrals");
      setRows(r.data);
      const m = (r.meta || {}) as { counts?: typeof counts; positions?: RefPosition[] };
      setCounts(m.counts || { total: 0, live: 0, joined: 0 }); setPositions(m.positions || []);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const problem = referralProblem(name, email, reqId, !!file);
  const reset = () => { setName(""); setEmail(""); setPhone(""); setReqId(null); setNote(""); setExp(""); setLoc(""); setFile(null); };
  const submit = async () => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("friend_name", name.trim()); fd.append("friend_email", email.trim()); fd.append("friend_phone", phone.trim());
      if (reqId) fd.append("requirement_id", String(reqId));
      fd.append("note", note.trim()); fd.append("experience", exp.trim()); fd.append("current_location", loc.trim());
      if (file) fd.append("file", file);
      const res = await authFetch("/api/my-workspace/referrals", { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || body?.success === false) throw new Error(body?.detail || body?.message || `Request failed (${res.status})`);
      toast(body?.message || "Referred — thank you");
      setOpen(false); reset(); await load();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!rows) return <div className="p-4 text-sm text-muted">Loading…</div>;
  return (
    <div className="space-y-4">
      <div className="emp-hero relative overflow-hidden rounded-[22px] p-6 text-[#fff] shadow-[0_22px_50px_-26px_rgba(157,23,77,.7)] sm:p-7" style={{ background: HERO_BG.rose }}>
        <HeroOrbit />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">Refer a friend</div>
            <h2 className="mt-0.5 text-xl font-bold">Know someone good? Bring them in.</h2>
            <p className="mt-1 max-w-xl text-sm text-white/90">Pick an open position (or none — they join the Talent Pool), add their details and resume. TA takes it from there and you can follow where it stands below.</p>
          </div>
          <button type="button" onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-control bg-[#fff] px-4 py-2 text-sm font-bold text-[#6d28d9] shadow-raised hover:brightness-95">
            <UserPlus size={15} /> Refer someone
          </button>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-white/20 px-2.5 py-1 font-semibold">{counts.total} referred</span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 font-semibold">{counts.live} in progress</span>
          <span className="rounded-full bg-white/20 px-2.5 py-1 font-semibold">{counts.joined} joined</span>
        </div>
      </div>
      {extra}
      <ReferralPolicyCard toast={toast} />
      <Card title="My referrals" icon={HeartHandshake}>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">Nobody referred yet. Your first referral shows here with where it stands.</p>
        ) : (
          <ul className="divide-y divide-subtle">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-800 dark:bg-violet-900/40 dark:text-violet-200">{r.friend_name.slice(0, 1).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-primary">{r.friend_name}</div>
                  <div className="text-xs text-muted">{r.title ? `For ${r.title}` : "No position picked — in the Talent Pool"}{r.referred_on ? ` · referred ${fmtDateShort(r.referred_on)}` : ""}</div>
                  {r.note && <div className="mt-0.5 text-xs text-secondary">“{r.note}”</div>}
                </div>
                <span className={`${chip} ${r.state === "pool" ? POOL_LOOK : APP_LOOK[r.state as AppState] || ""}`}>{r.label}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {open && (
        <Modal title="Refer a friend" onClose={() => setOpen(false)} medium dirty={!!(name || email || file)}>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-secondary">Full name *</span>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} maxLength={200} /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Email *</span>
                <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Mobile</span>
                <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={32} /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Experience</span>
                <input className={inputCls} value={exp} onChange={(e) => setExp(e.target.value)} placeholder="e.g. 4 years" maxLength={64} /></label>
              <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Current location</span>
                <input className={inputCls} value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="City" maxLength={120} /></label>
            </div>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Open position</span>
              <select className={inputCls} value={reqId ?? ""} onChange={(e) => setReqId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">No position — add them to the Talent Pool</option>
                {positions.map((p) => <option key={p.id} value={p.id}>{p.title}{p.location ? ` · ${p.location}` : ""}{p.experience ? ` · ${p.experience}` : ""}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-secondary">Resume (PDF / Word){reqId ? " *" : ""}</span>
              <div className="flex items-center gap-2 rounded-control border border-dashed border-subtle px-3 py-2">
                <FileUp size={16} className="shrink-0 text-brand-600" />
                <input type="file" accept=".pdf,.doc,.docx" className="min-w-0 flex-1 text-xs" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                {file && <button type="button" aria-label="Remove file" className="rounded-control p-1 text-muted hover:bg-surface-2" onClick={() => setFile(null)}><X size={14} /></button>}
              </div>
            </label>
            <label className="block"><span className="mb-1 block text-xs font-semibold text-secondary">Why them? (a note for TA)</span>
              <textarea className={`${inputCls} !min-h-[80px]`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000}
                placeholder="Worked with me at … on …; strong in …" /></label>
            <div className="flex items-center justify-between gap-2 border-t border-subtle pt-3">
              <span className="text-xs text-muted">{problem || <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><CheckCircle2 size={13} /> Ready to send</span>}</span>
              <div className="flex gap-2">
                <button type="button" className={btnSecondary} onClick={() => setOpen(false)}>Cancel</button>
                <button type="button" className={btnPrimary} disabled={!!problem || busy} onClick={() => void submit()}><Send size={14} /> {busy ? "Sending…" : "Refer"}</button>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
