/**
 * Reports ▸ Candidate Billing Data (9 Dec 2026, user ask) — every Sales login.
 *
 *   Emp ID | Client | Resource Name | Billing Month | Hours | Days
 *   104    | Uno Minda | Aakash Malwade | Jul-26 | 176 | 31
 *
 * One row per timesheet (a person on a project for a month). Filters the way
 * Sales asks: the period (month · quarter · FY · custom months · all), client →
 * branch → project, resource, Sales owner / "only my deals", timesheet status
 * (Approved by default), invoiced or not, search; group by client / month /
 * resource / project / owner; copy as a table, CSV, Excel.
 * Server: `GET /api/reports/candidate-billing` (services/candidate_billing.py).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardCopy, Download, FileSpreadsheet, RefreshCw, Search, X,
} from "lucide-react";
import { crmGet, qs } from "../../api";
import { authFetch } from "../../../api/client";
import { CrmLink } from "../../routerHooks";
import { CONTROL, ICON_BTN, Tile } from "../../components/controlTower";
import { ErrorBox } from "../../components/ui";
import { useSessionState } from "../../lib/pageState";

export type BillingRow = {
  timesheet_id: number; emp_id: string | null; employee_id: number | null; resource: string | null;
  customer_id: number | null; client: string | null; branch_id: number | null; branch: string | null;
  project_id: number; project: string | null; month: string; billing_month: string; period: string | null;
  hours: number; billable_hours: number; days: number; status: string;
  invoice: string | null; invoice_state: "invoiced" | "proforma" | "none"; invoice_id: number | null;
  owner_id: number | null; owner: string | null;
};
type Totals = {
  rows: number; hours: number; billable_hours: number; days: number; people: number; clients: number;
  months: number; invoiced: number; not_invoiced: number;
};
type Opt = { id: number; name: string; customer_id?: number | null };
type Data = {
  window: { from: string | null; to: string | null; label: string; period: string };
  rows: BillingRow[]; totals: Totals;
  groups: { key: string | number | null; label: string; totals: Totals; row_ids: number[] }[];
  status_counts: Record<string, number>;
  options: { customers: Opt[]; branches: Opt[]; projects: Opt[]; employees: Opt[]; owners: Opt[];
             months: { key: string; label: string }[]; statuses: string[] };
};

export type BillingFilters = {
  period: "month" | "quarter" | "fy" | "custom" | "all"; month: string; from: string; to: string;
  customer: string; branch: string; project: string; employee: string; owner: string; mine: boolean;
  statuses: string[]; invoiced: "" | "yes" | "no" | "proforma"; search: string; minHours: string;
  sort: string; groupBy: "" | "customer" | "month" | "employee" | "project" | "owner" | "branch";
};

function thisMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export const EMPTY_FILTERS: BillingFilters = {
  period: "month", month: thisMonth(), from: "", to: "", customer: "", branch: "", project: "", employee: "",
  owner: "", mine: false, statuses: ["Approved"], invoiced: "", search: "", minHours: "", sort: "month_desc", groupBy: "",
};

const STATUS_LOOK: Record<string, string> = {
  Approved: "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:ring-emerald-800",
  Submitted: "bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:ring-sky-800",
  Draft: "bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700",
  Rejected: "bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:ring-rose-800",
};
const INVOICE_LOOK: Record<BillingRow["invoice_state"], string> = {
  invoiced: "text-emerald-700 dark:text-emerald-300",
  proforma: "text-amber-700 dark:text-amber-300",
  none: "text-muted",
};
const GROUP_WORDS: Record<NonNullable<BillingFilters["groupBy"]>, string> = {
  "": "No grouping", customer: "Client", month: "Billing month", employee: "Resource",
  project: "Project", owner: "Sales owner", branch: "Branch",
};
const SORT_WORDS: Record<string, string> = {
  month_desc: "Latest month first", month_asc: "Oldest month first", customer: "Client A–Z",
  employee: "Resource A–Z", hours: "Most hours", days: "Most days",
};

/** The request for the filters (PURE). */
export function billingQuery(f: BillingFilters, extra: Record<string, string> = {}): string {
  return qs({
    period: f.period,
    month: f.period === "month" || f.period === "quarter" || f.period === "fy" ? f.month : undefined,
    date_from: f.period === "custom" ? f.from : undefined,
    date_to: f.period === "custom" ? f.to : undefined,
    customer_id: f.customer || undefined, branch_id: f.branch || undefined, project_id: f.project || undefined,
    employee_id: f.employee || undefined, owner_id: f.mine ? undefined : f.owner || undefined,
    mine: f.mine ? "true" : undefined,
    status: f.statuses.length === 4 ? "all" : f.statuses.join(","),
    invoiced: f.invoiced || undefined, search: f.search.trim() || undefined,
    min_hours: f.minHours || undefined, sort: f.sort, group_by: f.groupBy || undefined, ...extra,
  });
}

/** How many filters beyond the period are on (PURE). */
export function activeCount(f: BillingFilters): number {
  return [f.customer, f.branch, f.project, f.employee, f.owner, f.invoiced, f.search.trim(), f.minHours]
    .filter(Boolean).length + (f.mine ? 1 : 0)
    + (f.statuses.length === 1 && f.statuses[0] === "Approved" ? 0 : 1);
}

/** "2026-07" moved by n months (PURE). */
export function shiftMonth(key: string, n: number): string {
  const [y, m] = key.split("-").map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
}

const num = (n: number) => Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const HEADERS = ["Emp ID", "Client", "Resource Name", "Billing Month", "Hours", "Days"];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The six columns as an HTML table (pastes into Outlook / Gmail) and as TSV (Excel). PURE. */
export function copyPayload(rows: BillingRow[]): { html: string; text: string } {
  const cells = (r: BillingRow) => [r.emp_id || "", r.client || "", r.resource || "", r.billing_month,
                                    num(r.hours), num(r.days)];
  const td = 'style="border:1px solid #9ca3af;padding:4px 8px;font-family:Calibri,Arial,sans-serif;font-size:11pt"';
  const th = 'style="border:1px solid #9ca3af;padding:4px 8px;background:#f3f4f6;text-align:left;font-family:Calibri,Arial,sans-serif;font-size:11pt"';
  const html = `<table style="border-collapse:collapse"><tr>${HEADERS.map((h) => `<th ${th}>${h}</th>`).join("")}</tr>`
    + rows.map((r) => `<tr>${cells(r).map((c) => `<td ${td}>${esc(c)}</td>`).join("")}</tr>`).join("") + "</table>";
  const text = [HEADERS.join("\t"), ...rows.map((r) => cells(r).join("\t"))].join("\n");
  return { html, text };
}

async function copyTable(rows: BillingRow[]): Promise<void> {
  const { html, text } = copyPayload(rows);
  const Ctor = (window as unknown as { ClipboardItem?: typeof ClipboardItem }).ClipboardItem;
  if (navigator.clipboard && Ctor) {
    try {
      await navigator.clipboard.write([new Ctor({ "text/html": new Blob([html], { type: "text/html" }),
                                                  "text/plain": new Blob([text], { type: "text/plain" }) })]);
      return;
    } catch { /* plain text below */ }
  }
  await navigator.clipboard.writeText(text);
}

const PAGE_SIZES = [25, 50, 100, 250];

export function CandidateBillingReport() {
  const [stored, setStored] = useSessionState<BillingFilters>("reports.candidateBilling", EMPTY_FILTERS);
  const f: BillingFilters = useMemo(() => ({ ...EMPTY_FILTERS, ...stored }), [stored]);
  const set = (patch: Partial<BillingFilters>) => setStored((prev) => ({ ...EMPTY_FILTERS, ...prev, ...patch }));
  const [searchBox, setSearchBox] = useState(f.search);
  const [more, setMore] = useState(activeCount(f) > 0);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const [busyFile, setBusyFile] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => { if (searchBox !== f.search) set({ search: searchBox }); }, 350);
    return () => window.clearTimeout(t);
  }, [searchBox]); // eslint-disable-line react-hooks/exhaustive-deps

  const query = billingQuery(f);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setData((await crmGet<Data>(`/api/reports/candidate-billing${query}`)).data); setPage(1); }
    catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [query]);
  useEffect(() => { void load(); }, [load, tick]);

  const download = async (format: "csv" | "xlsx") => {
    setBusyFile(format);
    try {
      const res = await authFetch(`/api/reports/candidate-billing${billingQuery(f, { format })}`);
      if (!res.ok) throw new Error(`Download failed (${res.status})`);
      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const name = /filename="([^"]+)"/.exec(cd)?.[1] || `candidate_billing.${format}`;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) { setError((e as Error).message); } finally { setBusyFile(""); }
  };

  const opts = data?.options;
  const projects = useMemo(() => (opts?.projects || []).filter((p) => !f.customer || String(p.customer_id) === f.customer),
    [opts, f.customer]);
  const branches = useMemo(() => (opts?.branches || []).filter((b) => !f.customer || String(b.customer_id) === f.customer),
    [opts, f.customer]);
  const rows = data?.rows || [];
  const byId = useMemo(() => new Map(rows.map((r) => [r.timesheet_id, r])), [rows]);
  const shown = rows.slice((page - 1) * pageSize, page * pageSize);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const t = data?.totals;

  const toggleStatus = (s: string) => {
    const has = f.statuses.includes(s);
    const next = has ? f.statuses.filter((x) => x !== s) : [...f.statuses, s];
    set({ statuses: next.length ? next : [s] });
  };
  const clearAll = () => { setSearchBox(""); setStored({ ...EMPTY_FILTERS, period: f.period, month: f.month, from: f.from, to: f.to }); };

  const chips: { label: string; clear: () => void }[] = [];
  const nameOf = (list: Opt[] | undefined, id: string) => list?.find((o) => String(o.id) === id)?.name || id;
  if (f.customer) chips.push({ label: `Client: ${nameOf(opts?.customers, f.customer)}`, clear: () => set({ customer: "", branch: "", project: "" }) });
  if (f.branch) chips.push({ label: `Branch: ${f.branch === "0" ? "No branch" : nameOf(opts?.branches, f.branch)}`, clear: () => set({ branch: "" }) });
  if (f.project) chips.push({ label: `Project: ${nameOf(opts?.projects, f.project)}`, clear: () => set({ project: "" }) });
  if (f.employee) chips.push({ label: `Resource: ${nameOf(opts?.employees, f.employee)}`, clear: () => set({ employee: "" }) });
  if (f.mine) chips.push({ label: "Only my deals", clear: () => set({ mine: false }) });
  if (f.owner && !f.mine) chips.push({ label: `Sales owner: ${nameOf(opts?.owners, f.owner)}`, clear: () => set({ owner: "" }) });
  if (f.invoiced) chips.push({ label: { yes: "Invoiced", no: "Not invoiced yet", proforma: "Proforma only" }[f.invoiced], clear: () => set({ invoiced: "" }) });
  if (f.minHours) chips.push({ label: `At least ${f.minHours} hours`, clear: () => set({ minHours: "" }) });
  if (f.search.trim()) chips.push({ label: `“${f.search.trim()}”`, clear: () => { setSearchBox(""); set({ search: "" }); } });
  if (!(f.statuses.length === 1 && f.statuses[0] === "Approved")) chips.push({ label: `Status: ${f.statuses.join(", ")}`, clear: () => set({ statuses: ["Approved"] }) });

  const segBtn = (on: boolean) => `px-3 py-1.5 text-xs font-semibold transition-colors ${on ? "bg-brand-600 text-white" : "text-secondary hover:bg-surface-2"}`;
  const stepper = f.period === "month" ? 1 : f.period === "quarter" ? 3 : f.period === "fy" ? 12 : 0;

  const renderRow = (r: BillingRow) => (
    <tr key={r.timesheet_id} className="border-t border-subtle hover:bg-surface-2/60">
      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs text-secondary">{r.emp_id || "—"}</td>
      <td className="px-3 py-2">
        {r.customer_id ? <CrmLink to={`customers/${r.customer_id}`} className="font-semibold text-primary hover:underline">{r.client}</CrmLink> : (r.client || "—")}
        {(r.branch || r.project) && <div className="text-[11px] text-muted">{[r.branch, r.project].filter(Boolean).join(" · ")}</div>}
      </td>
      <td className="px-3 py-2">
        {r.employee_id ? <CrmLink to={`employees/${r.employee_id}`} className="font-semibold text-primary hover:underline">{r.resource}</CrmLink> : (r.resource || "—")}
        {r.owner && <div className="text-[11px] text-muted">Sales: {r.owner}</div>}
      </td>
      <td className="whitespace-nowrap px-3 py-2">
        <span className="font-semibold text-primary">{r.billing_month}</span>
        {r.period && <div className="text-[11px] text-muted">{r.period}</div>}
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums font-semibold text-primary">{num(r.hours)}
        {r.billable_hours !== r.hours && <div className="text-[11px] font-normal text-muted">billable {num(r.billable_hours)}</div>}
      </td>
      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums font-semibold text-primary">{num(r.days)}</td>
      <td className="whitespace-nowrap px-3 py-2">
        <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS_LOOK[r.status] || STATUS_LOOK.Draft}`}>{r.status}</span>
        <div className="mt-0.5"><CrmLink to={`timesheets/${r.timesheet_id}`} className="text-[11px] text-brand-700 hover:underline dark:text-brand-300">Open timesheet</CrmLink></div>
      </td>
      <td className={`px-3 py-2 text-xs ${INVOICE_LOOK[r.invoice_state]}`}>
        {r.invoice_id ? <CrmLink to={`invoices/${r.invoice_id}`} className="font-semibold hover:underline">{r.invoice}</CrmLink> : "Not invoiced yet"}
      </td>
    </tr>
  );

  return (
    <div className="space-y-4">
      {/* -------- period + actions */}
      <section className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex overflow-hidden rounded-control ring-1 ring-subtle" role="radiogroup" aria-label="Period">
            {(["month", "quarter", "fy", "custom", "all"] as const).map((p) => (
              <button key={p} type="button" role="radio" aria-checked={f.period === p} className={segBtn(f.period === p)}
                onClick={() => set({ period: p })}>
                {{ month: "Month", quarter: "Quarter", fy: "Financial year", custom: "Custom months", all: "All time" }[p]}
              </button>
            ))}
          </div>
          {stepper > 0 && (
            <div className="inline-flex items-center gap-1">
              <button type="button" className={ICON_BTN} aria-label="Previous" onClick={() => set({ month: shiftMonth(f.month, -stepper) })}><ChevronLeft size={15} /></button>
              <input type="month" className={`${CONTROL} !w-40`} value={f.month} aria-label="Month"
                onChange={(e) => e.target.value && set({ month: e.target.value })} />
              <button type="button" className={ICON_BTN} aria-label="Next" onClick={() => set({ month: shiftMonth(f.month, stepper) })}><ChevronRight size={15} /></button>
            </div>
          )}
          {f.period === "custom" && (
            <div className="inline-flex items-center gap-2 text-xs text-muted">
              From <input type="month" className={`${CONTROL} !w-40`} value={f.from} onChange={(e) => set({ from: e.target.value })} aria-label="From month" />
              to <input type="month" className={`${CONTROL} !w-40`} value={f.to} onChange={(e) => set({ to: e.target.value })} aria-label="To month" />
            </div>
          )}
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 dark:bg-brand-900/30 dark:text-brand-300">
            {data?.window.label || "…"}
          </span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" className={ICON_BTN} onClick={() => setTick((x) => x + 1)} aria-label="Refresh"><RefreshCw size={15} className={loading ? "animate-spin" : ""} /></button>
            <button type="button" disabled={!rows.length}
              onClick={() => copyTable(rows).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 2000); }).catch(() => setError("Copy was blocked by the browser"))}
              className="inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-teal-600 to-cyan-600 px-3 py-1.5 text-xs font-semibold text-white shadow-raised disabled:opacity-50">
              {copied ? <Check size={13} /> : <ClipboardCopy size={13} />} {copied ? "Copied" : "Copy table"}
            </button>
            <button type="button" disabled={!rows.length || !!busyFile} onClick={() => void download("csv")}
              className="inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-semibold text-secondary ring-1 ring-subtle hover:bg-surface-2 disabled:opacity-50">
              <Download size={13} /> CSV
            </button>
            <button type="button" disabled={!rows.length || !!busyFile} onClick={() => void download("xlsx")}
              className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
              <FileSpreadsheet size={13} /> {busyFile === "xlsx" ? "Preparing…" : "Excel"}
            </button>
          </div>
        </div>

        {/* -------- main filters */}
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input type="text" className={`${CONTROL} w-full !pl-8`} placeholder="Emp ID, name, client, project, invoice…"
              value={searchBox} onChange={(e) => setSearchBox(e.target.value)} aria-label="Search" />
          </label>
          <select className={`${CONTROL} w-full`} value={f.customer} aria-label="Client"
            onChange={(e) => set({ customer: e.target.value, branch: "", project: "" })}>
            <option value="">All clients ({opts?.customers.length ?? 0})</option>
            {opts?.customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={`${CONTROL} w-full`} value={f.employee} aria-label="Resource" onChange={(e) => set({ employee: e.target.value })}>
            <option value="">All resources ({opts?.employees.length ?? 0})</option>
            {opts?.employees.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className={`${CONTROL} w-full`} value={f.groupBy} aria-label="Group by"
            onChange={(e) => { set({ groupBy: e.target.value as BillingFilters["groupBy"] }); setClosed(new Set()); }}>
            {Object.entries(GROUP_WORDS).map(([k, v]) => <option key={k} value={k}>{k ? `Group by ${v.toLowerCase()}` : v}</option>)}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted">Timesheet status</span>
          {["Approved", "Submitted", "Draft", "Rejected"].map((s) => {
            const on = f.statuses.includes(s);
            return (
              <button key={s} type="button" aria-pressed={on} onClick={() => toggleStatus(s)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 transition-colors ${on ? STATUS_LOOK[s] : "text-muted ring-subtle hover:bg-surface-2"}`}>
                {s} <span className="opacity-70">{data?.status_counts[s] ?? 0}</span>
              </button>
            );
          })}
          <span className="mx-1 h-4 w-px bg-subtle" aria-hidden />
          {(["", "no", "yes", "proforma"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={f.invoiced === v} onClick={() => set({ invoiced: v })}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${f.invoiced === v ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
              {{ "": "Invoiced or not", no: "Not invoiced yet", yes: "Invoiced", proforma: "Proforma only" }[v]}
            </button>
          ))}
          <label className="ml-1 inline-flex items-center gap-1.5 text-xs font-semibold text-secondary">
            <input type="checkbox" checked={f.mine} onChange={(e) => set({ mine: e.target.checked, owner: "" })} /> Only my deals
          </label>
          <button type="button" onClick={() => setMore((m) => !m)}
            className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
            More filters <ChevronDown size={13} className={more ? "rotate-180" : ""} />
          </button>
        </div>

        {more && (
          <div className="mt-3 grid gap-2 rounded-card bg-surface-2 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <select className={`${CONTROL} w-full`} value={f.branch} aria-label="Branch" onChange={(e) => set({ branch: e.target.value })}>
              <option value="">All branches</option>
              <option value="0">No branch on record</option>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select className={`${CONTROL} w-full`} value={f.project} aria-label="Project" onChange={(e) => set({ project: e.target.value })}>
              <option value="">All projects</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select className={`${CONTROL} w-full`} value={f.owner} disabled={f.mine} aria-label="Sales owner" onChange={(e) => set({ owner: e.target.value })}>
              <option value="">Every Sales owner</option>
              {opts?.owners.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <input type="number" min={0} className={`${CONTROL} w-full`} placeholder="At least N hours" value={f.minHours}
              aria-label="Minimum hours" onChange={(e) => set({ minHours: e.target.value })} />
            <select className={`${CONTROL} w-full`} value={f.sort} aria-label="Sort" onChange={(e) => set({ sort: e.target.value })}>
              {Object.entries(SORT_WORDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        )}

        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <button key={c.label} type="button" onClick={c.clear}
                className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300">
                {c.label} <X size={12} aria-hidden />
              </button>
            ))}
            <button type="button" onClick={clearAll} className="text-xs font-semibold text-muted hover:underline">Clear all</button>
          </div>
        )}
      </section>

      {error && <ErrorBox error={error} onRetry={() => setTick((x) => x + 1)} />}

      {/* -------- totals */}
      {t && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Tile label="Resources billed" value={num(t.people)} sub={`${t.rows} timesheet${t.rows === 1 ? "" : "s"}`} />
          <Tile label="Clients" value={num(t.clients)} sub={`${t.months} month${t.months === 1 ? "" : "s"}`} tone="neutral" />
          <Tile label="Hours" value={num(t.hours)} sub={`billable ${num(t.billable_hours)}`} tone="success" />
          <Tile label="Days" value={num(t.days)} sub="billable days" tone="success" />
          <Tile label="Not invoiced yet" value={num(t.not_invoiced)} sub={`${t.invoiced} invoiced`}
            tone={t.not_invoiced ? "warning" : "neutral"} active={f.invoiced === "no"}
            onClick={() => set({ invoiced: f.invoiced === "no" ? "" : "no" })} />
        </div>
      )}

      {/* -------- the table */}
      <section className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
        <div className="max-h-[70vh] overflow-auto">
          <table className="min-w-[960px] w-full text-sm">
            <thead className="sticky top-0 z-10 bg-[#1e3a8a] text-left text-[11px] font-bold uppercase tracking-wide text-white">
              <tr>
                <th className="px-3 py-2.5">Emp ID</th><th className="px-3 py-2.5">Client</th>
                <th className="px-3 py-2.5">Resource Name</th><th className="px-3 py-2.5">Billing Month</th>
                <th className="px-3 py-2.5 text-right">Hours</th><th className="px-3 py-2.5 text-right">Days</th>
                <th className="px-3 py-2.5">Timesheet</th><th className="px-3 py-2.5">Invoice</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data && <tr><td colSpan={8} className="px-3 py-10 text-center text-muted">Loading…</td></tr>}
              {data && !rows.length && (
                <tr><td colSpan={8} className="px-3 py-10 text-center text-muted">
                  No timesheets for {data.window.label} with these filters
                  {f.statuses.length === 1 && f.statuses[0] === "Approved" ? " — only Approved timesheets are shown; tick Submitted or Draft to see the rest." : "."}
                </td></tr>
              )}
              {f.groupBy && data?.groups.length
                ? data.groups.map((g) => {
                    const k = String(g.key);
                    const open = !closed.has(k);
                    return [
                      <tr key={`g-${k}`} className="cursor-pointer border-t border-subtle bg-surface-2"
                        onClick={() => setClosed((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; })}>
                        <td colSpan={4} className="px-3 py-2 text-sm font-bold text-primary">
                          <ChevronDown size={14} className={`mr-1 inline ${open ? "" : "-rotate-90"}`} aria-hidden />
                          {g.label} <span className="ml-2 text-xs font-semibold text-muted">{g.totals.people} resources · {g.totals.rows} rows</span>
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{num(g.totals.hours)}</td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">{num(g.totals.days)}</td>
                        <td colSpan={2} className="px-3 py-2 text-xs text-muted">{g.totals.not_invoiced} not invoiced</td>
                      </tr>,
                      ...(open ? g.row_ids.map((id) => byId.get(id)).filter((r): r is BillingRow => !!r).map(renderRow) : []),
                    ];
                  })
                : shown.map(renderRow)}
            </tbody>
            {t && rows.length > 0 && (
              <tfoot className="sticky bottom-0 bg-surface-2 text-sm font-bold text-primary">
                <tr className="border-t-2 border-subtle">
                  <td colSpan={4} className="px-3 py-2">Total · {t.people} resources · {t.rows} timesheets</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(t.hours)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{num(t.days)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {!f.groupBy && rows.length > PAGE_SIZES[0] && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle px-3 py-2 text-xs text-muted">
            <span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, rows.length)} of {rows.length}</span>
            <div className="flex items-center gap-2">
              Rows <select className={`${CONTROL} !w-20`} value={pageSize} aria-label="Rows per page"
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
                {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <button type="button" className={ICON_BTN} disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft size={14} /></button>
              {page} / {pages}
              <button type="button" className={ICON_BTN} disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </section>
      <p className="text-xs text-muted">
        One row per timesheet. Hours = hours worked on the sheet; Days = billable days (paid week-offs and holidays
        included where the client bills them). Billing Month is the timesheet&rsquo;s work month. Copy table, CSV and
        Excel take every row the filters keep.
      </p>
    </div>
  );
}
