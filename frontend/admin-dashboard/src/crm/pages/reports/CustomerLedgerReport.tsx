/**
 * Customer Ledger — one line per issued tax invoice, by invoice date (27 Nov 2026).
 *
 * User ask (a CA's mindset): "separate the Customer Ledger from Revenue; columns
 * Invoice Date · Invoice No. · Basic · GST · Grand Total · Received Amount · TDS;
 * based on the invoice date on the invoice; add every filter we may need".
 * Server: `GET /api/finance/reports/invoice-ledger` (services/customer_invoice_ledger.py)
 * — the figures are the ones the Invoices tabs and the CEO dashboard print.
 *
 * Reading order: period + customer scope → the money board (billed · GST ·
 * received · TDS · balance, opening → closing) → filter bar (+ More filters) →
 * the ledger table with group-by, totals row and CSV / Excel.
 *
 * 16 Dec 2026: an approval switch — Customer approved (the default) · Not approved
 * yet · All invoices — with counts; the opening balance, totals and the CSV / Excel
 * follow the choice, and an unapproved line carries a "Not approved" chip.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck, BookOpen, ChevronDown, ChevronRight, Clock3, Download, FileSpreadsheet, Filter, Layers, RefreshCw, Search, X,
} from "lucide-react";
import { authFetch } from "../../../api/client";
import { crmGet, qs } from "../../api";
import { CONTROL, Tile, inrCompact } from "../../components/controlTower";
import { ErrorBox, btnSecondary } from "../../components/ui";
import { CrmLink } from "../../router";
import { useActiveCustomers } from "../../lib/activeCustomers";
import { useSessionState } from "../../lib/pageState";
import { fmtDateShort } from "../../../lib/datetime";

/* ------------------------------------------------------------------ types */

export type LedgerRow = {
  invoice_id: number; invoice_date: string | null; invoice_number: string; proforma_number: string | null;
  customer_id: number | null; customer: string | null; branch_id: number | null; branch: string | null;
  project_id: number | null; project: string | null; employee_id: number | null; employee: string | null;
  po_id: number | null; po_number: string | null; month: string | null; month_label: string | null; period_label: string | null;
  owner_id: number | null; owner: string | null;
  basic: number; cgst: number; sgst: number; igst: number; gst: number; gst_type: "intra" | "inter" | "unknown";
  round_off: number; grand_total: number; received: number; received_on: string | null;
  tds_deducted: number; tds_received: number; tds_pending: number; tds_rate: number | null; tds_section: string | null;
  adjusted: number; balance: number; due_date: string | null; days_late: number;
  status_key: string; status_label: string; stage: string; irn: boolean; customer_approved: boolean; settled: boolean;
  /** 18 Dec 2026 — a dollar invoice: every amount on the line is in RUPEES at the
      invoice's rate; this is what the customer's copy says. */
  currency?: string | null;
  foreign?: { currency: string; rate: number | null; grand_total: number; balance: number } | null;
};

/** "USD 8,640.00 at ₹91.9857" — the customer's copy of a line shown in rupees. PURE. */
export function foreignWords(f: LedgerRow["foreign"]): string {
  if (!f) return "";
  const amt = Number(f.grand_total || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return f.rate ? `${f.currency} ${amt} at ₹${f.rate}` : `${f.currency} ${amt}`;
}
export type LedgerTotals = {
  basic: number; cgst: number; sgst: number; igst: number; gst: number; round_off: number; grand_total: number;
  received: number; tds_deducted: number; tds_received: number; tds_pending: number; adjusted: number; balance: number;
  invoices: number; paid: number; overdue: number; overdue_amount: number; collected: number; collection_pct: number | null;
};
type Opt = { id: number; name: string };
type Options = {
  customers: Opt[]; branches: Opt[]; projects: (Opt & { customer_id: number | null })[]; employees: Opt[]; pos: Opt[];
  owners: Opt[]; months: { key: string; label: string }[]; statuses: { key: string; label: string }[];
  stages: { key: string; label: string }[]; gst_types: { key: string; label: string }[]; tds: { key: string; label: string }[];
};
/** 17 Dec 2026 — TDS the way Finance reads its "TDS receivable": opening pending +
 * deducted − received (Form 16A) = closing pending from the client. */
export type TdsClosing = { opening_pending: number; deducted: number; received: number; closing_pending: number };

/** PURE — the server's TDS closing, else worked out the same way (older server: no opening). */
export function tdsClosingOf(r: { opening: { tds_pending?: number }; totals: Pick<LedgerTotals, "tds_deducted" | "tds_received">; tds_closing?: TdsClosing }, withOpening = true): TdsClosing {
  if (r.tds_closing) return r.tds_closing;
  const op = withOpening ? Math.round(Number(r.opening.tds_pending || 0) * 100) / 100 : 0;
  const ded = Number(r.totals.tds_deducted || 0);
  const got = Number(r.totals.tds_received || 0);
  return { opening_pending: op, deducted: ded, received: got, closing_pending: Math.round((op + ded - got) * 100) / 100 };
}

type ApprovalPart = { invoices: number; grand_total: number; balance: number };
type Report = {
  title: string; window: { from: string | null; to: string | null; as_of: string };
  opening: { invoices: number; billed: number; balance: number; tds_pending?: number }; totals: LedgerTotals; closing_balance: number;
  tds_closing?: TdsClosing;
  options: Options; rows: LedgerRow[]; groups?: { key: number | string; label: string; rows: LedgerRow[]; totals: LedgerTotals }[];
  total: number; page: number; limit: number; all_count: number;
  approval?: { all: ApprovalPart; approved: ApprovalPart; not_approved: ApprovalPart };
};

export type PeriodMode = "fy" | "quarter" | "month" | "custom" | "all";
export type LedgerFilters = {
  mode: PeriodMode; anchor: string; from: string; to: string;
  customer_id: string; branch_id: string; project_id: string; employee_id: string; po_id: string; owner_id: string;
  status: string[]; stage: string[]; gst_type: string; tds: string; amount_min: string; amount_max: string;
  days_late_min: string; irn: string; approved: string; due_from: string; due_to: string; search: string;
  sort: string; group_by: string; page_size: number;
};

const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const EMPTY_LEDGER_FILTERS: LedgerFilters = {
  mode: "fy", anchor: isoDay(new Date()), from: "", to: "",
  customer_id: "", branch_id: "", project_id: "", employee_id: "", po_id: "", owner_id: "",
  status: [], stage: [], gst_type: "", tds: "", amount_min: "", amount_max: "", days_late_min: "", irn: "", approved: "true",
  due_from: "", due_to: "", search: "", sort: "date", group_by: "", page_size: 50,
};

/* ------------------------------------------------------------------ pure */

/** The query the server gets. Custom dates win; "all" sends no window. PURE. */
export function ledgerQuery(f: LedgerFilters, page = 1): Record<string, string | number | undefined> {
  const q: Record<string, string | number | undefined> = {
    customer_id: f.customer_id || undefined, branch_id: f.branch_id || undefined, project_id: f.project_id || undefined,
    employee_id: f.employee_id || undefined, po_id: f.po_id || undefined, owner_id: f.owner_id || undefined,
    status: f.status.join(",") || undefined, stage: f.stage.join(",") || undefined,
    gst_type: f.gst_type || undefined, tds: f.tds || undefined,
    amount_min: f.amount_min || undefined, amount_max: f.amount_max || undefined,
    days_late_min: f.days_late_min || undefined, irn: f.irn || undefined, approved: f.approved || undefined,
    due_from: f.due_from || undefined, due_to: f.due_to || undefined, search: f.search.trim() || undefined,
    sort: f.sort !== "date" ? f.sort : undefined, group_by: f.group_by || undefined,
    page, limit: f.page_size,
  };
  if (f.mode === "custom") { q.date_from = f.from || undefined; q.date_to = f.to || undefined; }
  else if (f.mode !== "all") { q.period = f.mode; q.anchor = f.anchor || undefined; }
  return q;
}

/** How many narrowing filters are on (period and sort never count). PURE. */
export function activeFilterCount(f: LedgerFilters): number {
  let n = 0;
  for (const k of ["customer_id", "branch_id", "project_id", "employee_id", "po_id", "owner_id", "gst_type", "tds",
    "amount_min", "amount_max", "days_late_min", "irn", "due_from", "due_to"] as const) if (f[k]) n += 1;
  if (f.status.length) n += 1;
  if (f.stage.length) n += 1;
  if (f.search.trim()) n += 1;
  return n;
}

/** The three views of the approval switch (16 Dec 2026). `approved` is the filter
 *  value the server gets: "true" · "false" · "" (all). */
export const APPROVAL_VIEWS = [
  { key: "true", part: "approved", label: "Customer approved", hint: "Ready to map payments" },
  { key: "false", part: "not_approved", label: "Not approved yet", hint: "Waiting for Sales to confirm" },
  { key: "", part: "all", label: "All invoices", hint: "Approved and not approved" },
] as const;

/** What the downloads hold, in words. PURE. */
export function approvalViewWords(approved: string): string {
  return approved === "true" ? "customer approved invoices only"
    : approved === "false" ? "invoices not yet approved by the customer" : "all invoices (approved and not)";
}

/** The FY label of an anchor day — "FY 2026-27". PURE. */
export function fyLabelOf(anchor: string): string {
  const d = new Date(anchor);
  if (Number.isNaN(d.getTime())) return "FY";
  const y = d.getMonth() + 1 >= 4 ? d.getFullYear() : d.getFullYear() - 1;
  return `FY ${y}-${String(y + 1).slice(-2)}`;
}

/** Move the anchor one period either way. PURE. */
export function shiftAnchor(anchor: string, mode: PeriodMode, dir: 1 | -1): string {
  const d = new Date(anchor);
  if (Number.isNaN(d.getTime())) return anchor;
  const months = mode === "fy" ? 12 : mode === "quarter" ? 3 : 1;
  d.setDate(1);
  d.setMonth(d.getMonth() + dir * months);
  return isoDay(d);
}

export const money = (n: number | null | undefined, dash = "—") =>
  n == null ? dash : n === 0 ? "0.00" : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ------------------------------------------------------------------ page */

export function CustomerLedgerReport() {
  const [f, setF] = useSessionState<LedgerFilters>("reports.ledger.v2", EMPTY_LEDGER_FILTERS);
  // Memoised on purpose (16 Dec 2026): a fresh object every render made `query`,
  // `load` and the fetch effect run again after every response — an endless
  // stream of ledger requests that took the server down.
  const filters: LedgerFilters = useMemo(() => ({ ...EMPTY_LEDGER_FILTERS, ...f }), [f]);
  const set = (patch: Partial<LedgerFilters>) => setF((p) => ({ ...EMPTY_LEDGER_FILTERS, ...p, ...patch }));
  const [page, setPage] = useState(1);
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [more, setMore] = useSessionState<boolean>("reports.ledger.more", false);
  const [search, setSearch] = useState(filters.search);
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const customers = useActiveCustomers(filters.customer_id, { includeInactive: true });
  const query = useMemo(() => ledgerQuery(filters, page), [filters, page]);

  useEffect(() => {
    const t = setTimeout(() => { if (search.trim() !== filters.search.trim()) { set({ search }); setPage(1); } }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const r = await crmGet<Report>(`/api/finance/reports/invoice-ledger${qs(query)}`);
      setReport(r.data);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
  }, [query]);
  useEffect(() => { void load(); }, [load]);

  const download = async (format: "csv" | "xlsx") => {
    const res = await authFetch(`/api/finance/reports/invoice-ledger${qs({ ...query, format, page: undefined, limit: undefined })}`);
    if (!res.ok) { setError(`Download failed (${res.status})`); return; }
    const blob = await res.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    const cd = res.headers.get("Content-Disposition") || "";
    a.download = /filename="([^"]+)"/.exec(cd)?.[1] || `customer-ledger.${format}`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(href);
  };

  const opt = report?.options;
  const projects = (opt?.projects || []).filter((p) => !filters.customer_id || String(p.customer_id) === filters.customer_id);
  const nActive = activeFilterCount(filters);
  const chips: { label: string; clear: () => void }[] = [];
  const nameOf = (list: Opt[] | undefined, id: string) => list?.find((x) => String(x.id) === id)?.name || `#${id}`;
  if (filters.customer_id) chips.push({ label: `Customer: ${customers.find((c) => String(c.id) === filters.customer_id)?.name || nameOf(opt?.customers, filters.customer_id)}`, clear: () => set({ customer_id: "", branch_id: "", project_id: "" }) });
  if (filters.branch_id) chips.push({ label: `Branch: ${filters.branch_id === "0" ? "No branch on record" : nameOf(opt?.branches, filters.branch_id)}`, clear: () => set({ branch_id: "" }) });
  if (filters.project_id) chips.push({ label: `Project: ${nameOf(opt?.projects, filters.project_id)}`, clear: () => set({ project_id: "" }) });
  if (filters.employee_id) chips.push({ label: `Employee: ${nameOf(opt?.employees, filters.employee_id)}`, clear: () => set({ employee_id: "" }) });
  if (filters.po_id) chips.push({ label: `PO: ${nameOf(opt?.pos, filters.po_id)}`, clear: () => set({ po_id: "" }) });
  if (filters.owner_id) chips.push({ label: `Sales owner: ${nameOf(opt?.owners, filters.owner_id)}`, clear: () => set({ owner_id: "" }) });
  if (filters.status.length) chips.push({ label: `Status: ${filters.status.map((k) => opt?.statuses.find((s) => s.key === k)?.label || k).join(", ")}`, clear: () => set({ status: [] }) });
  if (filters.stage.length) chips.push({ label: `Stage: ${filters.stage.map((k) => opt?.stages.find((s) => s.key === k)?.label || k).join(", ")}`, clear: () => set({ stage: [] }) });
  if (filters.gst_type) chips.push({ label: filters.gst_type === "intra" ? "CGST + SGST" : "IGST", clear: () => set({ gst_type: "" }) });
  if (filters.tds) chips.push({ label: `TDS: ${opt?.tds.find((t) => t.key === filters.tds)?.label || filters.tds}`, clear: () => set({ tds: "" }) });
  if (filters.amount_min || filters.amount_max) chips.push({ label: `Grand total ${filters.amount_min ? `≥ ₹${filters.amount_min}` : ""} ${filters.amount_max ? `≤ ₹${filters.amount_max}` : ""}`.trim(), clear: () => set({ amount_min: "", amount_max: "" }) });
  if (filters.days_late_min) chips.push({ label: `${filters.days_late_min}+ days late`, clear: () => set({ days_late_min: "" }) });
  if (filters.irn) chips.push({ label: filters.irn === "true" ? "IRN recorded" : "IRN missing", clear: () => set({ irn: "" }) });
  if (filters.due_from || filters.due_to) chips.push({ label: `Due ${filters.due_from ? `from ${fmtDateShort(filters.due_from)}` : ""} ${filters.due_to ? `to ${fmtDateShort(filters.due_to)}` : ""}`.trim(), clear: () => set({ due_from: "", due_to: "" }) });
  if (filters.search.trim()) chips.push({ label: `“${filters.search.trim()}”`, clear: () => { setSearch(""); set({ search: "" }); } });

  const periodLabel = filters.mode === "all" ? "All time"
    : filters.mode === "custom" ? `${filters.from ? fmtDateShort(filters.from) : "start"} → ${filters.to ? fmtDateShort(filters.to) : "today"}`
      : filters.mode === "fy" ? fyLabelOf(filters.anchor)
        : filters.mode === "quarter" ? `Quarter of ${new Date(filters.anchor).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}`
          : new Date(filters.anchor).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  const t = report?.totals;
  const tc = report ? tdsClosingOf(report, filters.mode !== "all") : null;
  const toggleGroup = (k: string) => setOpenGroups((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <div className="space-y-4">
      {/* ---------- period + scope ---------- */}
      <div className="rounded-card border border-subtle bg-surface-1 p-4 shadow-raised">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-control bg-gradient-to-br from-rose-500 to-pink-600 text-[#fff] shadow-raised"><BookOpen size={17} /></span>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted">Customer ledger · by invoice date</div>
              <div className="text-sm font-bold text-primary">{periodLabel}{report ? ` · as of ${fmtDateShort(report.window.as_of)}` : ""}</div>
            </div>
          </div>
          <div className="inline-flex items-center gap-1 rounded-control border border-subtle bg-surface-2 p-1" role="radiogroup" aria-label="Period">
            {([["fy", "Financial year"], ["quarter", "Quarter"], ["month", "Month"], ["custom", "Custom dates"], ["all", "All time"]] as [PeriodMode, string][]).map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={filters.mode === k} onClick={() => { set({ mode: k }); setPage(1); }}
                className={`rounded-control px-3 py-1.5 text-xs font-semibold ${filters.mode === k ? "bg-surface-1 text-primary shadow-raised" : "text-secondary hover:text-primary"}`}>{l}</button>
            ))}
          </div>
          {filters.mode !== "custom" && filters.mode !== "all" && (
            <div className="inline-flex items-center gap-1">
              <button type="button" className={btnSecondary} aria-label="Previous period" onClick={() => { set({ anchor: shiftAnchor(filters.anchor, filters.mode, -1) }); setPage(1); }}>‹</button>
              {filters.mode === "fy"
                ? (
                  <select className={CONTROL} value={fyLabelOf(filters.anchor)} aria-label="Financial year"
                    onChange={(e) => { const y = Number(e.target.value.slice(3, 7)); set({ anchor: `${y}-04-01` }); setPage(1); }}>
                    {Array.from({ length: 7 }, (_, i) => { const y = new Date().getFullYear() - i + (new Date().getMonth() + 1 >= 4 ? 0 : -1); return `FY ${y}-${String(y + 1).slice(-2)}`; })
                      .map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                )
                : <input type="month" className={CONTROL} value={filters.anchor.slice(0, 7)} aria-label="Month"
                    onChange={(e) => { if (e.target.value) { set({ anchor: `${e.target.value}-01` }); setPage(1); } }} />}
              <button type="button" className={btnSecondary} aria-label="Next period" onClick={() => { set({ anchor: shiftAnchor(filters.anchor, filters.mode, 1) }); setPage(1); }}>›</button>
            </div>
          )}
          {filters.mode === "custom" && (
            <div className="inline-flex items-center gap-2 text-xs text-secondary">
              <input type="date" className={CONTROL} value={filters.from} max={filters.to || undefined} onChange={(e) => { set({ from: e.target.value }); setPage(1); }} aria-label="From" />
              <span>to</span>
              <input type="date" className={CONTROL} value={filters.to} min={filters.from || undefined} onChange={(e) => { set({ to: e.target.value }); setPage(1); }} aria-label="To" />
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            <button type="button" className={btnSecondary} onClick={() => void load()} disabled={loading}><RefreshCw size={14} /> Refresh</button>
            <button type="button" className={btnSecondary} onClick={() => void download("csv")} disabled={!report || report.total === 0} title={`Downloads ${approvalViewWords(filters.approved)}`}><Download size={14} /> CSV</button>
            <button type="button" className="inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-2 text-xs font-bold text-[#fff] shadow-raised hover:brightness-110 disabled:opacity-50"
              onClick={() => void download("xlsx")} disabled={!report || report.total === 0} title={`Downloads ${approvalViewWords(filters.approved)}`}><FileSpreadsheet size={14} /> Excel</button>
          </div>
        </div>
        <ApprovalSwitch value={filters.approved} counts={report?.approval} onChange={(v) => { set({ approved: v }); setPage(1); }} />
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-secondary">Customer</span>
            <select className={`${CONTROL} min-w-[220px]`} value={filters.customer_id} onChange={(e) => { set({ customer_id: e.target.value, branch_id: "", project_id: "" }); setPage(1); }}>
              <option value="">All customers</option>
              {customers.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-secondary">Branch</span>
            <select className={`${CONTROL} min-w-[170px]`} value={filters.branch_id} onChange={(e) => { set({ branch_id: e.target.value }); setPage(1); }}>
              <option value="">All branches</option>
              {(opt?.branches || []).map((b) => <option key={b.id} value={String(b.id)}>{b.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-secondary">Project</span>
            <select className={`${CONTROL} min-w-[170px]`} value={filters.project_id} onChange={(e) => { set({ project_id: e.target.value }); setPage(1); }}>
              <option value="">All projects</option>
              {projects.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold text-secondary">Employee</span>
            <select className={`${CONTROL} min-w-[170px]`} value={filters.employee_id} onChange={(e) => { set({ employee_id: e.target.value }); setPage(1); }}>
              <option value="">All employees</option>
              {(opt?.employees || []).map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
          </label>
          <label className="relative block min-w-[220px] flex-1">
            <span className="mb-1 block text-[11px] font-semibold text-secondary">Search</span>
            <Search size={14} className="pointer-events-none absolute left-2.5 top-[31px] text-muted" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Invoice / PI / PO number, project, employee, customer…"
              className={`${CONTROL} w-full pl-8`} aria-label="Search" />
          </label>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-xs font-semibold ring-1 ring-inset ${more || nActive ? "bg-brand-600 text-white ring-brand-600" : "text-secondary ring-subtle hover:bg-surface-2"}`}>
            <Filter size={13} /> More filters{nActive ? ` (${nActive})` : ""} <ChevronDown size={13} className={more ? "rotate-180" : ""} />
          </button>
        </div>
        {more && (
          <div className="mt-3 grid gap-3 rounded-card border border-dashed border-subtle bg-surface-2 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <Multi label="Payment status" value={filters.status} options={opt?.statuses || []} onChange={(v) => { set({ status: v }); setPage(1); }} />
            <Multi label="Where it stands" value={filters.stage} options={opt?.stages || []} onChange={(v) => { set({ stage: v }); setPage(1); }} />
            <Sel label="GST type" value={filters.gst_type} onChange={(v) => { set({ gst_type: v }); setPage(1); }} options={[["", "Any"], ...(opt?.gst_types || []).map((g) => [g.key, g.label] as [string, string])]} />
            <Sel label="TDS" value={filters.tds} onChange={(v) => { set({ tds: v }); setPage(1); }} options={[["", "Any"], ...(opt?.tds || []).map((g) => [g.key, g.label] as [string, string])]} />
            <Sel label="Purchase order" value={filters.po_id} onChange={(v) => { set({ po_id: v }); setPage(1); }} options={[["", "Any PO"], ...(opt?.pos || []).map((g) => [String(g.id), g.name] as [string, string])]} />
            <Sel label="Sales owner" value={filters.owner_id} onChange={(v) => { set({ owner_id: v }); setPage(1); }} options={[["", "Anyone"], ...(opt?.owners || []).map((g) => [String(g.id), g.name] as [string, string])]} />
            <Sel label="e-Invoice (IRN)" value={filters.irn} onChange={(v) => { set({ irn: v }); setPage(1); }} options={[["", "Any"], ["true", "IRN recorded"], ["false", "IRN missing"]]} />
            <label className="block"><span className="mb-1 block text-[11px] font-semibold text-secondary">Grand total from ₹</span>
              <input type="number" className={`${CONTROL} w-full`} value={filters.amount_min} onChange={(e) => { set({ amount_min: e.target.value }); setPage(1); }} /></label>
            <label className="block"><span className="mb-1 block text-[11px] font-semibold text-secondary">Grand total up to ₹</span>
              <input type="number" className={`${CONTROL} w-full`} value={filters.amount_max} onChange={(e) => { set({ amount_max: e.target.value }); setPage(1); }} /></label>
            <Sel label="Days late at least" value={filters.days_late_min} onChange={(v) => { set({ days_late_min: v }); setPage(1); }} options={[["", "Any"], ["1", "1+"], ["30", "30+"], ["60", "60+"], ["90", "90+"], ["180", "180+"]]} />
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="mb-1 block text-[11px] font-semibold text-secondary">Due from</span>
                <input type="date" className={`${CONTROL} w-full`} value={filters.due_from} onChange={(e) => { set({ due_from: e.target.value }); setPage(1); }} /></label>
              <label className="block"><span className="mb-1 block text-[11px] font-semibold text-secondary">Due to</span>
                <input type="date" className={`${CONTROL} w-full`} value={filters.due_to} onChange={(e) => { set({ due_to: e.target.value }); setPage(1); }} /></label>
            </div>
          </div>
        )}
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <button key={c.label} type="button" onClick={() => { c.clear(); setPage(1); }}
                className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-200 dark:ring-brand-800">
                {c.label} <X size={11} />
              </button>
            ))}
            <button type="button" className="text-xs font-semibold text-muted hover:underline"
              onClick={() => { setSearch(""); set({ ...EMPTY_LEDGER_FILTERS, mode: filters.mode, anchor: filters.anchor, from: filters.from, to: filters.to, sort: filters.sort, group_by: filters.group_by, page_size: filters.page_size, approved: filters.approved }); setPage(1); }}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {error && <ErrorBox error={error} onRetry={() => void load()} />}

      {filters.approved === "false" && report && report.total > 0 && (
        <div className="flex items-start gap-2 rounded-card border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-900/20 dark:text-amber-200">
          <Clock3 size={16} className="mt-0.5 shrink-0" />
          <div>
            <b>{report.total} invoice{report.total === 1 ? "" : "s"} ({inrCompact(report.totals.grand_total)}) still waiting for the customer's approval.</b>{" "}
            The Sales Manager / Sales Head confirms each one from My Tasks ▸ Confirm with customer. Only then do they move to the approved ledger and
            can take a payment. Download this list in Excel to send it to Sales.
          </div>
        </div>
      )}

      {/* ---------- money board ---------- */}
      {report && t && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Tile label="Opening balance" value={inrCompact(report.opening.balance)} sub={filters.mode === "all" ? "no earlier invoices" : `${report.opening.invoices} earlier invoice${report.opening.invoices === 1 ? "" : "s"} still open`} tone="neutral" />
          <Tile label="Billed (Basic)" value={inrCompact(t.basic)} sub={`${t.invoices} invoice${t.invoices === 1 ? "" : "s"} · GST ${inrCompact(t.gst)}`} />
          <Tile label="Grand total" value={inrCompact(t.grand_total)} sub={`CGST ${inrCompact(t.cgst)} · SGST ${inrCompact(t.sgst)} · IGST ${inrCompact(t.igst)}`} tone="brand" />
          <Tile label="Received" value={inrCompact(t.received)} sub={t.collection_pct != null ? `${t.collection_pct}% collected incl. TDS` : "cash mapped to these invoices"} tone="success" />
          <Tile label="TDS" value={inrCompact(t.tds_deducted)} sub={`${inrCompact(t.tds_received)} received (16A) · closing ${inrCompact(tc!.closing_pending)} pending`} tone={tc!.closing_pending > 0 ? "warning" : "neutral"} />
          <Tile label="Closing balance" value={inrCompact(report.closing_balance)} sub={t.overdue ? `${t.overdue} overdue · ${inrCompact(t.overdue_amount)}` : "nothing overdue"} tone={t.overdue ? "danger" : "neutral"} />
        </div>
      )}

      {/* ---------- table ---------- */}
      <div className="rounded-card border border-subtle bg-surface-1 shadow-raised">
        <div className="flex flex-wrap items-center gap-2 border-b border-subtle px-4 py-2.5">
          <span className="text-sm font-bold text-primary">{report ? `${report.total} invoice${report.total === 1 ? "" : "s"}` : "Ledger"}</span>
          {report && report.total !== report.all_count && <span className="text-xs text-muted">of {report.all_count} in the period</span>}
          <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1 text-secondary">Group by
              <select className={`${CONTROL} !h-8`} value={filters.group_by} onChange={(e) => { set({ group_by: e.target.value }); setPage(1); setOpenGroups(new Set()); }}>
                <option value="">None</option><option value="customer">Customer</option><option value="branch">Branch</option>
                <option value="project">Project</option><option value="employee">Employee</option><option value="month">Work month</option><option value="owner">Sales owner</option>
              </select>
            </label>
            <label className="inline-flex items-center gap-1 text-secondary">Sort
              <select className={`${CONTROL} !h-8`} value={filters.sort} onChange={(e) => { set({ sort: e.target.value }); setPage(1); }}>
                <option value="date">Invoice date, oldest first</option><option value="date_desc">Invoice date, newest first</option>
                <option value="number">Invoice number</option><option value="customer">Customer</option>
                <option value="grand">Grand total, largest first</option><option value="balance">Balance, largest first</option><option value="days_late">Most days late first</option>
              </select>
            </label>
            {!filters.group_by && (
              <label className="inline-flex items-center gap-1 text-secondary">Rows
                <select className={`${CONTROL} !h-8`} value={filters.page_size} onChange={(e) => { set({ page_size: Number(e.target.value) }); setPage(1); }}>
                  {[25, 50, 100, 250, 500].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>
        {loading && !report ? <div className="p-6 text-sm text-muted">Loading the ledger…</div> : report && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-xs">
              <thead className="sticky top-0 z-[1] bg-[#1e3a8a] text-[#fff]">
                <tr>
                  <Th>Invoice Date</Th><Th>Invoice No.</Th><Th>Employee</Th><Th>Work month</Th>
                  <Th right>Basic</Th><Th right>CGST</Th><Th right>SGST</Th><Th right>IGST</Th><Th right>Grand Total</Th>
                  <Th right>Received</Th><Th right>TDS</Th><Th right>Balance</Th>
                </tr>
              </thead>
              <tbody>
                {filters.group_by && report.groups ? report.groups.map((g) => {
                  const k = String(g.key);
                  const open = openGroups.has(k);
                  return (
                    <GroupRows key={k} label={g.label} totals={g.totals} open={open} onToggle={() => toggleGroup(k)}>
                      {open && g.rows.map((r) => <Row key={r.invoice_id} r={r} markApproval={filters.approved === ""} />)}
                    </GroupRows>
                  );
                }) : report.rows.map((r) => <Row key={r.invoice_id} r={r} markApproval={filters.approved === ""} />)}
                {report.total === 0 && (
                  <tr><td colSpan={12} className="p-8 text-center text-sm text-muted">No invoice matches — widen the period or clear a filter.</td></tr>
                )}
              </tbody>
              {report.total > 0 && (
                <tfoot className="border-t-2 border-subtle bg-surface-2 font-bold text-primary">
                  <tr>
                    <td className="px-3 py-2" colSpan={4}>Total · {t!.invoices} invoices</td>
                    <Td right>{money(t!.basic)}</Td><Td right>{money(t!.cgst)}</Td><Td right>{money(t!.sgst)}</Td><Td right>{money(t!.igst)}</Td>
                    <Td right>{money(t!.grand_total)}</Td><Td right>{money(t!.received)}</Td>
                    <Td right>{money(t!.tds_deducted)}<span className="block text-[10px] font-normal text-muted">{money(t!.tds_received)} received (16A)</span></Td>
                    <Td right>{money(t!.balance)}</Td>
                  </tr>
                  {/* 17 Dec 2026 — TDS closing as Finance reads it: opening pending + deducted − received (16A). */}
                  <tr className="border-t border-subtle bg-amber-50/70 text-amber-900 dark:bg-amber-950/25 dark:text-amber-100">
                    <td className="px-3 py-2" colSpan={4}>TDS closing<span className="block text-[10px] font-normal">pending from client (TDS receivable)</span></td>
                    <td className="px-3 py-2 text-right font-normal tabular-nums" colSpan={6}>
                      {tc!.opening_pending ? <>Opening pending {money(tc!.opening_pending)} + </> : null}TDS deducted {money(tc!.deducted)} − received (Form 16A) {money(tc!.received)} =
                    </td>
                    <Td right className={tc!.closing_pending > 0 ? "text-amber-700 dark:text-amber-300" : ""}>{money(tc!.closing_pending)}</Td>
                    <td />
                  </tr>
                  <tr className="border-t border-subtle">
                    <td className="px-3 py-2" colSpan={4}>Closing balance<span className="block text-[10px] font-normal text-muted">still to collect in cash</span></td>
                    <td className="px-3 py-2 text-right font-normal tabular-nums text-secondary" colSpan={6}>
                      {report.opening.balance ? <>Opening {money(report.opening.balance)} + </> : null}balance on these invoices {money(t!.balance)} =
                    </td>
                    <Td right className="text-muted">{money(tc!.closing_pending)}<span className="block text-[10px] font-normal">TDS pending</span></Td>
                    <Td right className={report.closing_balance > 0 ? "text-rose-700 dark:text-rose-300" : ""}>{money(report.closing_balance)}</Td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
        {report && !filters.group_by && report.total > report.limit && (
          <div className="flex items-center justify-between gap-2 border-t border-subtle px-4 py-2 text-xs text-secondary">
            <span>Showing {(report.page - 1) * report.limit + 1}–{Math.min(report.page * report.limit, report.total)} of {report.total}</span>
            <div className="flex gap-1">
              <button type="button" className={btnSecondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <button type="button" className={btnSecondary} disabled={page * report.limit >= report.total} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>
        )}
      </div>
      <p className="text-[11px] text-muted">
        Every line is an issued tax invoice (Proformas are not invoices) on its invoice date — by default only the ones the customer has
        approved; switch to "Not approved yet" to see the rest. The opening balance, totals and the CSV / Excel follow that choice. Basic = value before GST; GST split by the buyer's state
        (CGST + SGST within Maharashtra, IGST outside); Received = cash mapped to the invoice; TDS = booked on it, with what came in on Form 16A;
        Balance = grand total − received − TDS − settled adjustment. Opening + billed − received − TDS − adjusted = closing, over the lines shown. A dollar invoice is counted in rupees at the exchange rate on the invoice (its Rupees Invoice); the dollar amount is shown under the invoice number. TDS closing = opening TDS pending + TDS deducted − TDS received (Form 16A) — what the clients still owe as TDS certificates.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ bits */

function ApprovalSwitch({ value, counts, onChange }: { value: string; counts?: Report["approval"]; onChange: (v: string) => void }) {
  const look: Record<string, { icon: React.ReactNode; on: string; num: string }> = {
    true: { icon: <BadgeCheck size={16} />, on: "border-emerald-500 bg-emerald-50 ring-emerald-500 dark:bg-emerald-900/20", num: "text-emerald-700 dark:text-emerald-300" },
    false: { icon: <Clock3 size={16} />, on: "border-amber-500 bg-amber-50 ring-amber-500 dark:bg-amber-900/20", num: "text-amber-700 dark:text-amber-300" },
    "": { icon: <Layers size={16} />, on: "border-brand-500 bg-brand-50 ring-brand-500 dark:bg-brand-900/20", num: "text-brand-700 dark:text-brand-300" },
  };
  return (
    <div className="mt-3">
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Customer approval">
        {APPROVAL_VIEWS.map((v) => {
          const on = value === v.key;
          const c = counts?.[v.part];
          const l = look[v.key];
          return (
            <button key={v.key || "all"} type="button" role="radio" aria-checked={on} onClick={() => onChange(v.key)}
              className={`flex items-center gap-3 rounded-card border px-3 py-2 text-left transition ${on ? `${l.on} ring-1` : "border-subtle bg-surface-1 hover:bg-surface-2"}`}>
              <span className={on ? l.num : "text-muted"}>{l.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-primary">{v.label}</span>
                <span className="block text-[11px] text-muted">{c ? `${inrCompact(c.grand_total)} · ${inrCompact(c.balance)} open` : v.hint}</span>
              </span>
              <span className={`text-lg font-bold tabular-nums ${on ? l.num : "text-secondary"}`}>{c ? c.invoices : "—"}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-1 text-[11px] text-muted">Showing {approvalViewWords(value)} — the CSV and Excel download exactly this.</p>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return <th className={`whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wide ${right ? "text-right" : "text-left"}`}>{children}</th>;
}
function Td({ children, right, className = "" }: { children: React.ReactNode; right?: boolean; className?: string }) {
  return <td className={`whitespace-nowrap px-3 py-2 tabular-nums ${right ? "text-right" : ""} ${className}`}>{children}</td>;
}

function Row({ r, markApproval }: { r: LedgerRow; markApproval?: boolean }) {
  return (
    <tr className="border-t border-subtle odd:bg-surface-1 even:bg-surface-2/40 hover:bg-brand-50/40 dark:hover:bg-brand-900/20">
      <Td>{fmtDateShort(r.invoice_date)}</Td>
      <Td><CrmLink to={`invoices/${r.invoice_id}`} className="font-semibold text-brand-600 hover:underline">{r.invoice_number}</CrmLink>
        {r.proforma_number && <span className="block text-[10px] text-muted">{r.proforma_number}</span>}
        {r.foreign && (
          <CrmLink to={`invoices/${r.invoice_id}/tax-invoice?copy=inr`} title="Shown here in rupees — open the Rupees Invoice"
            className="mt-0.5 block text-[10px] font-semibold text-sky-700 hover:underline dark:text-sky-300">
            {foreignWords(r.foreign)} · in ₹
          </CrmLink>
        )}
        {markApproval && !r.customer_approved && (
          <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">Not approved</span>
        )}</Td>
      <Td>{r.employee || "—"}{r.po_number && <span className="block text-[10px] text-muted">PO {r.po_number}</span>}</Td>
      <Td>{r.month_label || "—"}{r.period_label && <span className="block text-[10px] text-muted">{r.period_label}</span>}</Td>
      <Td right>{money(r.basic)}</Td>
      <Td right className="text-secondary">{money(r.cgst, "")}</Td>
      <Td right className="text-secondary">{money(r.sgst, "")}</Td>
      <Td right className="text-secondary">{money(r.igst, "")}</Td>
      <Td right className="font-semibold text-primary">{money(r.grand_total)}</Td>
      <Td right className={r.received ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}>{money(r.received)}{r.received_on && <span className="block text-[10px] font-normal text-muted">{fmtDateShort(r.received_on)}</span>}</Td>
      <Td right className={r.tds_pending ? "text-amber-700 dark:text-amber-300" : "text-secondary"}>{money(r.tds_deducted)}{r.tds_deducted > 0 && <span className="block text-[10px] font-normal text-muted">{r.tds_pending > 0 ? `${money(r.tds_pending)} pending` : "received"}{r.tds_rate != null ? ` · ${r.tds_rate}%` : ""}</span>}</Td>
      <Td right className={r.balance > 0 ? "font-semibold text-rose-700 dark:text-rose-300" : "text-muted"}>{money(r.balance)}{r.adjusted > 0 && <span className="block text-[10px] font-normal text-muted">{money(r.adjusted)} adjusted</span>}</Td>
    </tr>
  );
}

function GroupRows({ label, totals, open, onToggle, children }: { label: string; totals: LedgerTotals; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <>
      <tr className="border-t border-subtle bg-surface-2 font-semibold text-primary">
        <td className="px-3 py-2" colSpan={4}>
          <button type="button" onClick={onToggle} className="inline-flex items-center gap-1.5 hover:underline" aria-expanded={open}>
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}{label}
            <span className="font-normal text-muted">· {totals.invoices} invoice{totals.invoices === 1 ? "" : "s"}</span>
          </button>
        </td>
        <Td right>{money(totals.basic)}</Td><Td right>{money(totals.cgst)}</Td><Td right>{money(totals.sgst)}</Td><Td right>{money(totals.igst)}</Td>
        <Td right>{money(totals.grand_total)}</Td><Td right>{money(totals.received)}</Td><Td right>{money(totals.tds_deducted)}</Td>
        <Td right className={totals.balance > 0 ? "text-rose-700 dark:text-rose-300" : ""}>{money(totals.balance)}</Td>
      </tr>
      {children}
    </>
  );
}

function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <label className="block"><span className="mb-1 block text-[11px] font-semibold text-secondary">{label}</span>
      <select className={`${CONTROL} w-full`} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}

function Multi({ label, value, options, onChange }: { label: string; value: string[]; options: { key: string; label: string }[]; onChange: (v: string[]) => void }) {
  return (
    <div>
      <span className="mb-1 block text-[11px] font-semibold text-secondary">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => {
          const on = value.includes(o.key);
          return (
            <button key={o.key} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((k) => k !== o.key) : [...value, o.key])}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${on ? "bg-brand-600 text-white ring-brand-600" : "bg-surface-1 text-secondary ring-subtle hover:bg-surface-2"}`}>{o.label}</button>
          );
        })}
      </div>
    </div>
  );
}
