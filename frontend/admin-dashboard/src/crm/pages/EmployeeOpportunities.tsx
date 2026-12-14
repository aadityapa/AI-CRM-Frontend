/**
 * Open positions for an employee-only login (26 Nov 2026; redesigned 11 Dec 2026 —
 * mock-up 4 "Open positions & applications").
 *
 * One page: the roles Karnex is hiring for (fit %, the skills you have ✓ and lack ×,
 * Apply with my resume), and beside them where each of your applications stands on a
 * five-step bar, and Refer a friend. Never the customer or the commercials — the
 * server sends neither (B-V2 `services/employee_portal.py`).
 *
 *  - `opportunities`            → every open role
 *  - `opportunities/:id`        → the same list, that deal's role opened
 *  - `requirements/:id`         → the same list, that position opened
 */
import { useCallback, useState } from "react";
import { Heart, MapPin, Search } from "lucide-react";
import { crmNavigate } from "../router";
import { useToast } from "../components/ui";
import { OpenPositions, type Application, type RoleFilter } from "../components/workspace/EmployeePortal";
import { fmtDateShort } from "../../lib/datetime";
import { APP_STEPS, PageTitle, Panel, appStep, useGet } from "./employee/parts";

const STATE_CHIP: Record<string, string> = {
  in_progress: "bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300",
  on_hold: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  joined: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  withdrawn: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  closed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

/** Your applications on Applied → Screening → Interview → Customer → Decision. */
export function ApplicationsPanel({ limit = 6 }: { limit?: number }) {
  const { data } = useGet<Application[]>("/api/my-workspace/applications");
  const [all, setAll] = useState(false);
  const rows = data || [];
  return (
    <Panel title="My applications" subtitle="Where each one stands">
      {data && !rows.length && <p className="text-sm text-muted">You have not applied to a position yet. Apply with one click from the list.</p>}
      {!data && <div className="h-24 animate-pulse rounded-control bg-surface-2" />}
      <ul className="space-y-4">
        {(all ? rows : rows.slice(0, limit)).map((a) => {
          const step = appStep(a.stage, a.state);
          const closed = a.state === "closed" || a.state === "withdrawn";
          return (
            <li key={a.profile_id}>
              <div className="flex items-start justify-between gap-2">
                <span className="min-w-0 text-sm font-bold text-primary">{a.title}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATE_CHIP[a.state] || STATE_CHIP.in_progress}`}>{a.stage || a.label}</span>
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1" aria-label={`Step ${step} of 5`}>
                {APP_STEPS.map((s, i) => (
                  <span key={s} title={s} className={`h-1.5 rounded-full ${i < step ? (closed ? "bg-slate-400" : "bg-brand-600") : "bg-surface-2"}`} />
                ))}
              </div>
              <div className="mt-1 text-xs text-muted">
                {a.applied_on ? `Applied ${fmtDateShort(a.applied_on)}` : "Applied"} · {a.label}
              </div>
            </li>
          );
        })}
      </ul>
      {rows.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-3 text-xs font-semibold text-brand-600 hover:underline">
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
      {rows.length > 0 && <p className="mt-3 text-xs text-muted">{APP_STEPS.join(" → ")}</p>}
    </Panel>
  );
}

/** "Refer a friend" — the counts and one button (mock-up 4). */
export function ReferCard() {
  const { meta } = useGet<unknown[]>("/api/my-workspace/referrals");
  const counts = (meta.counts || {}) as { total?: number; live?: number; joined?: number };
  return (
    <section className="rounded-card border border-fuchsia-200 bg-gradient-to-br from-fuchsia-50 to-indigo-50 p-5 shadow-raised dark:border-fuchsia-900/50 dark:from-fuchsia-950/30 dark:to-indigo-950/30">
      <h2 className="flex items-center gap-2 text-base font-bold text-primary"><Heart size={16} /> Refer a friend</h2>
      <p className="mt-1 text-sm text-secondary">Know someone for one of these roles? Send their resume — you can follow how it goes.</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex gap-6">
          <div><div className="text-2xl font-extrabold text-primary">{counts.total ?? 0}</div><div className="text-xs text-muted">referred</div></div>
          <div><div className="text-2xl font-extrabold text-primary">{counts.live ?? 0}</div><div className="text-xs text-muted">in process</div></div>
        </div>
        <button type="button" onClick={() => crmNavigate("refer-a-friend")}
          className="rounded-control bg-brand-600 px-4 py-2 text-sm font-bold text-white shadow-raised hover:bg-brand-700">Refer someone</button>
      </div>
    </section>
  );
}

export function EmployeeOpportunitiesPage({ focus }: { focus?: { requirementId?: number; opportunityId?: number } }) {
  const [toastEl, toast] = useToast();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [goodOnly, setGoodOnly] = useState(false);
  const [cities, setCities] = useState<{ city: string; n: number }[]>([]);
  const onCounts = useCallback((c: { cities: { city: string; n: number }[] }) => setCities(c.cities), []);
  const f: RoleFilter = goodOnly ? "good" : "all";
  return (
    <div className="mx-auto w-full max-w-[1920px] space-y-5">
      {toastEl}
      <PageTitle eyebrow="My career" icon={Search} accent="sky" title="Open positions"
        subtitle="Roles Karnex is hiring for right now, matched to your skills and interview scores"
        actions={(
          <>
            {cities.length > 0 && (
              <label className="inline-flex items-center gap-1.5 rounded-control border border-subtle bg-surface-1 px-2 text-sm text-secondary">
                <MapPin size={14} className="text-rose-500" />
                <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Location"
                  className="bg-transparent py-2 text-sm font-semibold text-primary outline-none">
                  <option value="">All locations</option>
                  {cities.map((c) => <option key={c.city} value={c.city}>{c.city} ({c.n})</option>)}
                </select>
              </label>
            )}
            <button type="button" aria-pressed={goodOnly} onClick={() => setGoodOnly((v) => !v)}
              className={`rounded-control px-3 py-2 text-sm font-semibold ring-1 ring-inset ${goodOnly ? "bg-emerald-600 text-white ring-emerald-600" : "bg-surface-1 text-primary ring-subtle hover:bg-surface-2"}`}>
              Good fit only
            </button>
            <label className="relative">
              <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search positions"
                className="w-44 rounded-control border border-subtle bg-surface-1 py-2 pl-8 pr-2 text-sm text-primary" />
            </label>
          </>
        )} />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <OpenPositions toast={toast} variant="list" hideFilters={{ q, f, city }} onCounts={onCounts}
          goResume={() => crmNavigate("my-profile?tab=resume")} focus={focus} />
        <div className="space-y-5">
          <ApplicationsPanel />
          <ReferCard />
        </div>
      </div>
    </div>
  );
}
