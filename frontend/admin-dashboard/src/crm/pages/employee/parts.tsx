/**
 * Shared pieces of the employee area (11 Dec 2026 redesign — "My day · My growth ·
 * My career"). Every page here reads only the caller's own data
 * (`/api/my-workspace/*`, the server's `services/employee_portal.py`).
 *
 * PURE helpers are exported for tests: `scoreBand`, `scoreWord`, `topicAverages`,
 * `appStep`, `firstName`, `karnexLine`.
 */
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { crmGet } from "../../api";
import type { InterviewRow } from "../../components/workspace/EmployeePortal";
import type { Person } from "../../components/bench/BenchParts";
import { fmtDateShort } from "../../../lib/datetime";

export type WsData = Person & { resume: { percent: number; missing: string[]; saved: boolean; updated_at: string | null } };
export type WsMeta = { linked: boolean; message?: string; today: string; back_days: number; earliest: string; is_manager?: boolean };

/** The caller's own Employees record + today (`GET /api/my-workspace`). */
export function useWorkspace() {
  const [data, setData] = useState<WsData | null>(null);
  const [meta, setMeta] = useState<WsMeta | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const r = await crmGet<WsData | null>("/api/my-workspace");
      setData(r.data);
      setMeta((r.meta || {}) as unknown as WsMeta);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { data, meta, error, load };
}

/** Any `GET` the employee pages read once. */
export function useGet<T>(url: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!url) return;
    setError("");
    try {
      const r = await crmGet<T>(url);
      setData(r.data);
      setMeta((r.meta || {}) as Record<string, unknown>);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { data, meta, error, load };
}

/* ------------------------------------------------------------------ pure */

export type Band = "strong" | "good" | "weak" | "none";

/** Green ≥ 75 · amber 60–74 · red below 60. PURE. */
export function scoreBand(v: number | null | undefined): Band {
  if (v == null || Number.isNaN(Number(v))) return "none";
  const n = Number(v);
  return n >= 75 ? "strong" : n >= 60 ? "good" : "weak";
}

export const BAND_WORD: Record<Band, string> = { strong: "Strong", good: "Good — keep going", weak: "Needs work", none: "Not scored" };
export const scoreWord = (v: number | null | undefined) => BAND_WORD[scoreBand(v)];

export const BAND_HEX: Record<Band, string> = { strong: "#16a34a", good: "#f59e0b", weak: "#dc2626", none: "#94a3b8" };
export const BAND_TEXT: Record<Band, string> = {
  strong: "text-emerald-600 dark:text-emerald-400",
  good: "text-amber-600 dark:text-amber-400",
  weak: "text-rose-600 dark:text-rose-400",
  none: "text-muted",
};
export const BAND_CHIP: Record<Band, string> = {
  strong: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300",
  good: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  weak: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300",
  none: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

/** The topic of an interview — its title without "· Internal" style suffixes. PURE. */
export function topicOf(title: string): string {
  return String(title || "Interview").split(/\s+[·|-]\s+/)[0]!.replace(/_/g, " ").trim() || "Interview";
}

/** Finished, counting interviews with a score. PURE. */
export function scoredInterviews(rows: InterviewRow[]): InterviewRow[] {
  return rows.filter((r) => r.status === "completed" && !r.voided && r.overall != null);
}

/** Average score per interview topic, best first. PURE. */
export function topicAverages(rows: InterviewRow[]): { topic: string; avg: number; n: number }[] {
  const m = new Map<string, { sum: number; n: number; label: string }>();
  for (const r of scoredInterviews(rows)) {
    const t = topicOf(r.title);
    const k = t.toLowerCase();
    const cur = m.get(k) || { sum: 0, n: 0, label: t };
    cur.sum += Number(r.overall); cur.n += 1;
    m.set(k, cur);
  }
  return [...m.values()].map((v) => ({ topic: v.label, avg: Math.round((v.sum / v.n) * 10) / 10, n: v.n }))
    .sort((a, b) => b.avg - a.avg || a.topic.localeCompare(b.topic));
}

/** Where an application stands on Applied → Screening → Interview → Customer → Decision. PURE. */
export const APP_STEPS = ["Applied", "Screening", "Interview", "Customer", "Decision"] as const;
/** How many of the five steps are filled (1–5). PURE. */
export function appStep(stage: string | null | undefined, state: string): number {
  if (state === "joined" || state === "closed" || state === "withdrawn") return 5;
  const s = String(stage || "").toLowerCase();
  if (/shortlist|hr|onboard|join/.test(s)) return 5;
  if (/customer/.test(s)) return 4;
  if (/technical interview|sales/.test(s)) return 3;
  if (/screening/.test(s)) return 2;
  return 1;
}

export function firstName(name: string): string {
  return (name || "").trim().split(/\s+/)[0] || name || "there";
}

/** "with Karnex since Jan 2026 (trainee) · full-time from 27 Jul 2026". PURE. */
export function karnexLine(p: Pick<Person, "karnex_start" | "trainee_joined_date" | "date_of_joining">): string {
  const since = p.karnex_start || p.trainee_joined_date || p.date_of_joining;
  if (!since) return "";
  const traineeFirst = !!(p.trainee_joined_date && p.date_of_joining && p.trainee_joined_date < p.date_of_joining);
  const month = new Date(`${since}T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return traineeFirst
    ? `with Karnex since ${month} (trainee) · full-time from ${fmtDateShort(p.date_of_joining)}`
    : `with Karnex since ${month}`;
}

export function initials(name: string): string {
  return (name || "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
}

/* ------------------------------------------------------------------ visual */

/** A progress ring with the value inside. */
export function Ring({ pct, size = 64, stroke = 7, color = "#2563eb", track = "rgba(148,163,184,.25)", label, labelClass = "" }: {
  pct: number | null | undefined; size?: number; stroke?: number; color?: string; track?: string; label?: ReactNode; labelClass?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, Number(pct) || 0));
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: "stroke-dashoffset .6s ease" }} />
      </svg>
      <span className={`absolute font-extrabold ${labelClass || (size >= 72 ? "text-lg" : "text-xs")}`}>{label ?? `${Math.round(v)}%`}</span>
    </span>
  );
}

/** A fit / score ring coloured by its band. */
export function ScoreRing({ value, size = 72 }: { value: number | null | undefined; size?: number }) {
  const b = scoreBand(value);
  return <Ring pct={value ?? 0} size={size} stroke={size >= 64 ? 7 : 5} color={BAND_HEX[b]}
    label={value == null ? "—" : `${Math.round(Number(value))}%`} labelClass={`${size >= 64 ? "text-base" : "text-[11px]"} text-primary`} />;
}

/* ---------------------------------------------------------------- redesign (13 Dec 2026)
 * The "dynamic" employee look: a gradient hero on every page, pill tabs, soft cards
 * and stat tiles with a gradient icon. Visual only — every prop that existed before
 * keeps its meaning, the new ones are optional.
 */

export type HeroAccent = "indigo" | "teal" | "rose" | "violet" | "amber" | "sky" | "emerald";

/** One gradient per page family; explicit hex so day and night both read it. */
export const HERO_BG: Record<HeroAccent, string> = {
  indigo: "linear-gradient(120deg,#1e1b4b 0%,#4338ca 38%,#7c3aed 68%,#0891b2 100%)",
  teal: "linear-gradient(120deg,#042f2e 0%,#0f766e 40%,#0891b2 72%,#4f46e5 100%)",
  rose: "linear-gradient(120deg,#4a044e 0%,#9d174d 35%,#7c3aed 70%,#2563eb 100%)",
  violet: "linear-gradient(120deg,#2e1065 0%,#6d28d9 45%,#a21caf 78%,#e11d48 100%)",
  amber: "linear-gradient(120deg,#431407 0%,#c2410c 40%,#db2777 75%,#7c3aed 100%)",
  sky: "linear-gradient(120deg,#0c4a6e 0%,#0369a1 40%,#4f46e5 75%,#7c3aed 100%)",
  emerald: "linear-gradient(120deg,#022c22 0%,#047857 40%,#0d9488 70%,#2563eb 100%)",
};

/** The orbit lines and glow drawn on every hero (decoration only). */
export function HeroOrbit() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1200 260">
      <defs>
        <radialGradient id="empHeroGlow" cx="0.85" cy="0.2" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity=".22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1200" height="260" fill="url(#empHeroGlow)" />
      <ellipse cx="1060" cy="300" rx="330" ry="210" fill="none" stroke="#fff" strokeOpacity=".14" />
      <ellipse cx="1060" cy="300" rx="230" ry="150" fill="none" stroke="#fff" strokeOpacity=".1" />
      <path d="M690 260 C 820 120, 960 40, 1200 20" fill="none" stroke="#fff" strokeOpacity=".16" strokeDasharray="3 7" />
      <circle cx="905" cy="96" r="4" fill="#67e8f9" className="emp-hero-dot" />
    </svg>
  );
}

/** A glass figure inside a hero (label · big value · sub line). */
export function HeroStat({ label, value, sub }: { label: ReactNode; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-[8.5rem] rounded-2xl bg-[#fff]/10 px-4 py-3 ring-1 ring-inset ring-[#fff]/20 backdrop-blur-sm">
      <div className="text-xs font-semibold text-[#fff]/75">{label}</div>
      <div className="mt-0.5 text-2xl font-extrabold leading-tight text-[#fff]">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-[#fff]/75">{sub}</div>}
    </div>
  );
}

/** The page hero every employee page opens with (mock-ups of 11 Dec 2026, redesign). */
export function PageTitle({ title, subtitle, actions, eyebrow, accent = "indigo", stats, icon: Icon }: {
  title: ReactNode; subtitle?: ReactNode; actions?: ReactNode;
  /** Small caps line above the title, e.g. "My growth". */
  eyebrow?: string;
  accent?: HeroAccent;
  /** Glass figures on the right (`HeroStat`s). */
  stats?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <section className="emp-hero relative overflow-hidden rounded-[22px] px-5 py-6 text-[#fff] shadow-[0_22px_50px_-26px_rgba(67,56,202,.7)] sm:px-8 sm:py-7"
      style={{ background: HERO_BG[accent] }}>
      <HeroOrbit />
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div className="min-w-0 max-w-3xl">
          {eyebrow && (
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#fff]/70">
              {Icon && <Icon size={13} aria-hidden />}{eyebrow}
            </div>
          )}
          <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-[2rem]">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-[#fff]/80 sm:text-[15px]">{subtitle}</p>}
          {actions && <div className="emp-hero-actions mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {stats && <div className="flex flex-wrap gap-3">{stats}</div>}
      </div>
    </section>
  );
}

/** A card with a title row (the mock-ups' panels). */
export function Panel({ title, subtitle, action, children, className = "" }: {
  title?: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={`emp-card rounded-2xl border border-subtle bg-surface-1 p-5 shadow-raised transition-shadow duration-200 hover:shadow-overlay ${className}`}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-base font-extrabold tracking-tight text-primary">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Pill tabs (redesign) — same props as before, `icon` optional per tab. */
export function UnderTabs<K extends string>({ tabs, value, onChange }: {
  tabs: { key: K; label: string; icon?: LucideIcon }[]; value: K; onChange: (k: K) => void;
}) {
  return (
    <div className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border border-subtle bg-surface-1 p-1 shadow-raised" role="tablist">
      {tabs.map((t) => {
        const on = value === t.key;
        const I = t.icon;
        return (
          <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.key)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 ${
              on ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-[#fff] shadow-[0_8px_18px_-8px_rgba(99,102,241,.8)]"
                : "text-secondary hover:bg-surface-2 hover:text-primary"}`}>
            {I && <I size={15} aria-hidden />}{t.label}
          </button>
        );
      })}
    </div>
  );
}

export const STAT_ICON_BG = {
  indigo: "linear-gradient(135deg,#6366f1,#8b5cf6)",
  emerald: "linear-gradient(135deg,#10b981,#22d3ee)",
  amber: "linear-gradient(135deg,#f59e0b,#f43f5e)",
  sky: "linear-gradient(135deg,#0ea5e9,#22d3ee)",
  rose: "linear-gradient(135deg,#ec4899,#8b5cf6)",
} as const;

/** A label + big figure tile; `icon` adds the gradient icon tile. */
export function Stat({ label, value, sub, tone = "text-primary", icon: Icon, iconBg = "indigo" }: {
  label: string; value: ReactNode; sub?: ReactNode; tone?: string; icon?: LucideIcon; iconBg?: keyof typeof STAT_ICON_BG;
}) {
  return (
    <div className="emp-card relative overflow-hidden rounded-2xl border border-subtle bg-surface-1 p-4 shadow-raised transition-transform duration-200 hover:-translate-y-0.5">
      <div className="flex items-center gap-2.5">
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-sm" style={{ background: STAT_ICON_BG[iconBg] }}>
            <Icon size={17} aria-hidden />
          </span>
        )}
        <div className="text-[11px] font-bold uppercase tracking-wider text-muted">{label}</div>
      </div>
      <div className={`mt-2 text-[1.7rem] font-extrabold leading-tight tracking-tight ${tone}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

/** Not linked to an Employees record yet. */
export function NotLinked({ message }: { message?: string }) {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-card border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-100">
      <h2 className="mb-2 text-base font-bold">Your page is not ready yet</h2>
      <p>{message || "Your login is not linked to an Employees record. Ask HR / Admin to add you to Employees with this login's email."}</p>
    </div>
  );
}

export const LoadingBlock = () => <div className="h-40 animate-pulse rounded-2xl bg-surface-2" aria-busy="true" />;
