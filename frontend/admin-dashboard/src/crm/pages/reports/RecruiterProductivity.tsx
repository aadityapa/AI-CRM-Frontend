/** Reports ▸ Recruiter Productivity (rewritten 7 Oct 2026; two views 18 Dec 2026).
 *
 * The page a TA's numbers are shown on in a meeting, so every figure comes
 * from `GET /api/reports/recruiter-productivity` with its definition
 * (`meta.columns[].hint`); nothing is computed here beyond sums and ratios of
 * those figures.
 *
 * 18 Dec 2026 — two views of the SAME rows (`?sub=graph|table`):
 *  • Graph view — the team's flow Applied → Sent to RMG → … → Joined, "worth a
 *    look" notes, a ranked comparison on any column, and a card per recruiter.
 *    Clicking a recruiter anywhere focuses the whole page on that person.
 *  • Table view — the full table: search, click a header to sort, a shaded bar
 *    behind every figure, totals, and how each column is counted.
 * 18 Dec 2026 (later) — redesigned for RMG / GM (same rows, same figures): a gradient
 * header with the period, the view switch and the headline numbers; a funnel; a
 * podium leaderboard; "worth a look" cards; richer recruiter cards; a heat-map table.
 * Window presets + From / To; the server returns the window it used and the
 * working days (Mon–Fri) the pace divides by. CSV = the same URL + format=csv.
 */
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowDown, ArrowUp, BarChart3, CalendarRange, ChevronsUpDown, Crown, Download, Filter, Info, Lightbulb, Search,
  Sparkles, Table2, Trophy, TrendingUp, UserRound, Users, X,
} from "lucide-react";

import { authFetch } from "../../../api/client";
import { crmGet, qs } from "../../api";
import { toDateKey } from "../../lib/calendarDates";
import { usePageTab } from "../../lib/pageState";
import { CONTROL } from "../../components/controlTower";
import { ErrorBox, useToast } from "../../components/ui";

export type ProductivityRow = {
  user_id: number;
  name: string;
  username: string;
  is_ta: boolean;
  candidates_added: number;
  applied: number;
  opening_emails: number;
  sent_for_screening: number;
  rmg_shortlisted: number;
  interviews_scheduled: number;
  submitted_to_sales: number;
  to_customer: number;
  selected: number;
  joined: number;
  rejected: number;
  days_active: number;
  per_day_avg: number;
};
type Group = "sourcing" | "pipeline" | "outcome" | "pace";
type Column = { key: string; label: string; group: Group; hint: string };

export type ProductivityMeta = {
  window: { from: string; to: string; explicit_from: boolean };
  working_days: number;
  columns: Column[];
};

const GROUPS: { key: Group; label: string; who: string; cls: string; bar: string }[] = [
  { key: "sourcing", label: "Sourcing", who: "what the recruiter did", cls: "bg-sky-50 text-sky-800 dark:bg-sky-950 dark:text-sky-200", bar: "#0ea5e9" },
  { key: "pipeline", label: "Progress", who: "how far their candidates went", cls: "bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-200", bar: "#a855f7" },
  { key: "outcome", label: "Outcome", who: "how it ended", cls: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200", bar: "#10b981" },
  { key: "pace", label: "Pace", who: "how steady the work is", cls: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200", bar: "#f59e0b" },
];
const GROUP_BAR: Record<string, string> = Object.fromEntries(GROUPS.map((g) => [g.key, g.bar]));

/** Used when the server sends no column list (older server). */
const FALLBACK_LABELS: Record<string, string> = {
  candidates_added: "New candidates", applied: "Applied to positions", opening_emails: "Opening emails",
  sent_for_screening: "Sent to RMG", rmg_shortlisted: "RMG shortlisted", interviews_scheduled: "Interviews booked",
  submitted_to_sales: "Sent to Sales", to_customer: "Sent to customer", selected: "Customer selected",
  joined: "Joined", rejected: "Rejected / withdrawn", days_active: "Days worked", per_day_avg: "Applied per day",
};

/** The candidate's road, in order — the flow chart and the cards read it. */
export const FLOW_STEPS = [
  "applied", "sent_for_screening", "rmg_shortlisted", "interviews_scheduled", "submitted_to_sales", "to_customer", "selected", "joined",
] as const;
const FLOW_COLORS = ["#2563eb", "#0ea5e9", "#06b6d4", "#8b5cf6", "#a855f7", "#d946ef", "#f59e0b", "#10b981"];
const COUNT_KEYS = [
  "candidates_added", "applied", "opening_emails", "sent_for_screening", "rmg_shortlisted", "interviews_scheduled",
  "submitted_to_sales", "to_customer", "selected", "joined", "rejected",
] as const;

type Preset = "today" | "yesterday" | "month" | "last_month" | "quarter" | "90d" | "all";
const PRESETS: { key: Preset; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "month", label: "This month" },
  { key: "last_month", label: "Last month" },
  { key: "quarter", label: "This quarter" },
  { key: "90d", label: "Last 90 days" },
  { key: "all", label: "All time" },
];

/** PURE — the From / To a preset means, as date keys (local calendar). */
export function presetRange(key: Preset, today = new Date()): { from: string; to: string } {
  const y = today.getFullYear();
  const m = today.getMonth();
  const t = toDateKey(today);
  if (key === "today") return { from: t, to: t };
  if (key === "yesterday") {
    const d = toDateKey(new Date(y, m, today.getDate() - 1));
    return { from: d, to: d };
  }
  if (key === "month") return { from: toDateKey(new Date(y, m, 1)), to: t };
  if (key === "last_month") return { from: toDateKey(new Date(y, m - 1, 1)), to: toDateKey(new Date(y, m, 0)) };
  if (key === "quarter") {
    // Indian FY quarters: Apr–Jun · Jul–Sep · Oct–Dec · Jan–Mar.
    const qStart = m - ((m - 3 + 12) % 3);
    return { from: toDateKey(new Date(y, qStart, 1)), to: t };
  }
  if (key === "90d") {
    const d = new Date(today);
    d.setDate(d.getDate() - 89);
    return { from: toDateKey(d), to: t };
  }
  return { from: "", to: "" };
}

type Figures = Record<string, number>;
const val = (r: unknown, k: string) => Number((r as Figures)[k] || 0);

/** PURE — a recruiter with nothing at all in the window (test logins, people on leave). */
export function isIdle(r: ProductivityRow): boolean {
  return COUNT_KEYS.every((k) => !val(r, k)) && !val(r, "days_active");
}

/** PURE — a ÷ b as a whole percentage; null when there is nothing to divide by. */
export function rate(a: number, b: number): number | null {
  return b > 0 ? Math.round((a / b) * 100) : null;
}

/** PURE — Σ of every count column over the rows; the pace is re-derived from the total. */
export function sumRows(rows: ProductivityRow[], workingDays: number): Figures {
  const t: Figures = {};
  for (const k of COUNT_KEYS) t[k] = rows.reduce((s, r) => s + val(r, k), 0);
  t.days_active = rows.reduce((m, r) => Math.max(m, val(r, "days_active")), 0);
  t.per_day_avg = Math.round((t.applied / Math.max(workingDays, 1)) * 100) / 100;
  return t;
}

/** PURE — the flow's steps with each one's share of "Applied to positions". */
export function flowOf(f: Figures, label: (k: string) => string) {
  const top = Math.max(...FLOW_STEPS.map((k) => val(f, k)), 1);
  return FLOW_STEPS.map((k, i) => ({
    key: k, label: label(k), value: val(f, k), color: FLOW_COLORS[i],
    width: Math.round((val(f, k) / top) * 100), ofApplied: rate(val(f, k), val(f, "applied")),
  }));
}

/** PURE — rows ordered by a column (name A→Z; figures high→low by default). */
export function sortRows(rows: ProductivityRow[], key: string, dir: "asc" | "desc"): ProductivityRow[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) =>
    key === "name" ? sign * a.name.localeCompare(b.name) : sign * (val(a, key) - val(b, key)) || a.name.localeCompare(b.name));
}

export type Note = { tone: "good" | "warn" | "info"; text: string; userId?: number };
/** PURE — plain-words points for the meeting, from the rows alone. */
export function notesFor(rows: ProductivityRow[], idle: ProductivityRow[]): Note[] {
  const out: Note[] = [];
  const active = rows.filter((r) => !isIdle(r));
  if (!active.length) return [{ tone: "info", text: "Nobody has any recorded work in this window." }];
  const top = [...active].sort((a, b) => b.applied - a.applied)[0];
  if (top.applied > 0) out.push({ tone: "good", userId: top.user_id, text: `${top.name} applied the most candidates to positions: ${top.applied}.` });
  const screened = active.filter((r) => r.sent_for_screening >= 5);
  if (screened.length) {
    const best = [...screened].sort((a, b) => (rate(b.rmg_shortlisted, b.sent_for_screening) || 0) - (rate(a.rmg_shortlisted, a.sent_for_screening) || 0))[0];
    out.push({ tone: "good", userId: best.user_id, text: `${best.name} has the best RMG shortlist rate: ${best.rmg_shortlisted} of ${best.sent_for_screening} sent (${rate(best.rmg_shortlisted, best.sent_for_screening)}%).` });
  }
  for (const r of active) {
    const waiting = r.applied - r.sent_for_screening - r.rejected;
    if (r.applied >= 20 && (rate(r.sent_for_screening, r.applied) || 0) < 15) {
      out.push({ tone: "warn", userId: r.user_id, text: `${r.name} applied ${r.applied} but sent only ${r.sent_for_screening} to RMG${waiting > 0 ? ` — about ${waiting} are still with TA at Sourcing` : ""}.` });
    }
    if (r.applied >= 20 && (rate(r.rejected, r.applied) || 0) >= 60) {
      out.push({ tone: "warn", userId: r.user_id, text: `${r.name}: ${r.rejected} rejected / withdrawn against ${r.applied} applied (${rate(r.rejected, r.applied)}%) — check the quality of sourcing.` });
    }
    if (r.sent_for_screening >= 5 && r.rmg_shortlisted === 0) {
      out.push({ tone: "warn", userId: r.user_id, text: `${r.name} sent ${r.sent_for_screening} to RMG and none is shortlisted yet.` });
    }
  }
  const joined = active.reduce((s, r) => s + r.joined, 0);
  if (joined > 0) out.push({ tone: "good", text: `${joined} candidate${joined === 1 ? "" : "s"} joined in this window.` });
  if (idle.length) out.push({ tone: "info", text: `No work recorded for ${idle.map((r) => r.name).join(", ")}.` });
  return out.slice(0, 7);
}

const fmtDay = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const num = (n: number) => n.toLocaleString("en-IN");
const show = (k: string, v: number) => (k === "per_day_avg" ? v.toFixed(2) : num(v));
const pctText = (p: number | null) => (p == null ? "—" : `${p}%`);
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

type ViewKey = "graph" | "table";

/* ------------------------------------------------------------------ look
 * 18 Dec 2026 (later) — redesigned for RMG / GM: one gradient header that carries
 * the period, the view switch and the headline numbers; a real funnel; a podium
 * leaderboard; richer recruiter cards; a heat-map table. Colours are explicit hex
 * (the same in day and night) — `violet` is navy in this project, so purple. */
const HERO_BG = "linear-gradient(118deg,#1e1b4b 0%,#4338ca 36%,#7e22ce 70%,#be185d 100%)";
const AVATARS = [
  "linear-gradient(135deg,#6366f1,#a855f7)", "linear-gradient(135deg,#0ea5e9,#6366f1)", "linear-gradient(135deg,#10b981,#0d9488)",
  "linear-gradient(135deg,#f59e0b,#ea580c)", "linear-gradient(135deg,#f43f5e,#c026d3)", "linear-gradient(135deg,#06b6d4,#2563eb)",
];
const avatarBg = (id: number) => AVATARS[Math.abs(id) % AVATARS.length];
const MEDALS = [
  { word: "1st", color: "#f59e0b", bg: "linear-gradient(180deg,#fde68a,#f59e0b)", height: 92 },
  { word: "2nd", color: "#94a3b8", bg: "linear-gradient(180deg,#e2e8f0,#94a3b8)", height: 64 },
  { word: "3rd", color: "#c2703d", bg: "linear-gradient(180deg,#fed7aa,#c2703d)", height: 44 },
];
/** "#0ea5e9" + 0.3 → "rgba(14,165,233,0.3)". PURE. */
export function tint(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, alpha))})`;
}
const GLASS = "rgba(255,255,255,0.12)";
const GLASS_LINE = "rgba(255,255,255,0.22)";

function Avatar({ name, id, size = 40, ring }: { name: string; id: number; size?: number; ring?: string }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full font-bold text-[#fff] shadow-raised"
      style={{ width: size, height: size, background: avatarBg(id), fontSize: Math.round(size * 0.36), boxShadow: ring ? `0 0 0 3px ${ring}` : undefined }} aria-hidden>
      {initials(name)}
    </span>
  );
}

/** A small donut: the share drawn as an arc, the figure in the middle. */
function Ring({ value, color, size = 54, caption, sub }: { value: number | null; color: string; size?: number; caption: string; sub: string }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const share = Math.max(0, Math.min(100, value ?? 0)) / 100;
  return (
    <div className="flex flex-col items-center gap-1 text-center" title={`${caption}: ${pctText(value)} ${sub}`}>
      <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} stroke={tint(color, 0.16)} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={6} stroke={color} strokeLinecap="round"
            strokeDasharray={`${c * share} ${c}`} className="transition-[stroke-dasharray] duration-panel" />
        </svg>
        <span className="absolute text-xs font-extrabold tabular-nums text-primary">{pctText(value)}</span>
      </span>
      <span className="text-[11px] font-semibold leading-tight text-secondary">{caption}</span>
      <span className="-mt-1 text-[10px] text-muted">{sub}</span>
    </div>
  );
}

function Card({ icon: Icon, accent, title, hint, action, children, className = "" }: {
  icon: typeof Trophy; accent: string; title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised ${className}`}>
      <header className="flex flex-wrap items-center gap-3 border-b border-subtle px-5 py-3.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-raised" style={{ background: accent }}>
          <Icon size={18} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-bold text-primary">{title}</h3>
          {hint && <p className="text-xs leading-snug text-muted">{hint}</p>}
        </div>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function RecruiterProductivity() {
  const [toast, showToast] = useToast();
  const [view, setView] = usePageTab<ViewKey>("sub", "graph", ["graph", "table"]);
  const [preset, setPreset] = useState<Preset | null>("month");
  const [range, setRange] = useState(() => presetRange("month"));
  const [rows, setRows] = useState<ProductivityRow[]>([]);
  const [meta, setMeta] = useState<ProductivityMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [tick, setTick] = useState(0);
  const [onlyTa, setOnlyTa] = useState(true);
  const [hideIdle, setHideIdle] = useState(true);
  const [focusId, setFocusId] = useState<number | null>(null);
  const [metric, setMetric] = useState("applied");
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "applied", dir: "desc" });
  const [search, setSearch] = useState("");

  const url = `/api/reports/recruiter-productivity${qs({ from: range.from, to: range.to })}`;

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    crmGet<ProductivityRow[]>(url)
      .then((r) => {
        if (!alive) return;
        setRows(r.data || []);
        setMeta((r.meta as unknown as ProductivityMeta) || null);
        setLoading(false);
      })
      .catch((e) => {
        if (!alive) return;
        setRows([]);
        setError(e?.message || "Failed to load the report");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [url, tick]);

  const pick = (key: Preset) => {
    setPreset(key);
    setRange(presetRange(key));
  };
  const setFrom = (v: string) => { setPreset(null); setRange((r) => ({ ...r, from: v })); };
  const setTo = (v: string) => { setPreset(null); setRange((r) => ({ ...r, to: v })); };

  const columns = useMemo<Column[]>(() => meta?.columns || [], [meta]);
  const ordered = useMemo(() => GROUPS.flatMap((g) => columns.filter((c) => c.group === g.key)), [columns]);
  const label = useMemo(() => {
    const m = Object.fromEntries(columns.map((c) => [c.key, c.label]));
    return (k: string) => m[k] || FALLBACK_LABELS[k] || k;
  }, [columns]);
  const hint = useMemo(() => {
    const m = Object.fromEntries(columns.map((c) => [c.key, c.hint]));
    return (k: string) => m[k] || "";
  }, [columns]);

  const team = useMemo(() => (onlyTa ? rows.filter((r) => r.is_ta) : rows), [rows, onlyTa]);
  const idle = useMemo(() => team.filter(isIdle), [team]);
  const shown = useMemo(() => (hideIdle ? team.filter((r) => !isIdle(r)) : team), [team, hideIdle]);
  const workingDays = meta?.working_days || 1;
  const totals = useMemo(() => sumRows(shown, workingDays), [shown, workingDays]);
  const focus = useMemo(() => shown.find((r) => r.user_id === focusId) || null, [shown, focusId]);
  const toggleFocus = (id: number) => setFocusId((cur) => (cur === id ? null : id));
  const notes = useMemo(() => notesFor(shown, idle), [shown, idle]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await authFetch(`${url}${url.includes("?") ? "&" : "?"}format=csv`);
      if (!res.ok) throw new Error(`Export failed (${res.status})`);
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `recruiter-productivity-${range.from || "all"}-to-${range.to || toDateKey(new Date())}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      showToast("CSV downloaded");
    } catch (e: any) {
      showToast(e?.message || "Export failed", "err");
    } finally {
      setExporting(false);
    }
  };

  const windowLabel = meta
    ? `${meta.window.from === meta.window.to ? fmtDay(meta.window.from) : `${fmtDay(meta.window.from)} – ${fmtDay(meta.window.to)}`} · ${meta.working_days} working day${meta.working_days === 1 ? "" : "s"}`
    : "";
  const tileMetric = (k: string) => () => { setMetric(k); setSort({ key: k, dir: "desc" }); };
  const figures: Figures = focus ? (focus as unknown as Figures) : totals;
  const heroStats: { key: string; sub: string }[] = [
    { key: "applied", sub: "candidates put on positions" },
    { key: "sent_for_screening", sub: `${pctText(rate(val(figures, "sent_for_screening"), val(figures, "applied")))} of applied` },
    { key: "rmg_shortlisted", sub: `${pctText(rate(val(figures, "rmg_shortlisted"), val(figures, "sent_for_screening")))} of those sent to RMG` },
    { key: "interviews_scheduled", sub: "AI L1 · technical · HR · slot invites" },
    { key: "joined", sub: `${num(val(figures, "selected"))} customer selected · ${num(val(figures, "rejected"))} rejected` },
  ];
  const dateCls = "h-8 rounded-full px-3 text-xs font-semibold text-[#fff] outline-none [color-scheme:dark]";

  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      {/* ---- header: period, view, headline numbers ---- */}
      <section className="relative overflow-hidden rounded-2xl p-5 text-[#fff] shadow-overlay sm:p-6" style={{ background: HERO_BG }}>
        <span className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full" style={{ background: "rgba(255,255,255,0.08)" }} aria-hidden />
        <span className="pointer-events-none absolute -bottom-28 left-1/3 h-56 w-56 rounded-full" style={{ background: "rgba(255,255,255,0.06)" }} aria-hidden />
        <div className="relative flex flex-wrap items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }}>
            <TrendingUp size={24} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold tracking-tight sm:text-2xl">{focus ? focus.name : "Recruiter productivity"}</h2>
            <p className="text-sm" style={{ color: "#e0e7ff" }}>
              {focus ? "One recruiter · " : ""}{windowLabel || "Loading…"}{meta && !meta.window.explicit_from && " · from the first recorded activity"}
            </p>
          </div>
          <div className="inline-flex rounded-full p-1" style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }} role="tablist" aria-label="View">
            {([["graph", "Graph view", BarChart3], ["table", "Table view", Table2]] as const).map(([k, l, Icon]) => (
              <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold transition-colors"
                style={view === k ? { background: "#fff", color: "#3730a3" } : { color: "#fff" }}>
                <Icon size={15} aria-hidden /> {l}
              </button>
            ))}
          </div>
          <button type="button" onClick={exportCsv} disabled={exporting || loading}
            className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-opacity disabled:opacity-60"
            style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}`, color: "#fff" }}>
            <Download size={15} aria-hidden /> {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "#c7d2fe" }}>
            <CalendarRange className="h-3.5 w-3.5" aria-hidden /> Period
          </span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Period presets">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" aria-pressed={preset === p.key} onClick={() => pick(p.key)}
                className="rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors"
                style={preset === p.key ? { background: "#fff", color: "#3730a3" } : { background: GLASS, color: "#fff", boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }}>
                {p.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: "#c7d2fe" }}>
            From
            <input type="date" className={dateCls} style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }} value={range.from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          </label>
          <label className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: "#c7d2fe" }}>
            To
            <input type="date" className={dateCls} style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }} value={range.to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          </label>
        </div>

        {/* headline numbers — the team, or the recruiter in focus */}
        <div className="relative mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="rounded-2xl p-4" style={{ background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }}>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: "#c7d2fe" }}>
              <Users size={13} aria-hidden /> {focus ? "Recruiter" : "Recruiters"}
            </div>
            <div className="mt-1 text-3xl font-extrabold tabular-nums">{loading ? "…" : focus ? initials(focus.name) : num(shown.length)}</div>
            <div className="mt-0.5 text-xs" style={{ color: "#e0e7ff" }}>
              {focus ? `${focus.days_active} day${focus.days_active === 1 ? "" : "s"} worked` : `with work in this period${idle.length && hideIdle ? ` · ${idle.length} without` : ""}`}
            </div>
          </div>
          {heroStats.map((s, i) => {
            const on = metric === s.key;
            return (
              <button key={s.key} type="button" onClick={tileMetric(s.key)} aria-pressed={on} title={hint(s.key)}
                className="rounded-2xl p-4 text-left transition-transform duration-micro hover:-translate-y-0.5"
                style={on ? { background: "#fff", color: "#1e1b4b", boxShadow: "0 10px 30px rgba(0,0,0,0.25)" } : { background: GLASS, boxShadow: `inset 0 0 0 1px ${GLASS_LINE}` }}>
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: on ? "#4f46e5" : "#c7d2fe" }}>
                  <span className="h-2 w-2 rounded-full" style={{ background: FLOW_COLORS[[0, 1, 2, 3, 7][i]] }} aria-hidden />
                  <span className="truncate">{label(s.key)}</span>
                </div>
                <div className="mt-1 text-3xl font-extrabold tabular-nums">{loading ? "…" : num(val(figures, s.key))}</div>
                <div className="mt-0.5 truncate text-xs" style={{ color: on ? "#475569" : "#e0e7ff" }}>{s.sub}</div>
              </button>
            );
          })}
        </div>

        <div className="relative mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold" style={{ color: "#e0e7ff" }}>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input type="checkbox" checked={onlyTa} onChange={(e) => setOnlyTa(e.target.checked)} className="h-3.5 w-3.5 accent-[#fff]" />
            TA team only
          </label>
          <label className="flex cursor-pointer items-center gap-1.5" title="Test logins and people with nothing recorded in this period">
            <input type="checkbox" checked={hideIdle} onChange={(e) => setHideIdle(e.target.checked)} className="h-3.5 w-3.5 accent-[#fff]" />
            Hide people with no work{idle.length ? ` (${idle.length})` : ""}
          </label>
          {focus && (
            <button type="button" onClick={() => setFocusId(null)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold" style={{ background: "#fff", color: "#3730a3" }}>
              <UserRound size={13} aria-hidden /> Looking at {focus.name} · back to the team <X size={13} aria-hidden />
            </button>
          )}
          <span className="ml-auto hidden sm:inline" style={{ color: "#c7d2fe" }}>Click a number to compare recruiters on it</span>
        </div>
      </section>

      {error ? (
        <ErrorBox error={error} onRetry={() => setTick((t) => t + 1)} />
      ) : loading ? (
        <div className="grid gap-5 xl:grid-cols-2" aria-busy="true" aria-label="Loading">
          {[0, 1].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl border border-subtle bg-surface-2" />)}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-subtle bg-surface-1 p-10 text-center shadow-raised">
          <Users className="mx-auto h-10 w-10 text-muted" aria-hidden />
          <p className="mt-3 text-base font-bold text-primary">No recruiter work in this period</p>
          <p className="mt-1 text-sm text-muted">Try a longer period above.{idle.length > 0 && hideIdle && <> Or <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setHideIdle(false)}>show the {idle.length} without work</button>.</>}</p>
        </div>
      ) : view === "graph" ? (
        <GraphView shown={shown} totals={totals} focus={focus} onFocus={toggleFocus} notes={notes} label={label} hint={hint}
          ordered={ordered} metric={metric} setMetric={setMetric} openTable={(id) => { setFocusId(id); setView("table"); }} />
      ) : (
        <TableView shown={shown} totals={totals} ordered={ordered} columns={columns} focusId={focusId} onFocus={toggleFocus}
          sort={sort} setSort={setSort} search={search} setSearch={setSearch} />
      )}
      {toast}
    </div>
  );
}

/* ------------------------------------------------------------------ graph view */

function GraphView({ shown, totals, focus, onFocus, notes, label, hint, ordered, metric, setMetric, openTable }: {
  shown: ProductivityRow[]; totals: Figures; focus: ProductivityRow | null; onFocus: (id: number) => void; notes: Note[];
  label: (k: string) => string; hint: (k: string) => string; ordered: Column[]; metric: string; setMetric: (k: string) => void;
  openTable: (id: number) => void;
}) {
  const figures: Figures = focus ? (focus as unknown as Figures) : totals;
  const flow = flowOf(figures, label);
  const teamFlow = flowOf(totals, label);
  const ranked = sortRows(shown, metric, "desc");
  const top = Math.max(...ranked.map((r) => val(r, metric)), 1);
  const teamTotal = metric === "per_day_avg" || metric === "days_active" ? 0 : val(totals, metric);
  const metricGroup = ordered.find((c) => c.key === metric)?.group || "sourcing";
  const pickable = ordered.length ? ordered : Object.keys(FALLBACK_LABELS).map((k) => ({ key: k, label: label(k), group: "sourcing" as Group, hint: "" }));
  const podium = ranked.filter((r) => val(r, metric) > 0).slice(0, 3);
  // 2nd · 1st · 3rd, the way a podium stands.
  const stand = podium.length >= 2 ? [podium[1], podium[0], podium[2]].filter(Boolean) : [];

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        {/* ---- the funnel ---- */}
        <Card icon={Filter} accent="linear-gradient(135deg,#2563eb,#06b6d4)"
          title={focus ? `${focus.name} — from applied to joined` : "The team — from applied to joined"}
          hint="What happened in this period, step by step. The % is against Applied to positions.">
          <ol className="space-y-1.5">
            {flow.map((s, i) => {
              const on = metric === s.key;
              return (
                <li key={s.key}>
                  <button type="button" onClick={() => setMetric(s.key)} title={hint(s.key)} aria-pressed={on}
                    className={`grid w-full grid-cols-[minmax(0,10.5rem)_minmax(0,1fr)_4.75rem] items-center gap-3 rounded-xl px-2 py-1 text-left transition-colors ${on ? "bg-surface-2 ring-1 ring-inset ring-subtle" : "hover:bg-surface-2"}`}>
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#fff]" style={{ background: s.color }}>{i + 1}</span>
                      <span className={`truncate text-sm font-semibold ${on ? "text-primary" : "text-secondary"}`}>{s.label}</span>
                    </span>
                    <span className="relative flex h-10 items-center justify-center">
                      {focus && <span className="absolute h-10 rounded-lg bg-slate-300/50 dark:bg-slate-600/40" style={{ width: `${Math.max(teamFlow[i].width, 9)}%` }} aria-hidden />}
                      <span className="relative flex h-10 items-center justify-center rounded-lg text-sm font-extrabold tabular-nums text-[#fff] transition-[width] duration-panel"
                        style={{ width: `${Math.max(s.width, 9)}%`, background: `linear-gradient(90deg, ${s.color}, ${FLOW_COLORS[Math.min(i + 1, FLOW_COLORS.length - 1)]})`,
                          opacity: s.value ? 1 : 0.3, boxShadow: s.value ? `0 6px 16px ${tint(s.color, 0.3)}` : undefined }}>
                        {num(s.value)}
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="block text-sm tabular-nums text-primary">{i === 0 ? "100%" : pctText(s.ofApplied)}</b>
                      <span className="text-[11px] text-muted">{i === 0 ? "start" : "of applied"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:ring-rose-900">
              {num(val(figures, "rejected"))} rejected / withdrawn · {pctText(rate(val(figures, "rejected"), val(figures, "applied")))} of applied
            </span>
            <span className="rounded-full bg-purple-50 px-3 py-1.5 font-semibold text-purple-700 ring-1 ring-inset ring-purple-200 dark:bg-purple-950/40 dark:text-purple-200 dark:ring-purple-900">
              RMG shortlist rate {pctText(rate(val(figures, "rmg_shortlisted"), val(figures, "sent_for_screening")))}
            </span>
            {focus && <span className="rounded-full bg-surface-2 px-3 py-1.5 text-muted ring-1 ring-inset ring-subtle">grey bar = the whole team</span>}
          </div>
          <p className="mt-3 text-xs leading-snug text-muted">
            A candidate applied before this period and shortlisted in it is counted under RMG shortlisted only, so a later step can be bigger than an earlier one.
          </p>
        </Card>

        {/* ---- leaderboard: compare recruiters on any column ---- */}
        <Card icon={Trophy} accent="linear-gradient(135deg,#f59e0b,#ea580c)" title={`Leaderboard — ${label(metric)}`}
          hint={hint(metric) || "Pick what to compare. Click a recruiter to look at them alone."}>
          <div className="mb-4 space-y-1.5">
            {GROUPS.map((g) => {
              const cols = pickable.filter((c) => c.group === g.key);
              return cols.length ? (
                <div key={g.key} className="flex flex-wrap items-center gap-1.5">
                  <span className="w-16 shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted">{g.label}</span>
                  {cols.map((c) => (
                    <button key={c.key} type="button" aria-pressed={metric === c.key} title={c.hint} onClick={() => setMetric(c.key)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors ${
                        metric === c.key ? "text-[#fff] ring-transparent shadow-raised" : "bg-surface-2 text-secondary ring-subtle hover:text-primary"}`}
                      style={metric === c.key ? { background: g.bar } : undefined}>{c.label}</button>
                  ))}
                </div>
              ) : null;
            })}
          </div>

          {stand.length > 0 && (
            <div className="mb-4 flex items-end justify-center gap-3 rounded-2xl bg-surface-2 px-4 pt-5" aria-label="Top three">
              {stand.map((r) => {
                const place = podium.indexOf(r);
                const m = MEDALS[place];
                return (
                  <button key={r.user_id} type="button" onClick={() => onFocus(r.user_id)} title={`Look at ${r.name}`}
                    className="flex w-28 min-w-0 flex-col items-center transition-transform duration-micro hover:-translate-y-1">
                    {place === 0 && <Crown size={18} style={{ color: m.color }} aria-hidden />}
                    <Avatar name={r.name} id={r.user_id} size={place === 0 ? 52 : 44} ring={m.color} />
                    <span className="mt-2 w-full truncate text-center text-xs font-bold text-primary">{r.name}</span>
                    <span className="text-lg font-extrabold tabular-nums text-primary">{show(metric, val(r, metric))}</span>
                    <span className="mt-1 flex w-full items-start justify-center rounded-t-xl pt-1.5 text-xs font-extrabold" style={{ height: m.height, background: m.bg, color: "rgba(15,23,42,0.75)" }}>{m.word}</span>
                  </button>
                );
              })}
            </div>
          )}

          <ul className="space-y-1">
            {ranked.map((r, i) => {
              const v = val(r, metric);
              const on = focus?.user_id === r.user_id;
              return (
                <li key={r.user_id}>
                  <button type="button" onClick={() => onFocus(r.user_id)} aria-pressed={on}
                    className={`grid w-full grid-cols-[1.5rem_2rem_minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors ${
                      on ? "bg-indigo-50 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-950/40 dark:ring-indigo-800" : "hover:bg-surface-2"}`}>
                    <span className="text-center text-xs font-extrabold tabular-nums" style={{ color: i < 3 && v > 0 ? MEDALS[i].color : undefined }}>{i + 1}</span>
                    <Avatar name={r.name} id={r.user_id} size={30} />
                    <span className="truncate text-sm font-semibold text-primary">{r.name}</span>
                    <span className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
                      <span className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-panel"
                        style={{ width: `${Math.max(Math.round((v / top) * 100), v ? 3 : 0)}%`, background: `linear-gradient(90deg, ${tint(GROUP_BAR[metricGroup], 0.55)}, ${GROUP_BAR[metricGroup]})` }} />
                    </span>
                    <span className="whitespace-nowrap text-right text-sm tabular-nums">
                      <b className="text-primary">{show(metric, v)}</b>
                      {teamTotal > 0 && <span className="ml-1.5 text-xs text-muted">{pctText(rate(v, teamTotal))}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {teamTotal > 0 && <p className="mt-2 text-right text-[11px] text-muted">% = share of the team's {label(metric).toLowerCase()}</p>}
        </Card>
      </div>

      {/* ---- worth a look ---- */}
      {notes.length > 0 && (
        <Card icon={Sparkles} accent="linear-gradient(135deg,#a855f7,#db2777)" title="Worth a look"
          hint="Read from the figures of this period. Click a card to look at that recruiter.">
          <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {notes.map((n, i) => {
              const look = n.tone === "good" ? { color: "#059669", Icon: Trophy, word: "Going well" }
                : n.tone === "warn" ? { color: "#d97706", Icon: AlertTriangle, word: "Check this" }
                : { color: "#64748b", Icon: Lightbulb, word: "Note" };
              const body = (
                <>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: tint(look.color, 0.14), color: look.color }}>
                    <look.Icon size={17} aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: look.color }}>{look.word}</span>
                    <span className="block text-sm leading-snug text-primary">{n.text}</span>
                  </span>
                </>
              );
              const cls = "flex h-full w-full items-start gap-3 rounded-xl border border-subtle bg-surface-1 p-3.5 text-left";
              return (
                <li key={i} style={{ borderLeft: `4px solid ${look.color}`, borderRadius: 12 }}>
                  {n.userId != null
                    ? <button type="button" onClick={() => onFocus(n.userId!)} className={`${cls} transition-shadow hover:shadow-overlay`}>{body}</button>
                    : <div className={cls}>{body}</div>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {/* ---- one card per recruiter ---- */}
      <div>
        <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-primary">
          <Users size={18} className="text-brand-600" aria-hidden /> Recruiter by recruiter
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle">{shown.length}</span>
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {sortRows(shown, "applied", "desc").map((r) => {
            const on = focus?.user_id === r.user_id;
            const steps = flowOf(r as unknown as Figures, label);
            const peak = Math.max(...steps.map((s) => s.value), 1);
            return (
              <article key={r.user_id}
                className={`overflow-hidden rounded-2xl border bg-surface-1 shadow-raised transition-shadow hover:shadow-overlay ${on ? "border-indigo-400 ring-2 ring-indigo-200 dark:ring-indigo-800" : "border-subtle"}`}>
                <div className="h-1.5" style={{ background: avatarBg(r.user_id) }} aria-hidden />
                <div className="p-5">
                  <header className="flex items-center gap-3">
                    <Avatar name={r.name} id={r.user_id} size={48} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-bold text-primary">{r.name}</div>
                      <div className="truncate text-xs text-muted">{r.days_active} day{r.days_active === 1 ? "" : "s"} worked · {r.per_day_avg.toFixed(2)} applied a day{!r.is_ta && " · not in the TA role"}</div>
                    </div>
                    {isIdle(r) && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted ring-1 ring-inset ring-subtle">No work</span>}
                  </header>

                  <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                    {(["applied", "sent_for_screening", "interviews_scheduled", "joined"] as const).map((k, i) => (
                      <div key={k} className="rounded-xl px-1 py-2" style={{ background: tint(FLOW_COLORS[[0, 1, 3, 7][i]], 0.1) }} title={hint(k)}>
                        <dd className="text-xl font-extrabold tabular-nums text-primary">{num(val(r, k))}</dd>
                        <dt className="truncate text-[10px] font-semibold text-secondary">{["Applied", "Sent to RMG", "Interviews", "Joined"][i]}</dt>
                      </div>
                    ))}
                  </dl>

                  <div className="mt-4 flex h-20 items-end gap-1.5" role="img" aria-label={`${r.name}: ${steps.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
                    {steps.map((s) => (
                      <div key={s.key} className="flex min-w-0 flex-1 flex-col items-center gap-0.5" title={`${s.label}: ${s.value}`}>
                        <span className="text-[11px] font-bold tabular-nums text-secondary">{s.value || ""}</span>
                        <span className="w-full rounded-t-md" style={{ height: `${Math.max(Math.round((s.value / peak) * 56), s.value ? 4 : 2)}px`, background: s.value ? `linear-gradient(180deg, ${s.color}, ${tint(s.color, 0.55)})` : tint("#94a3b8", 0.3) }} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-muted"><span>Applied</span><span>→ step by step →</span><span>Joined</span></div>

                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-2 px-2 py-3">
                    <Ring value={rate(r.sent_for_screening, r.applied)} color="#0ea5e9" caption="Sent to RMG" sub="of applied" />
                    <Ring value={rate(r.rmg_shortlisted, r.sent_for_screening)} color="#a855f7" caption="RMG shortlist" sub="of sent" />
                    <Ring value={rate(r.rejected, r.applied)} color="#f43f5e" caption="Rejected" sub="of applied" />
                  </div>

                  <footer className="mt-4 flex gap-2">
                    <button type="button" onClick={() => onFocus(r.user_id)}
                      className={`flex-1 rounded-xl px-3 py-2 text-sm font-bold transition-opacity hover:opacity-90 ${on ? "bg-surface-2 text-primary ring-1 ring-inset ring-subtle" : "text-[#fff] shadow-raised"}`}
                      style={on ? undefined : { background: "linear-gradient(90deg,#4f46e5,#9333ea)" }}>
                      {on ? "Back to the team" : "Look at this recruiter"}
                    </button>
                    <button type="button" onClick={() => openTable(r.user_id)} className="rounded-xl bg-surface-2 px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-inset ring-subtle hover:text-primary">In the table</button>
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ table view */

function TableView({ shown, totals, ordered, columns, focusId, onFocus, sort, setSort, search, setSearch }: {
  shown: ProductivityRow[]; totals: Figures; ordered: Column[]; columns: Column[]; focusId: number | null; onFocus: (id: number) => void;
  sort: { key: string; dir: "asc" | "desc" }; setSort: (s: { key: string; dir: "asc" | "desc" }) => void;
  search: string; setSearch: (s: string) => void;
}) {
  const q = search.trim().toLowerCase();
  const listed = sortRows(q ? shown.filter((r) => `${r.name} ${r.username}`.toLowerCase().includes(q)) : shown, sort.key, sort.dir);
  const peak = useMemo(() => Object.fromEntries(ordered.map((c) => [c.key, Math.max(...shown.map((r) => val(r, c.key)), 1)])), [ordered, shown]);
  const clickSort = (key: string) =>
    setSort(sort.key === key ? { key, dir: sort.dir === "desc" ? "asc" : "desc" } : { key, dir: key === "name" ? "asc" : "desc" });
  const SortIcon = ({ k }: { k: string }) =>
    sort.key !== k ? <ChevronsUpDown className="h-3 w-3 opacity-40" aria-hidden /> : sort.dir === "desc" ? <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUp className="h-3 w-3" aria-hidden />;
  const sortLabel = sort.key === "name" ? "name" : ordered.find((c) => c.key === sort.key)?.label || sort.key;

  return (
    <div className="space-y-5">
      <section className="overflow-hidden rounded-2xl border border-subtle bg-surface-1 shadow-raised">
        <div className="flex flex-wrap items-center gap-3 border-b border-subtle px-5 py-3.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#fff] shadow-raised" style={{ background: "linear-gradient(135deg,#4f46e5,#9333ea)" }}>
            <Table2 size={18} aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-primary">Every recruiter, every figure</h3>
            <p className="text-xs text-muted">{listed.length} recruiter{listed.length === 1 ? "" : "s"} · sorted by {sortLabel} · darker cell = higher in that column · click a row to look at that recruiter</p>
          </div>
          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Find a recruiter" aria-label="Find a recruiter"
              className={`${CONTROL} !h-10 w-64 !rounded-full pl-9 text-sm`} />
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead>
              <tr>
                <th rowSpan={2} className="sticky left-0 z-10 min-w-[15rem] border-b border-subtle bg-surface-1 px-5 py-3 text-left align-bottom">
                  <button type="button" onClick={() => clickSort("name")} className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted hover:text-primary">
                    Recruiter <SortIcon k="name" />
                  </button>
                </th>
                {GROUPS.map((g) => {
                  const n = columns.filter((c) => c.group === g.key).length;
                  return n ? (
                    <th key={g.key} colSpan={n} className="px-1.5 pt-3">
                      <span className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold uppercase tracking-wider" style={{ background: tint(g.bar, 0.14), color: g.bar }}>
                        <span className="h-2 w-2 rounded-full" style={{ background: g.bar }} aria-hidden />
                        {g.label} <span className="font-medium normal-case tracking-normal text-secondary">· {g.who}</span>
                      </span>
                    </th>
                  ) : null;
                })}
              </tr>
              <tr>
                {ordered.map((c) => (
                  <th key={c.key} className="border-b border-subtle px-2 py-2.5 text-center" title={c.hint} aria-sort={sort.key === c.key ? (sort.dir === "desc" ? "descending" : "ascending") : "none"}>
                    <button type="button" onClick={() => clickSort(c.key)}
                      className={`inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-semibold hover:text-primary ${sort.key === c.key ? "text-brand-600" : "text-secondary"}`}>
                      {c.label}<Info className="h-3 w-3 opacity-40" aria-hidden /><SortIcon k={c.key} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listed.length === 0 ? (
                <tr><td colSpan={ordered.length + 1} className="px-5 py-10 text-center text-sm text-muted">No recruiter matches “{search}”.</td></tr>
              ) : listed.map((r, i) => {
                const on = focusId === r.user_id;
                const bg = on ? "bg-indigo-50 dark:bg-indigo-950/40" : "bg-surface-1";
                return (
                  <tr key={r.user_id} onClick={() => onFocus(r.user_id)} aria-selected={on}
                    className={`cursor-pointer ${on ? "bg-indigo-50 dark:bg-indigo-950/40" : "row-hover"}`}>
                    <td className={`sticky left-0 z-10 border-b border-subtle px-5 py-3 ${bg}`}>
                      <div className="flex items-center gap-3">
                        <span className="w-5 text-center text-xs font-extrabold tabular-nums text-muted">{i + 1}</span>
                        <Avatar name={r.name} id={r.user_id} size={36} />
                        <div className="min-w-0">
                          <div className="truncate font-bold text-primary">{r.name}</div>
                          <div className="flex items-center gap-1.5 text-xs text-muted">
                            {r.username && <span className="truncate">{r.username}</span>}
                            {!r.is_ta && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-semibold text-secondary ring-1 ring-inset ring-subtle">not in the TA role</span>}
                            {isIdle(r) && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 font-semibold text-muted ring-1 ring-inset ring-subtle">no work</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    {ordered.map((c) => {
                      const v = val(r, c.key);
                      const share = v / peak[c.key];
                      const color = GROUP_BAR[c.group];
                      return (
                        <td key={c.key} className="border-b border-subtle px-1.5 py-3 text-center tabular-nums">
                          {v > 0 ? (
                            <span className="inline-flex min-w-[3rem] justify-center rounded-lg px-2 py-1.5 text-sm font-bold"
                              style={{ background: tint(color, 0.1 + 0.75 * share), color: share >= 0.6 ? "#fff" : undefined }}>
                              {show(c.key, v)}
                            </span>
                          ) : <span className="text-muted">–</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
            {listed.length > 1 && !q && (
              <tfoot>
                <tr>
                  <td className="sticky left-0 z-10 px-5 py-3.5 text-xs font-extrabold uppercase tracking-wider text-[#fff]" style={{ background: "#312e81" }}>Team total</td>
                  {ordered.map((c) => (
                    <td key={c.key} className="px-2 py-3.5 text-center text-sm font-extrabold tabular-nums text-[#fff]" style={{ background: "#312e81" }}>
                      {c.key === "days_active" ? "—" : show(c.key, totals[c.key] || 0)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* ---- definitions, so the meeting argues about work, not maths ---- */}
      {columns.length > 0 && (
        <details className="group rounded-2xl border border-subtle bg-surface-1 shadow-raised" open>
          <summary className="flex cursor-pointer items-center gap-2 px-5 py-3.5 text-base font-bold text-primary">
            <Info size={17} className="text-brand-600" aria-hidden /> How each column is counted
          </summary>
          <div className="grid gap-4 border-t border-subtle p-5 md:grid-cols-2 xl:grid-cols-4">
            {GROUPS.map((g) => (
              <div key={g.key} className="rounded-xl border border-subtle p-4" style={{ borderTop: `3px solid ${g.bar}` }}>
                <div className="mb-2 text-xs font-bold uppercase tracking-wider" style={{ color: g.bar }}>{g.label} <span className="font-medium normal-case tracking-normal text-muted">· {g.who}</span></div>
                <dl className="space-y-2.5">
                  {columns.filter((c) => c.group === g.key).map((c) => (
                    <div key={c.key}>
                      <dt className="text-sm font-semibold text-primary">{c.label}</dt>
                      <dd className="text-xs leading-snug text-muted">{c.hint}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p className="border-t border-subtle px-5 py-3 text-xs text-muted">Every figure is counted inside the period above and credited by the record Orbit stamps for that action — never guessed from who touched the profile first. "Their candidates" = candidates the recruiter is the TA owner of.</p>
        </details>
      )}
    </div>
  );
}
