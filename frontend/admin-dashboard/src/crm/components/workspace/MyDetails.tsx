/**
 * My Workspace ▸ My details (9 Dec 2026).
 *
 * User ask: RMG sees Skills · Before Karnex · Education · Contact on the Bench &
 * Deployed page, but an Employee login could not add them. Here the person
 * fills them in; the server (`/api/my-workspace/profile*`,
 * services/employee_self_profile.py) writes the SAME HR records RMG reads, so
 * they show there, on the Employees record and in the resume prefill at once.
 * Official email, Emp ID, designation and pay stay HR's.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase, CheckCircle2, GraduationCap, Info, ListTodo, Lock, Mail, MapPin, Pencil, Phone, Plus,
  Save, Sparkles, Trash2, UserRound, X,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut } from "../../api";
import { ConfirmModal, ErrorBox, Modal, btnPrimary, btnSecondary, inputCls } from "../ui";
import { BenchCard as Card, chip } from "../bench/BenchParts";
import { fmtDateShort } from "../../../lib/datetime";

type Toast = (m: string, k?: "ok" | "err") => void;
export type Education = { id: number; course: string; specialization: string | null; university: string | null; city: string | null; start: string | null; end: string | null };
export type Company = { id: number; company: string; title: string | null; city: string | null; current: boolean; from: string | null; to: string | null };
export type Profile = {
  skills: string[]; phone: string | null; personal_email: string | null; official_email: string;
  based_location: string | null; education: Education[]; previous_companies: Company[];
};

const SKILL_PICKS = ["Embedded C", "C++", "Python", "AUTOSAR", "CAN", "UDS", "Android", "Kotlin", "Java", "Linux", "RTOS", "Testing"];

/** PURE: skills typed as "C, C++; Python" → ["C", "C++", "Python"], no repeats with `have`. */
export function splitSkillsInput(raw: string, have: string[]): string[] {
  const seen = new Set(have.map((s) => s.toLowerCase()));
  const out: string[] = [];
  for (const part of raw.split(/[,;\n]/)) {
    const s = part.replace(/\s+/g, " ").trim().slice(0, 60);
    if (s && !seen.has(s.toLowerCase())) { seen.add(s.toLowerCase()); out.push(s); }
  }
  return out;
}

/** PURE: how complete "My details" is — the four cards RMG reads. */
export function detailsStrength(p: Profile): { percent: number; missing: string[] } {
  const parts: [boolean, string][] = [
    [p.skills.length >= 3, "Add at least 3 skills"],
    [!!p.phone && !!p.based_location, "Add your mobile and where you are based"],
    [p.education.length > 0, "Add your education"],
    [p.previous_companies.length > 0, "Add where you worked before Karnex (skip if Karnex is your first job)"],
  ];
  return { percent: Math.round((parts.filter(([ok]) => ok).length / parts.length) * 100), missing: parts.filter(([ok]) => !ok).map(([, w]) => w) };
}

/** PURE: the dates rule (the server's twin). */
export function datesProblem(start: string, end: string, today: string): string | null {
  if (start && start > today) return "The start date cannot be in the future.";
  if (end && end > today) return "The end date cannot be in the future.";
  if (start && end && end < start) return "The end date is before the start date.";
  return null;
}

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const range = (a: string | null, b: string | null, current = false) =>
  [a ? fmtDateShort(a) : "", current ? "present" : b ? fmtDateShort(b) : ""].filter(Boolean).join(" → ");

export function MyDetails({ toast, onChanged }: { toast: Toast; onChanged?: () => void }) {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { const r = await crmGet<Profile>("/api/my-workspace/profile"); setP(r.data); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const apply = (next: Profile, msg?: string) => { setP(next); if (msg) toast(msg); onChanged?.(); };
  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!p) return <div className="p-4 text-sm text-muted">Loading…</div>;
  const strength = detailsStrength(p);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-card bg-gradient-to-r from-sky-600 via-indigo-600 to-violet-600 p-5 text-[#fff] shadow-raised">
        <div className="relative h-16 w-16 shrink-0">
          <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.25)" strokeWidth="3.5" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round"
              strokeDasharray={`${(strength.percent / 100) * 97.4} 97.4`} />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{strength.percent}%</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">My details</div>
          <h2 className="mt-0.5 text-lg font-bold">Tell us what you know and where you come from</h2>
          <p className="mt-1 max-w-2xl text-sm text-white/90">
            RMG and your manager see these on your profile when they match you to a project, and your resume picks them up.
          </p>
        </div>
        {strength.missing.length > 0 ? (
          <ul className="space-y-1 text-xs text-white/95">
            {strength.missing.map((m) => <li key={m} className="flex items-center gap-1.5"><Sparkles size={12} /> {m}</li>)}
          </ul>
        ) : <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold"><CheckCircle2 size={13} /> All filled in</span>}
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="space-y-4">
          <SkillsCard skills={p.skills} toast={toast} onSaved={apply} />
          <CompaniesCard rows={p.previous_companies} toast={toast} onSaved={apply} />
          <EducationCard rows={p.education} toast={toast} onSaved={apply} />
        </div>
        <div className="space-y-4">
          <ContactCard p={p} toast={toast} onSaved={apply} />
          <div className="flex gap-2 rounded-card border border-subtle bg-surface-2 p-3 text-xs text-secondary">
            <Info size={14} className="mt-0.5 shrink-0 text-brand-600" />
            <span>Your official email, Emp ID, designation, joining date and pay are kept by HR — ask HR if one of them is wrong.
              Projects you worked on go in <b>My history</b>.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ skills */

function SkillsCard({ skills, toast, onSaved }: { skills: string[]; toast: Toast; onSaved: (p: Profile, m?: string) => void }) {
  const [list, setList] = useState(skills);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => setList(skills), [skills]);
  const dirty = list.join("|") !== skills.join("|");
  const add = (raw: string) => { const more = splitSkillsInput(raw, list); if (more.length) setList([...list, ...more]); setText(""); };
  const save = async () => {
    setBusy(true);
    try { const r = await crmPut<Profile>("/api/my-workspace/profile", { skills: list }); onSaved(r.data, r.message); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const picks = SKILL_PICKS.filter((s) => !list.some((x) => x.toLowerCase() === s.toLowerCase())).slice(0, 8);
  return (
    <Card title={`Skills${list.length ? ` · ${list.length}` : ""}`} icon={ListTodo}>
      <div className="flex min-h-[2.5rem] flex-wrap gap-1.5">
        {list.length === 0 && <p className="text-sm text-muted">No skills yet — type them below (comma between them) and press Enter.</p>}
        {list.map((s) => (
          <span key={s} className={`${chip} bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-200`}>
            {s}
            <button type="button" aria-label={`Remove ${s}`} className="ml-1 opacity-60 hover:opacity-100" onClick={() => setList(list.filter((x) => x !== s))}><X size={11} /></button>
          </span>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input className={inputCls} value={text} placeholder="e.g. Embedded C, CAN, AUTOSAR" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(text); } }}
          onBlur={() => text.trim() && add(text)} aria-label="Add a skill" />
        <button type="button" className={`${btnSecondary} shrink-0`} onClick={() => add(text)} disabled={!text.trim()}><Plus size={14} /> Add</button>
      </div>
      {picks.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-muted">Quick add:</span>
          {picks.map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full px-2 py-0.5 text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2">+ {s}</button>
          ))}
        </div>
      )}
      {dirty && (
        <div className="mt-3 flex justify-end gap-2 border-t border-subtle pt-3">
          <button type="button" className={btnSecondary} onClick={() => setList(skills)}>Undo</button>
          <button type="button" className={btnPrimary} onClick={() => void save()} disabled={busy}><Save size={14} /> {busy ? "Saving…" : "Save skills"}</button>
        </div>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ contact */

function ContactCard({ p, toast, onSaved }: { p: Profile; toast: Toast; onSaved: (p: Profile, m?: string) => void }) {
  const [phone, setPhone] = useState(p.phone || "");
  const [mail, setMail] = useState(p.personal_email || "");
  const [loc, setLoc] = useState(p.based_location || "");
  const [busy, setBusy] = useState(false);
  useEffect(() => { setPhone(p.phone || ""); setMail(p.personal_email || ""); setLoc(p.based_location || ""); }, [p]);
  const body = useMemo(() => {
    const b: Record<string, string> = {};
    if (phone.trim() !== (p.phone || "")) b.phone = phone.trim();
    if (mail.trim().toLowerCase() !== (p.personal_email || "")) b.personal_email = mail.trim();
    if (loc.trim() !== (p.based_location || "")) b.based_location = loc.trim();
    return b;
  }, [phone, mail, loc, p]);
  const save = async () => {
    setBusy(true);
    try { const r = await crmPut<Profile>("/api/my-workspace/profile", body); onSaved(r.data, r.message); }
    catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const label = "mb-1 block text-xs font-semibold text-secondary";
  return (
    <Card title="Contact" icon={UserRound}>
      <div className="space-y-3">
        <div>
          <span className={label}>Official email</span>
          <div className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2 text-sm text-secondary">
            <Mail size={13} /> {p.official_email} <Lock size={11} className="ml-auto text-muted" aria-label="Kept by HR" />
          </div>
        </div>
        <label className="block"><span className={label}><Phone size={11} className="mr-1 inline" />Mobile</span>
          <input className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" inputMode="tel" /></label>
        <label className="block"><span className={label}><Mail size={11} className="mr-1 inline" />Personal email</span>
          <input className={inputCls} value={mail} onChange={(e) => setMail(e.target.value)} placeholder="name@gmail.com" type="email" /></label>
        <label className="block"><span className={label}><MapPin size={11} className="mr-1 inline" />Where you are based</span>
          <input className={inputCls} value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="e.g. Pune" /></label>
        {Object.keys(body).length > 0 && (
          <div className="flex justify-end">
            <button type="button" className={btnPrimary} onClick={() => void save()} disabled={busy}><Save size={14} /> {busy ? "Saving…" : "Save contact"}</button>
          </div>
        )}
      </div>
    </Card>
  );
}

/* ------------------------------------------------------- companies / education */

function RowActions({ onEdit, onDelete, name }: { onEdit: () => void; onDelete: () => void; name: string }) {
  return (
    <span className="ml-auto flex shrink-0 gap-1">
      <button type="button" className="rounded p-1 text-muted hover:bg-surface-2 hover:text-primary" onClick={onEdit} aria-label={`Edit ${name}`}><Pencil size={13} /></button>
      <button type="button" className="rounded p-1 text-muted hover:bg-rose-50 hover:text-rose-600" onClick={onDelete} aria-label={`Remove ${name}`}><Trash2 size={13} /></button>
    </span>
  );
}

function CompaniesCard({ rows, toast, onSaved }: { rows: Company[]; toast: Toast; onSaved: (p: Profile, m?: string) => void }) {
  const [edit, setEdit] = useState<Company | "new" | null>(null);
  const [del, setDel] = useState<Company | null>(null);
  const remove = async () => {
    if (!del) return;
    try { const r = await crmDelete<Profile>(`/api/my-workspace/profile/experience/${del.id}`); onSaved(r.data as Profile, r.message); }
    catch (e) { toast((e as Error).message, "err"); }
    setDel(null);
  };
  return (
    <Card title="Before Karnex" icon={Briefcase}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Where did you work before Karnex? Add each company — skip this if Karnex is your first job.</p>
      ) : (
        <ul className="divide-y divide-subtle">
          {rows.map((c) => (
            <li key={c.id} className="flex items-start gap-3 py-2">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200"><Briefcase size={14} /></span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-primary">{c.company}{c.title && <span className="font-normal text-secondary"> · {c.title}</span>}</div>
                <div className="text-xs text-muted">{[range(c.from, c.to, c.current), c.city].filter(Boolean).join(" · ")}</div>
              </div>
              <RowActions name={c.company} onEdit={() => setEdit(c)} onDelete={() => setDel(c)} />
            </li>
          ))}
        </ul>
      )}
      <button type="button" className={`${btnSecondary} mt-3`} onClick={() => setEdit("new")}><Plus size={14} /> Add a company</button>
      {edit && <CompanyDialog row={edit === "new" ? null : edit} toast={toast} onClose={() => setEdit(null)} onSaved={onSaved} />}
      {del && <ConfirmModal title={`Remove ${del.company}?`} message="It disappears from your profile and RMG's view." confirmLabel="Remove" danger
        onConfirm={() => void remove()} onClose={() => setDel(null)} />}
    </Card>
  );
}

function CompanyDialog({ row, toast, onClose, onSaved }: { row: Company | null; toast: Toast; onClose: () => void; onSaved: (p: Profile, m?: string) => void }) {
  const [company, setCompany] = useState(row?.company || "");
  const [title, setTitle] = useState(row?.title || "");
  const [city, setCity] = useState(row?.city || "");
  const [from, setFrom] = useState(row?.from || "");
  const [to, setTo] = useState(row?.to || "");
  const [current, setCurrent] = useState(!!row?.current);
  const [busy, setBusy] = useState(false);
  const problem = !company.trim() ? "Type the company name." : datesProblem(from, current ? "" : to, todayKey());
  const save = async () => {
    if (problem) return;
    setBusy(true);
    try {
      const body = { company: company.trim(), title: title.trim(), city: city.trim(), current, from: from || null, to: current ? null : (to || null) };
      const r = row ? await crmPut<Profile>(`/api/my-workspace/profile/experience/${row.id}`, body)
        : await crmPost<Profile>("/api/my-workspace/profile/experience", body);
      onSaved(r.data, r.message); onClose();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const label = "mb-1 block text-xs font-semibold text-secondary";
  return (
    <Modal title={row ? "Edit previous company" : "Add a previous company"} onClose={onClose} medium dirty>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={label}>Company *</span><input className={inputCls} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Tata Elxsi" /></label>
        <label><span className={label}>Your role</span><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Embedded Software Engineer" /></label>
        <label><span className={label}>City</span><input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bengaluru" /></label>
        <label><span className={label}>From</span><input type="date" className={inputCls} value={from} max={todayKey()} onChange={(e) => setFrom(e.target.value)} /></label>
        <label><span className={label}>To</span><input type="date" className={inputCls} value={current ? "" : to} max={todayKey()} disabled={current} onChange={(e) => setTo(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm text-secondary sm:col-span-2">
          <input type="checkbox" checked={current} onChange={(e) => setCurrent(e.target.checked)} /> I still work there
        </label>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 border-t border-subtle pt-3">
        {problem && company && <span className="mr-auto text-xs text-rose-600">{problem}</span>}
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={!!problem || busy} onClick={() => void save()}><Save size={14} /> {busy ? "Saving…" : "Save"}</button>
      </div>
    </Modal>
  );
}

function EducationCard({ rows, toast, onSaved }: { rows: Education[]; toast: Toast; onSaved: (p: Profile, m?: string) => void }) {
  const [edit, setEdit] = useState<Education | "new" | null>(null);
  const [del, setDel] = useState<Education | null>(null);
  const remove = async () => {
    if (!del) return;
    try { const r = await crmDelete<Profile>(`/api/my-workspace/profile/education/${del.id}`); onSaved(r.data as Profile, r.message); }
    catch (e) { toast((e as Error).message, "err"); }
    setDel(null);
  };
  return (
    <Card title="Education" icon={GraduationCap}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Add your degree (and diploma / 12th if you like) — RMG checks it against what customers ask for.</p>
      ) : (
        <ul className="divide-y divide-subtle">
          {rows.map((e) => (
            <li key={e.id} className="flex items-start gap-3 py-2">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200"><GraduationCap size={14} /></span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-primary">{e.course}{e.specialization && <span className="font-normal text-secondary"> ({e.specialization})</span>}</div>
                <div className="text-xs text-muted">{[e.university, e.city, range(e.start, e.end)].filter(Boolean).join(" · ")}</div>
              </div>
              <RowActions name={e.course} onEdit={() => setEdit(e)} onDelete={() => setDel(e)} />
            </li>
          ))}
        </ul>
      )}
      <button type="button" className={`${btnSecondary} mt-3`} onClick={() => setEdit("new")}><Plus size={14} /> Add education</button>
      {edit && <EducationDialog row={edit === "new" ? null : edit} toast={toast} onClose={() => setEdit(null)} onSaved={onSaved} />}
      {del && <ConfirmModal title={`Remove ${del.course}?`} message="It disappears from your profile and RMG's view." confirmLabel="Remove" danger
        onConfirm={() => void remove()} onClose={() => setDel(null)} />}
    </Card>
  );
}

const COURSE_PICKS = ["B.E.", "B.Tech", "M.Tech", "MCA", "BCA", "B.Sc", "Diploma"];

function EducationDialog({ row, toast, onClose, onSaved }: { row: Education | null; toast: Toast; onClose: () => void; onSaved: (p: Profile, m?: string) => void }) {
  const [course, setCourse] = useState(row?.course || "");
  const [spec, setSpec] = useState(row?.specialization || "");
  const [uni, setUni] = useState(row?.university || "");
  const [city, setCity] = useState(row?.city || "");
  const [start, setStart] = useState(row?.start || "");
  const [end, setEnd] = useState(row?.end || "");
  const [busy, setBusy] = useState(false);
  const problem = !course.trim() ? "Type the course or degree." : datesProblem(start, end, todayKey());
  const save = async () => {
    if (problem) return;
    setBusy(true);
    try {
      const body = { course: course.trim(), specialization: spec.trim(), university: uni.trim(), city: city.trim(), start: start || null, end: end || null };
      const r = row ? await crmPut<Profile>(`/api/my-workspace/profile/education/${row.id}`, body)
        : await crmPost<Profile>("/api/my-workspace/profile/education", body);
      onSaved(r.data, r.message); onClose();
    } catch (e) { toast((e as Error).message, "err"); } finally { setBusy(false); }
  };
  const label = "mb-1 block text-xs font-semibold text-secondary";
  return (
    <Modal title={row ? "Edit education" : "Add education"} onClose={onClose} medium dirty>
      <div className="grid gap-3 sm:grid-cols-2">
        <label><span className={label}>Course / degree *</span><input className={inputCls} value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. B.E." /></label>
        <label><span className={label}>Specialization</span><input className={inputCls} value={spec} onChange={(e) => setSpec(e.target.value)} placeholder="e.g. Electronics & Telecom" /></label>
        <div className="flex flex-wrap gap-1.5 text-[11px] sm:col-span-2">
          {COURSE_PICKS.map((c) => (
            <button key={c} type="button" onClick={() => setCourse(c)} className={`rounded-full px-2 py-0.5 ring-1 ring-inset ${course === c ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>{c}</button>
          ))}
        </div>
        <label><span className={label}>College / university</span><input className={inputCls} value={uni} onChange={(e) => setUni(e.target.value)} placeholder="e.g. Pune University" /></label>
        <label><span className={label}>City</span><input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} /></label>
        <label><span className={label}>Started</span><input type="date" className={inputCls} value={start} max={todayKey()} onChange={(e) => setStart(e.target.value)} /></label>
        <label><span className={label}>Finished</span><input type="date" className={inputCls} value={end} max={todayKey()} onChange={(e) => setEnd(e.target.value)} /></label>
      </div>
      <div className="mt-4 flex items-center justify-end gap-2 border-t border-subtle pt-3">
        {problem && course && <span className="mr-auto text-xs text-rose-600">{problem}</span>}
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="button" className={btnPrimary} disabled={!!problem || busy} onClick={() => void save()}><Save size={14} /> {busy ? "Saving…" : "Save"}</button>
      </div>
    </Modal>
  );
}
