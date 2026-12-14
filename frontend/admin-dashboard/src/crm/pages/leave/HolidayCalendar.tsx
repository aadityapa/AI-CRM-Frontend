/**
 * Holiday calendar (11 Dec 2026) — one component for HR (Leave Desk ▸ Holiday calendar:
 * add / edit / remove, upload an Excel list, attach the official calendar file) and for
 * every employee (Leave ▸ Holiday calendar: read it, view / download the file).
 * Server: B-V2 `routers/crm/leave_holidays.py` (`/api/leave/holidays`).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays, CalendarHeart, ChevronLeft, ChevronRight, Download, Eye, FileSpreadsheet, FileText, LayoutGrid, List,
  MapPin, Pencil, Plus, RefreshCcw, Search, Sparkles, Trash2, Upload, X,
} from "lucide-react";
import { crmDelete, crmGet, crmPost, crmPut, crmUpload } from "../../api";
import { useSessionState } from "../../lib/pageState";
import { ConfirmModal, ErrorBox, Modal, inputCls } from "../../components/ui";
import { DialogActions, DialogFailure, DialogHero, DialogSection, QuickPicks } from "../../components/dialogKit";
import { FilePreviewPane } from "../../components/FileUpload";
import { LoadingBlock } from "../employee/parts";
import {
  EMPTY_FILTER, KINDS, KIND_LOOK, MONTHS, NAME_PICKS, awayText, dayParts, draftOf, draftProblem, emptyDraft,
  filterHolidays, groupByMonth, isoOf, lookOf, monthWeeks, nextHoliday, weekdayOf,
  type Holiday, type HolidayCalendarData, type HolidayDraft, type HolidayFilter, type HolidayKind,
} from "./holidayModel";

type Toast = (msg: string, kind?: "ok" | "err") => void;
const CONTROL = "h-10 rounded-xl border border-subtle bg-surface-1 px-3 text-sm text-primary focus:outline-none focus:ring-2 focus:ring-brand-500";
const thisYear = () => new Date().getFullYear();

async function downloadBlob(url: string, filename: string) {
  const { authFetch } = await import("../../../api/client");
  const res = await authFetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function HolidayCalendarView({ mode, toast }: { mode: "hr" | "employee"; toast: Toast }) {
  const [year, setYear] = useSessionState<number>(`holidays.${mode}.year`, thisYear());
  const [view, setView] = useSessionState<"list" | "year">(`holidays.${mode}.view`, "list");
  const [filter, setFilter] = useState<HolidayFilter>(EMPTY_FILTER);
  const [data, setData] = useState<HolidayCalendarData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [edit, setEdit] = useState<HolidayDraft | null>(null);
  const [del, setDel] = useState<Holiday | null>(null);
  const [importing, setImporting] = useState(false);
  const [viewDoc, setViewDoc] = useState(false);
  const [busy, setBusy] = useState("");
  const docInput = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await crmGet<HolidayCalendarData>(`/api/leave/holidays?year=${year}`);
      setData(r.data);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [year]);
  useEffect(() => { void load(); }, [load]);

  const canEdit = mode === "hr" && !!data?.can_edit;
  const all = useMemo(() => data?.holidays ?? [], [data]);
  // An employee sees the holidays of their own office by default.
  const mineOnly = mode === "employee";
  const base = useMemo(() => (mineOnly ? all.filter((h) => h.mine) : all), [all, mineOnly]);
  const shown = useMemo(() => filterHolidays(base, filter), [base, filter]);
  const next = useMemo(() => nextHoliday(mineOnly ? base : all.map((h) => ({ ...h, mine: true }))), [base, all, mineOnly]);
  const years = data?.years ?? [];

  const after = (msg: string) => { toast(msg); void load(); };

  const uploadDoc = async (file: File | undefined) => {
    if (!file) return;
    setBusy("doc");
    try {
      const r = await crmUpload("/api/leave/holidays/document", file, { year: String(year) });
      after(r.message || "Holiday calendar file saved");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "err");
    } finally {
      setBusy("");
      if (docInput.current) docInput.current.value = "";
    }
  };

  const standard = async () => {
    setBusy("standard");
    try {
      const r = await crmPost(`/api/leave/holidays/standard?year=${year}`, {});
      after(r.message || "Added");
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e), "err");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-4">
      {/* ------------------------------------------------ hero */}
      <section className="overflow-hidden rounded-card border border-subtle shadow-raised">
        <div className="relative bg-gradient-to-br from-teal-600 via-indigo-600 to-violet-700 px-5 py-5 text-white sm:px-6">
          <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" aria-hidden />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                <CalendarHeart size={24} />
              </span>
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-white/75">Karnex holiday calendar</div>
                <h2 className="text-2xl font-extrabold leading-tight">Holidays {year}</h2>
                <p className="mt-0.5 text-sm text-white/85">
                  {mode === "hr"
                    ? "Keep the list here — every employee sees it on their Leave tab, and leave requests skip these days."
                    : data?.my_office
                      ? <>Showing the holidays of your office: <b>{data.my_office}</b>. Holidays are never taken off your leave.</>
                      : "Holidays are never taken off your leave. Your office is not on record — ask HR to add it."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-white/10 p-1 ring-1 ring-white/20" aria-label="Year">
              <button type="button" aria-label="Previous year" onClick={() => setYear(year - 1)}
                className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/15"><ChevronLeft size={18} /></button>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Pick a year"
                className="h-9 rounded-lg bg-transparent px-2 text-base font-bold text-white focus:outline-none [&>option]:text-[#1e293b]">
                {Array.from(new Set([...years.map((y) => y.year), year])).sort().map((y) => {
                  const c = years.find((r) => r.year === y)?.count ?? 0;
                  return <option key={y} value={y}>{y}{c ? ` · ${c}` : ""}</option>;
                })}
              </select>
              <button type="button" aria-label="Next year" onClick={() => setYear(year + 1)}
                className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white/15"><ChevronRight size={18} /></button>
            </div>
          </div>

          <div className="relative mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <HeroStat label="Holidays" value={mineOnly ? base.length : data?.counts.total ?? "—"} sub={mineOnly ? "for your office" : "on the calendar"} />
            <HeroStat label="Office closed" value={(mineOnly ? base : all).filter((h) => !h.optional).length} sub="mandatory days" />
            <HeroStat label="Optional" value={(mineOnly ? base : all).filter((h) => h.optional).length} sub="you may choose to take" />
            <div className="rounded-2xl bg-white/15 px-4 py-3 ring-1 ring-white/20">
              <div className="text-xs font-semibold text-white/75">Next holiday</div>
              {next ? (
                <>
                  <div className="truncate text-lg font-extrabold">{next.name}</div>
                  <div className="text-xs text-white/85">{weekdayOf(next.date, "long")}, {dayParts(next.date).d} {MONTHS[dayParts(next.date).m]} · <b>{awayText(next.days_away)}</b></div>
                </>
              ) : <div className="text-lg font-extrabold">None left this year</div>}
            </div>
          </div>
        </div>

        {/* ------------------------------------------------ actions + the year's file */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-1 px-5 py-3 sm:px-6">
          <DocStrip doc={data?.document ?? null} year={year} canEdit={canEdit} busy={busy === "doc"}
            onView={() => setViewDoc(true)} onUpload={() => docInput.current?.click()}
            onRemove={async () => {
              try { const r = await crmDelete(`/api/leave/holidays/document?year=${year}`); after(r.message || "Removed"); }
              catch (e) { toast(e instanceof Error ? e.message : String(e), "err"); }
            }} />
          <input ref={docInput} type="file" hidden accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.xls,.docx,.doc"
            onChange={(e) => void uploadDoc(e.target.files?.[0])} />
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setEdit(emptyDraft(year))}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-indigo-600 px-4 text-sm font-bold text-white shadow-md hover:brightness-110">
                <Plus size={16} /> Add holiday
              </button>
              <button type="button" onClick={() => setImporting(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-50 px-3 text-sm font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
                <FileSpreadsheet size={16} /> Upload Excel
              </button>
              {all.length === 0 && (
                <button type="button" onClick={() => void standard()} disabled={busy === "standard"}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-50 px-3 text-sm font-bold text-amber-800 ring-1 ring-inset ring-amber-200 hover:bg-amber-100 disabled:opacity-60 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">
                  <Sparkles size={16} /> Add national days
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {error && <ErrorBox error={error} />}

      {/* ------------------------------------------------ filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} placeholder="Search holidays"
            aria-label="Search holidays" className={`${CONTROL} w-full pl-9`} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Type">
          {(["all", ...KINDS, "optional"] as HolidayFilter["kind"][]).map((k) => {
            const on = filter.kind === k;
            const n = k === "all" ? base.length : k === "optional" ? base.filter((h) => h.optional).length
              : base.filter((h) => h.kind === k && !h.optional).length;
            return (
              <button key={k} type="button" aria-pressed={on} onClick={() => setFilter({ ...filter, kind: k })}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ring-inset ${
                  on ? "bg-brand-600 text-white ring-brand-600" : "bg-surface-1 text-secondary ring-subtle hover:bg-surface-2"}`}>
                {k !== "all" && k !== "optional" && <span className={`h-2 w-2 rounded-full ${KIND_LOOK[k].dot.split(" ")[0]}`} aria-hidden />}
                {k === "all" ? "All" : k === "optional" ? "Optional" : k}
                <span className={on ? "text-white/80" : "text-muted"}>{n}</span>
              </button>
            );
          })}
        </div>
        {mode === "hr" && (data?.offices.length ?? 0) > 0 && (
          <select value={filter.office} onChange={(e) => setFilter({ ...filter, office: e.target.value })} aria-label="Office" className={CONTROL}>
            <option value="">Every office</option>
            {data!.offices.map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        )}
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-surface-1 px-3 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle">
          <input type="checkbox" checked={!filter.showPast} onChange={(e) => setFilter({ ...filter, showPast: !e.target.checked })} />
          Coming up only
        </label>
        <div className="ml-auto flex items-center gap-1 rounded-xl bg-surface-2 p-1" role="group" aria-label="View">
          {([["list", List, "List"], ["year", LayoutGrid, "Year at a glance"]] as const).map(([k, Icon, label]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
                view === k ? "bg-surface-1 text-primary shadow-raised" : "text-secondary hover:text-primary"}`}>
              <Icon size={14} /> {label}
            </button>
          ))}
          <button type="button" onClick={() => void load()} aria-label="Refresh" title="Refresh"
            className="grid h-8 w-8 place-items-center rounded-lg text-secondary hover:text-primary">
            <RefreshCcw size={14} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {/* ------------------------------------------------ body */}
      {!data ? <LoadingBlock /> : base.length === 0 ? (
        <EmptyCalendar mode={mode} canEdit={canEdit} year={year} onAdd={() => setEdit(emptyDraft(year))}
          onImport={() => setImporting(true)} onStandard={() => void standard()} />
      ) : view === "year" ? (
        <YearGrid year={year} holidays={shown} onPick={canEdit ? (h) => setEdit(draftOf(h)) : undefined} />
      ) : shown.length === 0 ? (
        <div className="rounded-card border border-dashed border-subtle bg-surface-1 p-8 text-center text-sm text-muted">
          No holiday matches these filters. <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={() => setFilter(EMPTY_FILTER)}>Clear filters</button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupByMonth(shown).map((g) => (
            <section key={g.month} aria-label={g.label}>
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-sm font-extrabold uppercase tracking-wide text-secondary">{g.label}</h3>
                <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-muted">{g.items.length}</span>
                <span className="h-px flex-1 bg-[var(--border-subtle,rgba(148,163,184,.3))]" aria-hidden />
              </div>
              <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {g.items.map((h) => (
                  <HolidayCard key={h.id} h={h} isNext={next?.id === h.id} showMine={mode === "hr"}
                    onEdit={canEdit ? () => setEdit(draftOf(h)) : undefined} onDelete={canEdit ? () => setDel(h) : undefined} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* legend */}
      {base.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
          {KINDS.map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-full ${KIND_LOOK[k].dot.split(" ")[0]}`} />{k} — {KIND_LOOK[k].words}</span>
          ))}
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full ring-2 ring-inset ring-slate-400" />Optional — pick it if you want; it is not a leave day off</span>
        </div>
      )}

      {edit && data && (
        <HolidayDialog draft={edit} offices={data.offices} onClose={() => setEdit(null)}
          onSaved={(msg) => { setEdit(null); after(msg); }} onDelete={edit.id ? () => { const h = all.find((x) => x.id === edit.id); setEdit(null); if (h) setDel(h); } : undefined} />
      )}
      {del && (
        <ConfirmModal title={`Remove “${del.name}”?`} confirmLabel="Remove" danger
          message={`${weekdayOf(del.date, "long")}, ${dayParts(del.date).d} ${MONTHS[dayParts(del.date).m]} ${dayParts(del.date).y} leaves the calendar. Leave requests already sent keep the days they counted.`}
          onClose={() => setDel(null)}
          onConfirm={async () => {
            try { const r = await crmDelete(`/api/leave/holidays/${del.id}`); setDel(null); after(r.message || "Removed"); }
            catch (e) { toast(e instanceof Error ? e.message : String(e), "err"); }
          }} />
      )}
      {importing && (
        <ImportHolidaysDialog year={year} onClose={() => setImporting(false)}
          onSaved={(msg) => { setImporting(false); after(msg); }} toast={toast} />
      )}
      {viewDoc && data?.document && (
        <Modal title={data.document.name} onClose={() => setViewDoc(false)} xl>
          <div className="h-[75vh]"><FilePreviewPane url={data.document.url} title={data.document.name} downloadName={`Karnex holiday calendar ${year}`} /></div>
        </Modal>
      )}
    </div>
  );
}

function HeroStat({ label, value, sub }: { label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="rounded-2xl bg-white/15 px-4 py-3 ring-1 ring-white/20">
      <div className="text-xs font-semibold text-white/75">{label}</div>
      <div className="text-2xl font-extrabold tabular-nums">{value}</div>
      <div className="text-xs text-white/80">{sub}</div>
    </div>
  );
}

function DocStrip({ doc, year, canEdit, busy, onView, onUpload, onRemove }: {
  doc: { url: string; name: string; by?: string; at?: string } | null; year: number; canEdit: boolean; busy: boolean;
  onView: () => void; onUpload: () => void; onRemove: () => void;
}) {
  if (!doc && !canEdit) {
    return <span className="text-sm text-muted">The official holiday calendar file for {year} has not been shared yet.</span>;
  }
  if (!doc) {
    return (
      <button type="button" onClick={onUpload} disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl border-2 border-dashed border-indigo-300 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60 dark:border-indigo-500/40 dark:text-indigo-300 dark:hover:bg-indigo-500/10">
        <Upload size={16} /> {busy ? "Uploading…" : `Upload the official ${year} calendar (PDF / image)`}
      </button>
    );
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300"><FileText size={18} /></span>
      <div className="min-w-0">
        <div className="truncate text-sm font-bold text-primary">Official holiday calendar {year}</div>
        <div className="truncate text-xs text-muted">{doc.name}{doc.by ? ` · shared by ${doc.by}` : ""}</div>
      </div>
      <button type="button" onClick={onView}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-600 px-3 text-xs font-bold text-white hover:bg-brand-700"><Eye size={14} /> View</button>
      <button type="button" onClick={() => void downloadBlob(doc.url, doc.name || `Karnex holiday calendar ${year}`).catch(() => undefined)}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2"><Download size={14} /> Download</button>
      {canEdit && (
        <>
          <button type="button" onClick={onUpload} disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2 disabled:opacity-60"><Upload size={14} /> {busy ? "Uploading…" : "Replace"}</button>
          <button type="button" onClick={onRemove} aria-label="Remove the file" title="Remove the file"
            className="grid h-9 w-9 place-items-center rounded-lg text-rose-600 ring-1 ring-inset ring-subtle hover:bg-rose-50 dark:hover:bg-rose-500/10"><X size={14} /></button>
        </>
      )}
    </div>
  );
}

function HolidayCard({ h, isNext, showMine, onEdit, onDelete }: {
  h: Holiday; isNext: boolean; showMine: boolean; onEdit?: () => void; onDelete?: () => void;
}) {
  const look = lookOf(h);
  const { d, m } = dayParts(h.date);
  return (
    <article className={`group relative flex gap-3 rounded-card border bg-surface-1 p-3 shadow-raised transition ${
      isNext ? "border-indigo-400 ring-2 ring-indigo-400/40" : "border-subtle"} ${h.past ? "opacity-60" : ""}`}>
      <div className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br py-2 text-white ${look.tile}`}>
        <span className="text-[10px] font-bold uppercase tracking-wider text-white/85">{weekdayOf(h.date)}</span>
        <span className="text-2xl font-extrabold leading-none">{d}</span>
        <span className="text-[11px] font-semibold text-white/90">{MONTHS[m].slice(0, 3)}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-[15px] font-bold leading-snug text-primary">{h.name}</h4>
          {isNext && <span className="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Next</span>}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${KIND_LOOK[h.kind]?.chip ?? KIND_LOOK.National.chip}`}>{h.kind}</span>
          {h.optional && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-secondary ring-1 ring-inset ring-subtle">Optional</span>}
          {h.long_weekend && !h.optional && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">Long weekend</span>}
          {h.locations.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-secondary ring-1 ring-inset ring-subtle">
              <MapPin size={11} /> {h.locations.join(", ")}
            </span>
          )}
          {showMine && h.locations.length === 0 && <span className="text-[11px] text-muted">Every office</span>}
        </div>
        {h.note && <p className="mt-1.5 line-clamp-2 text-xs text-secondary">{h.note}</p>}
        <div className={`mt-1.5 text-xs font-semibold ${h.past ? "text-muted" : h.days_away <= 7 ? "text-emerald-600 dark:text-emerald-400" : "text-secondary"}`}>
          {awayText(h.days_away)}
        </div>
      </div>
      {(onEdit || onDelete) && (
        <div className="absolute right-2 top-9 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
          {onEdit && <button type="button" onClick={onEdit} aria-label={`Edit ${h.name}`} title="Edit"
            className="grid h-8 w-8 place-items-center rounded-lg bg-surface-2 text-secondary hover:text-primary"><Pencil size={14} /></button>}
          {onDelete && <button type="button" onClick={onDelete} aria-label={`Remove ${h.name}`} title="Remove"
            className="grid h-8 w-8 place-items-center rounded-lg bg-surface-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10"><Trash2 size={14} /></button>}
        </div>
      )}
    </article>
  );
}

function YearGrid({ year, holidays, onPick }: { year: number; holidays: Holiday[]; onPick?: (h: Holiday) => void }) {
  const byDate = useMemo(() => {
    const m = new Map<string, Holiday[]>();
    for (const h of holidays) m.set(h.date, [...(m.get(h.date) ?? []), h]);
    return m;
  }, [holidays]);
  const today = new Date();
  const todayIso = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {MONTHS.map((label, m) => {
        const inMonth = holidays.filter((h) => dayParts(h.date).m === m);
        return (
          <section key={label} className="rounded-card border border-subtle bg-surface-1 p-3 shadow-raised" aria-label={label}>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary">{label}</h3>
              {inMonth.length > 0 && <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">{inMonth.length}</span>}
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-muted">
              {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}
            </div>
            <div className="mt-1 space-y-1">
              {monthWeeks(year, m).map((w, wi) => (
                <div key={wi} className="grid grid-cols-7 gap-1">
                  {w.map((day, di) => {
                    if (day == null) return <span key={di} />;
                    const iso = isoOf(year, m, day);
                    const hs = byDate.get(iso);
                    const h = hs?.[0];
                    const weekend = di >= 5;
                    const cls = h ? lookOf(h).dot : weekend ? "text-muted bg-surface-2/60" : "text-secondary";
                    const ring = iso === todayIso ? " outline outline-2 outline-offset-1 outline-brand-500" : "";
                    const title = hs ? hs.map((x) => `${x.name}${x.optional ? " (optional)" : ""}`).join(" · ") : undefined;
                    return h && onPick ? (
                      <button key={di} type="button" title={title} onClick={() => onPick(h)}
                        className={`grid h-7 place-items-center rounded-md text-xs font-bold ${cls}${ring}`}>{day}</button>
                    ) : (
                      <span key={di} title={title} className={`grid h-7 place-items-center rounded-md text-xs ${h ? "font-bold" : ""} ${cls}${ring}`}>{day}</span>
                    );
                  })}
                </div>
              ))}
            </div>
            {inMonth.length > 0 && (
              <ul className="mt-2 space-y-0.5 border-t border-subtle pt-2 text-xs">
                {inMonth.map((h) => (
                  <li key={h.id} className="flex justify-between gap-2">
                    <span className="truncate text-primary">{h.name}{h.optional ? <span className="text-muted"> · optional</span> : null}</span>
                    <span className="shrink-0 text-muted">{dayParts(h.date).d} {weekdayOf(h.date)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function EmptyCalendar({ mode, canEdit, year, onAdd, onImport, onStandard }: {
  mode: "hr" | "employee"; canEdit: boolean; year: number; onAdd: () => void; onImport: () => void; onStandard: () => void;
}) {
  return (
    <div className="rounded-card border border-dashed border-subtle bg-surface-1 p-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"><CalendarDays size={26} /></span>
      <h3 className="mt-3 text-lg font-bold text-primary">No holidays for {year} yet</h3>
      {mode === "employee" || !canEdit ? (
        <p className="mt-1 text-sm text-muted">HR has not published the {year} holiday calendar yet. It shows here as soon as they do.</p>
      ) : (
        <>
          <p className="mx-auto mt-1 max-w-lg text-sm text-muted">Three ways to start — the quickest is to upload last year's Excel with this year's dates.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onImport} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700"><FileSpreadsheet size={16} /> Upload Excel / CSV</button>
            <button type="button" onClick={onAdd} className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700"><Plus size={16} /> Add one by one</button>
            <button type="button" onClick={onStandard} className="inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-sm font-semibold text-secondary ring-1 ring-inset ring-subtle hover:bg-surface-2"><Sparkles size={16} /> Add the national days</button>
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ add / edit

function HolidayDialog({ draft, offices, onClose, onSaved, onDelete }: {
  draft: HolidayDraft; offices: string[]; onClose: () => void; onSaved: (msg: string) => void; onDelete?: () => void;
}) {
  const [d, setD] = useState<HolidayDraft>(draft);
  const [newOffice, setNewOffice] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const problem = draftProblem(d);
  const dirty = JSON.stringify(d) !== JSON.stringify(draft);
  const allOffices = Array.from(new Set([...offices, ...d.locations]));
  const toggleOffice = (o: string) => setD({ ...d, locations: d.locations.includes(o) ? d.locations.filter((x) => x !== o) : [...d.locations, o] });

  const save = async () => {
    if (problem) return;
    setBusy(true);
    setFail(null);
    try {
      const body = { date: d.date, name: d.name.trim(), kind: d.kind, optional: d.optional, locations: d.locations, note: d.note.trim() || null };
      const r = d.id ? await crmPut(`/api/leave/holidays/${d.id}`, body) : await crmPost("/api/leave/holidays", body);
      onSaved(r.message || "Saved");
    } catch (e) {
      setFail(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={d.id ? "Edit holiday" : "Add a holiday"} onClose={onClose} medium dirty={dirty}
      hero={<DialogHero tone="indigo" icon={CalendarHeart} eyebrow="Holiday calendar" title={d.name.trim() || (d.id ? "Edit holiday" : "Add a holiday")}
        subtitle={d.date ? `${weekdayOf(d.date, "long")}, ${dayParts(d.date).d} ${MONTHS[dayParts(d.date).m]} ${dayParts(d.date).y}` : "Pick the date"} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="indigo" icon={CalendarHeart} label={d.id ? "Save holiday" : "Add holiday"}
        disabled={!!problem} onConfirm={() => void save()} hint={problem || "Every employee sees it on their Leave tab."} />}>
      <div className="space-y-4">
        <DialogFailure message={fail} />
        <DialogSection n={1} title="When and what" tone="indigo" done={!!d.date && !!d.name.trim()}>
          <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
            <label className="text-sm">
              <span className="mb-1 block font-semibold text-secondary">Date</span>
              <input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} className={inputCls} />
            </label>
            <label className="text-sm">
              <span className="mb-1 block font-semibold text-secondary">Holiday</span>
              <input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={120}
                placeholder="e.g. Diwali" className={inputCls} />
            </label>
          </div>
          {!d.id && <div className="mt-2"><QuickPicks options={NAME_PICKS} onPick={(n) => setD({ ...d, name: n })} label="Common holidays" tone="indigo" /></div>}
        </DialogSection>

        <DialogSection n={2} title="Type" tone="indigo" done>
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Type">
            {KINDS.map((k) => {
              const on = d.kind === k;
              return (
                <button key={k} type="button" role="radio" aria-checked={on} onClick={() => setD({ ...d, kind: k as HolidayKind })}
                  className={`rounded-xl border p-3 text-left transition ${on ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/30 dark:bg-indigo-500/10" : "border-subtle hover:bg-surface-2"}`}>
                  <div className="flex items-center gap-2 text-sm font-bold text-primary"><span className={`h-2.5 w-2.5 rounded-full ${KIND_LOOK[k].dot.split(" ")[0]}`} />{k}</div>
                  <div className="mt-0.5 text-xs text-muted">{KIND_LOOK[k].words}</div>
                </button>
              );
            })}
          </div>
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl bg-surface-2 p-3">
            <input type="checkbox" className="mt-0.5" checked={d.optional} onChange={(e) => setD({ ...d, optional: e.target.checked })} />
            <span className="text-sm">
              <span className="font-semibold text-primary">Optional holiday</span>
              <span className="block text-xs text-muted">People may choose to take it. It is listed, but the office stays open and it is not taken off a leave request.</span>
            </span>
          </label>
        </DialogSection>

        <DialogSection n={3} title="Which offices" tone="indigo" done={d.kind !== "Regional" || d.locations.length > 0}
          hint={d.locations.length === 0 ? "Every office (leave none ticked)" : `Only ${d.locations.join(", ")}`}>
          <div className="flex flex-wrap gap-1.5">
            {allOffices.map((o) => {
              const on = d.locations.includes(o);
              return (
                <button key={o} type="button" aria-pressed={on} onClick={() => toggleOffice(o)}
                  className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold ring-1 ring-inset ${
                    on ? "bg-teal-600 text-white ring-teal-600" : "bg-surface-1 text-secondary ring-subtle hover:bg-surface-2"}`}>
                  <MapPin size={12} /> {o}
                </button>
              );
            })}
            <span className="inline-flex items-center gap-1">
              <input value={newOffice} onChange={(e) => setNewOffice(e.target.value)} placeholder="Add an office"
                onKeyDown={(e) => { if (e.key === "Enter" && newOffice.trim()) { e.preventDefault(); toggleOffice(newOffice.trim()); setNewOffice(""); } }}
                className="h-8 w-36 rounded-full border border-subtle bg-surface-1 px-3 text-xs text-primary focus:outline-none focus:ring-2 focus:ring-teal-500" aria-label="Add an office" />
            </span>
          </div>
        </DialogSection>

        <DialogSection n={4} title="Note" tone="indigo" optional done={!!d.note.trim()}>
          <input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} maxLength={255}
            placeholder="e.g. The office reopens at 2 pm the next day" className={inputCls} />
        </DialogSection>

        {onDelete && (
          <button type="button" onClick={onDelete} className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-600 hover:underline">
            <Trash2 size={14} /> Remove this holiday
          </button>
        )}
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ upload an Excel list

type ImportRow = { row?: number; date: string; name: string; kind?: string; optional?: boolean; locations?: string[] };
type ImportResult = {
  created: ImportRow[]; updated: ImportRow[]; unchanged: ImportRow[]; removed: ImportRow[];
  problems: { row: number; name: string; problem: string }[]; read: number; dry_run: boolean;
};

function ImportHolidaysDialog({ year, onClose, onSaved, toast }: {
  year: number; onClose: () => void; onSaved: (msg: string) => void; toast: Toast;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [replace, setReplace] = useState(false);
  const [onlyYear, setOnlyYear] = useState(true);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/\.(xlsx|xlsm|csv)$/i.test(f.name)) { setFail("Upload an Excel (.xlsx) or CSV file."); return; }
    setFile(f); setResult(null); setFail(null);
  };

  const send = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(true);
    setFail(null);
    try {
      const fields: Record<string, string> = { replace: String(replace), dry_run: String(dryRun) };
      if (onlyYear) fields.year = String(year);
      const r = await crmUpload<ImportResult>("/api/leave/holidays/import", file, fields);
      if (dryRun) setResult(r.data);
      else onSaved(r.message || "Saved");
    } catch (e) {
      setFail(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const changes = result ? result.created.length + result.updated.length + result.removed.length : 0;
  const template = () => void downloadBlob(`/api/leave/holidays/template.xlsx?year=${year}`, `Karnex holiday calendar ${year}.xlsx`)
    .catch((e) => toast(e instanceof Error ? e.message : String(e), "err"));

  return (
    <Modal title="Upload a holiday list" onClose={onClose} xl dirty={!!file}
      hero={<DialogHero tone="emerald" icon={FileSpreadsheet} eyebrow="Holiday calendar" title={`Upload the ${year} holiday list`}
        subtitle="Excel or CSV with a Date and a Holiday column — you see what changes before anything is saved."
        flow={{ steps: ["Pick the file", "Check", "Save"], current: result ? 2 : file ? 1 : 0 }} />}
      footer={<DialogActions onCancel={onClose} busy={busy} tone="emerald" icon={result ? Upload : Eye}
        label={result ? `Save ${changes} change${changes === 1 ? "" : "s"}` : "Check the file"} busyLabel={result ? "Saving…" : "Checking…"}
        disabled={!file || (!!result && changes === 0)} onConfirm={() => void send(!result)}
        hint={!file ? "Pick the file first." : result && changes === 0 ? "Nothing would change — the calendar already has all of it." : undefined} />}>
      <div className="space-y-4">
        <DialogFailure message={fail} />
        <DialogSection n={1} title="The file" tone="emerald" done={!!file}
          action={<button type="button" onClick={template} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300"><Download size={13} /> Download the template</button>}>
          <div role="button" tabIndex={0} onClick={() => input.current?.click()}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") input.current?.click(); }}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center transition ${
              drag ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10" : "border-subtle hover:bg-surface-2"}`}>
            <FileSpreadsheet size={28} className="text-emerald-600" />
            {file ? (
              <div className="mt-2 text-sm"><b className="text-primary">{file.name}</b> <span className="text-muted">· {Math.ceil(file.size / 1024)} KB · click to change</span></div>
            ) : (
              <div className="mt-2 text-sm text-secondary">Drop the Excel / CSV here or <span className="font-semibold text-emerald-700 dark:text-emerald-300">pick it</span></div>
            )}
            <div className="mt-1 text-xs text-muted">Columns read: Date · Holiday (or Occasion / Name) · Type · Optional · Offices · Note — any order.</div>
          </div>
          <input ref={input} type="file" hidden accept=".xlsx,.xlsm,.csv" onChange={(e) => pick(e.target.files?.[0])} />
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm">
              <input type="checkbox" className="mt-0.5" checked={onlyYear} onChange={(e) => { setOnlyYear(e.target.checked); setResult(null); }} />
              <span><b className="text-primary">Only {year}</b><span className="block text-xs text-muted">Rows of another year are skipped.</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 rounded-xl bg-surface-2 p-3 text-sm">
              <input type="checkbox" className="mt-0.5" checked={replace} onChange={(e) => { setReplace(e.target.checked); setResult(null); }} />
              <span><b className="text-primary">Replace the year's list</b><span className="block text-xs text-muted">Holidays not in the file are removed. Off = only add and update.</span></span>
            </label>
          </div>
        </DialogSection>

        {result && (
          <DialogSection n={2} title="What will change" tone="emerald" done>
            <div className="grid gap-2 sm:grid-cols-5">
              {([["New", result.created.length, "text-emerald-600"], ["Updated", result.updated.length, "text-indigo-600"],
                ["Already there", result.unchanged.length, "text-secondary"], ["Removed", result.removed.length, "text-rose-600"],
                ["Skipped rows", result.problems.length, "text-amber-600"]] as const).map(([l, n, tone]) => (
                <div key={l} className="rounded-xl bg-surface-2 px-3 py-2">
                  <div className="text-xs text-muted">{l}</div>
                  <div className={`text-xl font-extrabold tabular-nums ${tone}`}>{n}</div>
                </div>
              ))}
            </div>
            <div className="mt-3 max-h-[38vh] space-y-3 overflow-y-auto pr-1">
              <ResultList title="New" tone="emerald" rows={result.created} />
              <ResultList title="Updated (type, optional, offices or note)" tone="indigo" rows={result.updated} />
              <ResultList title="Removed — not in the file" tone="rose" rows={result.removed} />
              {result.problems.length > 0 && (
                <div>
                  <div className="mb-1 text-xs font-bold uppercase text-amber-700 dark:text-amber-300">Skipped rows</div>
                  <ul className="space-y-1 text-sm">
                    {result.problems.map((p, i) => (
                      <li key={i} className="rounded-lg bg-amber-50 px-3 py-1.5 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">Row {p.row}{p.name ? ` · ${p.name}` : ""}: {p.problem}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </DialogSection>
        )}
      </div>
    </Modal>
  );
}

function ResultList({ title, tone, rows }: { title: string; tone: "emerald" | "indigo" | "rose"; rows: ImportRow[] }) {
  if (rows.length === 0) return null;
  const color = { emerald: "text-emerald-700 dark:text-emerald-300", indigo: "text-indigo-700 dark:text-indigo-300", rose: "text-rose-700 dark:text-rose-300" }[tone];
  return (
    <div>
      <div className={`mb-1 text-xs font-bold uppercase ${color}`}>{title}</div>
      <ul className="divide-y divide-subtle rounded-xl border border-subtle text-sm">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
            <span className="font-semibold text-primary">{r.name}</span>
            <span className="text-xs text-secondary">
              {weekdayOf(r.date)}, {dayParts(r.date).d} {MONTHS[dayParts(r.date).m].slice(0, 3)} {dayParts(r.date).y}
              {r.kind ? ` · ${r.kind}` : ""}{r.optional ? " · optional" : ""}{r.locations?.length ? ` · ${r.locations.join(", ")}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Leave tab's small "next holidays" card that opens the full calendar. */
export function NextHolidaysCard({ holidays, onOpen }: {
  holidays: { date: string; name: string; optional: boolean; kind?: string }[]; onOpen: () => void;
}) {
  const today = new Date();
  const t = isoOf(today.getFullYear(), today.getMonth(), today.getDate());
  const coming = holidays.filter((h) => h.date >= t).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
  return (
    <section className="rounded-card border border-subtle bg-surface-1 p-5 shadow-raised">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-primary"><CalendarHeart size={17} className="text-indigo-600" /> Next holidays</h2>
        <button type="button" onClick={onOpen} className="text-xs font-semibold text-brand-600 hover:underline">Holiday calendar →</button>
      </div>
      {coming.length === 0 ? <p className="text-sm text-muted">No holidays left this year.</p> : (
        <ul className="space-y-2">
          {coming.map((h) => {
            const look = lookOf({ kind: (h.kind as HolidayKind) || "National", optional: h.optional });
            const { d, m } = dayParts(h.date);
            return (
              <li key={`${h.date}-${h.name}`} className="flex items-center gap-3">
                <span className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br text-white ${look.tile}`}>
                  <span className="text-base font-extrabold leading-none">{d}</span>
                  <span className="text-[10px] font-semibold">{MONTHS[m].slice(0, 3)}</span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-primary">{h.name}</span>
                  <span className="text-xs text-muted">{weekdayOf(h.date, "long")}{h.optional ? " · optional" : ""}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
