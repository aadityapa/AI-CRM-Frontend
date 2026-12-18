/** Finance module pages: Purchase Orders (list/detail), Invoices (list/detail), TDS register.
 * Writes: Finance (Admin implicit). Reads also Sales_Head. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Ban, Building2, CalendarRange, ChevronDown, ChevronRight, ClipboardCheck, DollarSign, FileCheck2, FileDown, FileText, Percent,
  IndianRupee, Layers, MapPin, Pencil, Plus, Receipt, RefreshCw, RotateCcw, Search, Undo2,
  FileSpreadsheet, Landmark, ScrollText, Bell, XCircle, CheckCircle2, Wallet,
} from "lucide-react";
import { MapMoneyDialog, mappableInvoice, pickCustomers, rupee as mapRupee, type MapPick } from "../components/invoice/MapMoneyDialog";
import { HERO_BTN, HERO_BTN_SOLID, PageHeader } from "../components/PageHeader";
import { DecisionDialog } from "../components/dialogKit";
import { crmGet, crmPost, crmPut, qs, type Meta } from "../api";
import { authFetch } from "../../api/client";
import { useHasRole, useMe } from "../CrmApp";
import { useCanAct, useCanApprove, useSubTabs } from "../useAccess";
import { CrmLink, crmNavigate, crmUrl, useCrmParams } from "../routerHooks";
import { DataTable, type Column } from "../components/DataTable";
import { CustomerGroupedList, ViewToggle, useGroupView } from "../components/CustomerGroupedList";
import { RowActions, afterListDelete } from "../components/RowActions";
import {
  ActionError, btnDanger, btnPrimary, btnSecondary, ConfirmModal, ErrorBox, inputCls,
  Modal, Spinner, StatusBadge, Tabs, useToast,
} from "../components/ui";
import { TeachingEmpty } from "../components/TeachingEmpty";
import {
  InfoChip, SectionHeaderBanner, WizardField, WizardFooter, WizardGroup, WizardShell, WizardStepCard,
  WizardTopBar, type WizardStep,
} from "../components/wizard";
import { ContactPersonFormModal } from "../components/ContactPersonFormModal";
import { SearchableSelect, type SearchableOption } from "../components/SearchableSelect";
import {
  CURRENCIES, autoShares, currencyOf, fmtMoney, isForeign, isZeroRated, sameShares, sharesProblem, symbolOf,
  type CurrencyCode, type ShareRow,
} from "../lib/currency";
import { fetchAllMaster } from "../lib/fetchAllMaster";
import { useActiveCustomers } from "../lib/activeCustomers";
import { COUNTRIES, DEFAULT_COUNTRY } from "../constants/geo";
import {
  ConvertProformaModal, PROFORMA_COLOR, ProformaBanner, ProformaEditModal, ReturnProformaModal,
} from "../components/invoice/ProformaActions";
import { InvoiceNumberHint, useInvoiceNumberCheck } from "../components/invoice/InvoiceNumberCheck";
import { InvoiceJourney } from "../components/invoice/InvoiceJourney";
import { InvoiceAddressCard } from "../components/invoice/InvoiceAddressCard";
import {
  ReversePaymentDialog, type PaymentRow,
} from "../components/invoice/PaymentLink";
import { RecordPaymentDialog } from "../components/invoice/RecordPaymentDialog";
import { exportRows } from "../components/invoice/GSTSummary";
import { BulkSettleDialog, SettleInFullDialog } from "../components/invoice/SettleInFull";
import { AmountCorrectionNote, CorrectAmountsDialog, UndoAmountsDialog } from "../components/invoice/CorrectAmounts";
import { TdsChip, TdsDeductionModal, TdsDetailModal, tdsBasisText, tdsStatusLabel, type TdsInfo } from "../components/invoice/TdsDeduction";
import { MoneyPartsCard, paymentSplitText, type MoneyParts } from "../components/invoice/MoneyParts";
import { useChangeEffect, usePageTab, useSessionState } from "../lib/pageState";
import { WorkMonth } from "../components/WorkMonth";
import { EInvoiceRegister } from "../components/invoice/EInvoiceRegister";
import { PendingWorkPanel } from "../components/invoice/PendingWorkPanel";
import { ManualInvoiceDialog } from "../components/invoice/ManualInvoiceDialog";
import { BillingPlanCard } from "../components/invoice/BillingPlanCard";
import {
  ALL_INVOICES_TAB_KEY, EINVOICE_TAB_KEY, PENDING_TAB_KEY, INVOICE_STAGE_FILTERS, INVOICE_STAGE_TABS, OPEN_STAGES,
  allInvoicesCount, invoiceTabParams, stageWords, tabsWithMatches, toggleStage,
} from "../lib/invoiceStages";
import {
  EMPTY_MORE_FILTERS, InvoiceStatusChip, MoreFiltersPanel, MoreFiltersToggle, StatusFilterPills,
  moreFilterCount, moreFilterQuery, rangeProblem,
  type FilterOption, type InvoiceMoreFilters, type StatusCount,
} from "../components/invoice/InvoiceListFilters";
/* ---------------------------------------------------------------- helpers */

/** "Proforma" / "Returned to GM" chip — orange, the document's own colour. */
function ProformaKindBadge({ returned }: { returned: boolean }) {
  return (
    <span
      className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
      style={{ background: returned ? "#9a3412" : PROFORMA_COLOR }}
      title={returned ? "Finance returned this proforma to the GM" : "Proforma — awaiting Finance review"}
    >
      {returned ? "Proforma · returned" : "Proforma"}
    </span>
  );
}

const inr = (v: number | null | undefined): string =>
  v == null ? "—" : `₹${Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** 0173 — a row's amount in its own currency ($ for a dollar PO / invoice). */
const rowMoney = (row: any, v: number | null | undefined): string =>
  (isForeign(row?.currency) ? fmtMoney(v, row.currency) : inr(v));

/** Tax Invoice–style currency: "₹ " + en-IN with forced 2dp. */
const formatGstInr = (v: number | null | undefined): string =>
  v == null || !Number.isFinite(Number(v))
    ? "—"
    : `₹ ${Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fmtDate = (d?: string | null): string => (d ? new Date(d).toLocaleDateString("en-IN") : "—");

const num = (s: string): number | undefined => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : undefined;
};

const TAX_SLABS = [0, 5, 12, 18, 25, 30] as const;

const GST_SLAB_OPTIONS: { value: string; label: string }[] = TAX_SLABS.map((r) => ({
  value: String(r),
  label: r === 0 ? "GST 0%" : `GST ${r}%`,
}));

function parseGstRate(key: string): number | null {
  if (!key.trim()) return null;
  const rate = Number(key);
  if (!TAX_SLABS.includes(rate as (typeof TAX_SLABS)[number])) return null;
  return rate;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const fmtAmt2 = (n: number): string =>
  n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const today = () => new Date().toISOString().slice(0, 10);

type AddrForm = {
  address_line_1: string;
  address_line_2: string;
  city: string;
  state: string;
  pincode: string;
  country: string;
};

const emptyAddr = (): AddrForm => ({
  address_line_1: "",
  address_line_2: "",
  city: "",
  state: "",
  pincode: "",
  country: DEFAULT_COUNTRY,
});

/** Prefill editable address fields from a customer branch (billing vs delivery line). */
function addrFromBranch(branch: any | undefined, kind: "billing" | "delivery"): AddrForm {
  if (!branch) return emptyAddr();
  const line1 = kind === "delivery"
    ? (branch.delivery_address || branch.billing_address)
    : branch.billing_address;
  return {
    address_line_1: String(line1 || ""),
    address_line_2: String(branch.address_line_2 || ""),
    city: String(branch.city || ""),
    state: String(branch.state || ""),
    pincode: String(branch.pincode || ""),
    country: String(branch.country || DEFAULT_COUNTRY),
  };
}

function formatAddrForm(addr: AddrForm): string {
  const parts = [
    addr.address_line_1,
    addr.address_line_2,
    [addr.city, addr.state].filter(Boolean).join(", "),
    addr.pincode,
    addr.country,
  ].map((p) => String(p || "").trim()).filter(Boolean);
  return parts.join(" · ");
}

/** AddressSnapshotIn for POST/PUT /api/purchase-orders (nulls when empty). */
function addrToSnapshot(addr: AddrForm) {
  const snap = {
    address_line_1: addr.address_line_1.trim() || null,
    address_line_2: addr.address_line_2.trim() || null,
    city: addr.city.trim() || null,
    state: addr.state.trim() || null,
    pincode: addr.pincode.trim() || null,
    country: addr.country.trim() || null,
  };
  if (!Object.values(snap).some(Boolean)) return undefined;
  return snap;
}

/** Hydrate editable address fields from a PO billing/delivery snapshot. */
function snapToAddr(snap: any | null | undefined): AddrForm {
  if (!snap || typeof snap !== "object") return emptyAddr();
  return {
    address_line_1: String(snap.address_line_1 || ""),
    address_line_2: String(snap.address_line_2 || ""),
    city: String(snap.city || ""),
    state: String(snap.state || ""),
    pincode: String(snap.pincode || ""),
    country: String(snap.country || DEFAULT_COUNTRY),
  };
}

/** Editable address block under Billing / Delivery branch (Zoho-style layout). */
function PoAddressFields({
  title,
  addr,
  onChange,
  disabled,
}: {
  title: string;
  addr: AddrForm;
  onChange: (next: AddrForm) => void;
  disabled?: boolean;
}) {
  const set = (k: keyof AddrForm, v: string) => onChange({ ...addr, [k]: v });
  const sub = "mt-1 text-[11px] font-medium text-muted";
  return (
    <div className="space-y-3 rounded-xl border border-subtle bg-surface-2/60 p-3">
      <div className="text-xs font-bold uppercase tracking-wide text-secondary">{title}</div>
      <div>
        <input
          className={inputCls}
          value={addr.address_line_1}
          onChange={(e) => set("address_line_1", e.target.value)}
          disabled={disabled}
          placeholder="Address line 1"
        />
        <div className={sub}>Address Line 1</div>
      </div>
      <div>
        <input
          className={inputCls}
          value={addr.address_line_2}
          onChange={(e) => set("address_line_2", e.target.value)}
          disabled={disabled}
          placeholder="Address line 2"
        />
        <div className={sub}>Address Line 2</div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <input
            className={inputCls}
            value={addr.city}
            onChange={(e) => set("city", e.target.value)}
            disabled={disabled}
            placeholder="City"
          />
          <div className={sub}>City / District</div>
        </div>
        <div>
          <input
            className={inputCls}
            value={addr.state}
            onChange={(e) => set("state", e.target.value)}
            disabled={disabled}
            placeholder="State"
          />
          <div className={sub}>State / Province</div>
        </div>
        <div>
          <input
            className={inputCls}
            value={addr.pincode}
            onChange={(e) => set("pincode", e.target.value)}
            disabled={disabled}
            placeholder="Postal code"
          />
          <div className={sub}>Postal Code</div>
        </div>
        <div>
          <select
            className={inputCls}
            value={addr.country}
            onChange={(e) => set("country", e.target.value)}
            disabled={disabled}
          >
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <div className={sub}>Country</div>
        </div>
      </div>
    </div>
  );
}

/** id → display-name map from a CRM list endpoint. */
function useNameMap(path: string, nameKey = "name"): Record<number, string> {
  const [map, setMap] = useState<Record<number, string>>({});
  useEffect(() => {
    let alive = true;
    crmGet<any[]>(path)
      .then((r) => {
        if (!alive) return;
        const m: Record<number, string> = {};
        (r.data || []).forEach((x: any) => { m[x.id] = x[nameKey]; });
        setMap(m);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [path, nameKey]);
  return map;
}

function InfoItem({ label, children, numeric }: { label: string; children: React.ReactNode; numeric?: boolean }) {
  return (
    <div>
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-0.5 text-sm text-primary${numeric ? " font-display tabular-nums" : ""}`}>{children}</div>
    </div>
  );
}

function Card({ title, actions, children, hero }: { title: string; actions?: React.ReactNode; children: React.ReactNode; hero?: boolean }) {
  return (
    <div className={hero ? "glass fx-gradient-border fx-lift rounded-card shadow-sm" : "rounded-card border border-subtle bg-surface-1 shadow-sm"}>
      <div className="fx-hairline-b flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <h2 className="text-sm font-bold text-primary">{title}</h2>
        {actions}
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  );
}

function GstChip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 dark:bg-sky-950/50 px-2.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
      {label}: {value}
    </span>
  );
}

/** KARNEX GST breakdown — mirrors Tax Invoice layout with CRM/Dune tokens. */
function InvoiceGstSection({ gst, currency = "INR", zeroRated = false, lut }: {
  gst: any; currency?: string | null; zeroRated?: boolean; lut?: { line?: string; number?: string } | null;
}) {
  if (!gst) return null;
  const fmt = (v: number) => (isForeign(currency) ? fmtMoney(v, currency) : formatGstInr(v));
  const L = zeroRated ? ["CGST @ 0%", "SGST @ 0%", "IGST @ 0%"] : ["CGST @ 9%", "SGST @ 9%", "IGST @ 18%"];
  const row = (label: string, value: number, muted?: boolean) => (
    <div className={`flex items-center justify-between gap-3 py-1.5 text-sm ${muted ? "text-muted" : "text-primary"}`}>
      <span>{label}</span>
      <span className="font-display tabular-nums">{fmt(value)}</span>
    </div>
  );
  const note = typeof gst.note === "string" ? gst.note : "";
  const missing = note.includes("GST not computed");

  return (
    <div className="space-y-3">
          {missing && (
        <div className="inline-flex max-w-full items-start gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
          <span>
            {note}. Set the customer branch State (2-digit code) or GSTIN so GST can be computed.
          </span>
        </div>
      )}
      {!missing && note && (
        <div className="text-xs text-muted">{note}</div>
      )}
      {zeroRated && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          No GST — {lut?.line || "Supply meant for export of services under LUT without payment of IGST"}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {zeroRated ? (
          <div className="rounded-card border border-subtle bg-surface-1 px-4 py-3 shadow-sm">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">Export of services</div>
            {exportRows({ currency, lutNumber: (lut as { number?: string } | null)?.number }).map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-3 py-1.5 text-sm text-primary">
                <span className="text-muted">{r.label}</span>
                <span className="font-semibold">{r.value}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-card border border-subtle bg-surface-1 px-4 py-3 shadow-sm">
            <div className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">GST Summary</div>
            {row(L[0], Number(gst.cgst || 0), Number(gst.cgst || 0) === 0)}
            {row(L[1], Number(gst.sgst || 0), Number(gst.sgst || 0) === 0)}
            {row(L[2], Number(gst.igst || 0), Number(gst.igst || 0) === 0)}
            <div className="mt-1 border-t border-subtle pt-1.5">
              {row("Total GST", Number(gst.total_gst || 0))}
            </div>
          </div>
        )}
        <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-sm">
          <div className="px-4 py-3">
            {row("Sub Total", Number(gst.subtotal ?? gst.sub_total ?? 0))}
            {zeroRated ? (
              <div className="flex items-center justify-between gap-3 py-1.5 text-sm text-muted">
                <span>GST</span><span>Not applicable (LUT)</span>
              </div>
            ) : (
              <>
                {row(L[0], Number(gst.cgst || 0), Number(gst.cgst || 0) === 0)}
                {row(L[1], Number(gst.sgst || 0), Number(gst.sgst || 0) === 0)}
                {row(L[2], Number(gst.igst || 0), Number(gst.igst || 0) === 0)}
                {row("Total GST Tax", Number(gst.total_gst || 0))}
              </>
            )}
            {gst.round_off != null && row("Round Off", Number(gst.round_off))}
          </div>
          <div className="flex items-center justify-between gap-3 bg-[color:var(--accent,#c2410c)] px-4 py-3 text-sm font-bold text-white">
            <span>{zeroRated ? "TOTAL AMOUNT PAYABLE" : "GRAND TOTAL"}</span>
            <span className="font-display tabular-nums">{fmt(Number(gst.grand_total || 0))}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
 * PURCHASE ORDERS — list
 * =================================================================== */

const PO_TABS = [
  { key: "Active", label: "Active" },
  { key: "Exhausted", label: "Exhausted" },
  { key: "Cancelled", label: "Cancelled" },
];

/** `embedded` — rendered as a tab of the Projects hub: the hub already carries
 *  the page header, so only a compact action row is shown. */
export function PurchaseOrdersPage({ embedded = false }: { embedded?: boolean } = {}) {
  /* Both hooks must run unconditionally (rules-of-hooks) — combine after. */
  const canWriteRole = useHasRole("Finance");
  const canWrite = useCanAct("pos", "edit", canWriteRole);
  const [tab, setTab] = usePageTab<string>("status", "Active", PO_TABS.map((t) => t.key));
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);

  // Deep-link create (hub "New …" buttons): ?create=1 opens the dialog once,
  // then strips the flag so refresh / back never reopen it.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("create") === "1") {
      setEditPoId(null); setShowNew(true);
      sp.delete("create");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${sp.toString()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [editPoId, setEditPoId] = useState<number | null>(null);
  /** Allocate straight from the LIST (26 Aug 2026): the full PO is fetched
   * first because the modal needs its allocations for the remaining-balance
   * maths — the list rows carry only the totals. */
  const [allocPo, setAllocPo] = useState<any | null>(null);
  const [allocLoadingId, setAllocLoadingId] = useState<number | null>(null);
  const openAllocate = (r: any) => {
    setAllocLoadingId(r.id);
    crmGet<any>(`/api/purchase-orders/${r.id}`)
      .then((res) => setAllocPo(res.data))
      .catch((e: any) => showToast(e?.message || "Failed to load PO", "err"))
      .finally(() => setAllocLoadingId(null));
  };
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, showToast] = useToast();
  const customers = useNameMap("/api/customers/names");
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    // CUSTOMER-GROUPED VIEW (user decision, 26 Aug 2026): every page is
    // fetched so the grouping covers the whole tab, not one page of it.
    let alive = true;
    setLoading(true);
    fetchAllMaster<any>("/api/purchase-orders", { status: tab })
      .then((all) => { if (alive) { setRows(all); setError(""); } })
      .catch((e) => { if (alive) setError(e?.message || "Failed to load purchase orders"); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [tab, reloadKey]);

  /** Customers first, their POs beneath (user decision, 26 Aug 2026): one
   * expandable section per customer, on all three status tabs. Search is
   * client-side over the full tab — PO number OR customer name. */
  const groups = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const visible = !needle ? rows : rows.filter((r) =>
      String(r.po_number || "").toLowerCase().includes(needle)
      || (customers[r.customer_id] || "").toLowerCase().includes(needle)
      || String(r.employee_name || "").toLowerCase().includes(needle));
    const byCust = new Map<number, any[]>();
    for (const r of visible) {
      const list = byCust.get(r.customer_id) || [];
      list.push(r);
      byCust.set(r.customer_id, list);
    }
    return [...byCust.entries()]
      .map(([cid, pos]) => ({
        customer_id: cid,
        name: customers[cid] || `Customer #${cid}`,
        pos,
        total: pos.reduce((s, p) => s + Number(p.total_value || 0), 0),
        balance: pos.reduce((s, p) => s + Number(p.balance_value || 0), 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [rows, customers, search]);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const toggle = (cid: number) => setExpanded((prev) => ({ ...prev, [cid]: !prev[cid] }));
  // A search means "find that PO" — auto-open every matching section.
  const isOpen = (cid: number) => (search ? expanded[cid] !== false : !!expanded[cid]);

  const closeForm = () => { setShowNew(false); setEditPoId(null); };

  return (
    <div className="space-y-4">
      {(() => {
        const searchBox = (
          <div className="flex min-w-0 max-w-sm flex-1 items-center gap-2 rounded-control border border-subtle bg-surface-1 px-3 sm:min-w-[220px]">
            <Search size={14} className="shrink-0 text-muted" />
            <input
              className="h-9 w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
              placeholder="Search PO number, customer or employee…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        );
        if (embedded) {
          return (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Tabs tabs={PO_TABS} active={tab} onChange={setTab} />
                {canWrite && (
                  <button className={btnPrimary} onClick={() => { setEditPoId(null); setShowNew(true); }}>
                    <Plus size={15} /> New PO
                  </button>
                )}
              </div>
              {searchBox}
            </>
          );
        }
        return (
          <PageHeader
            icon={FileSpreadsheet}
            accent="violet"
            eyebrow="Finance"
            title="Purchase Orders"
            subtitle="Every customer's POs grouped by customer — value, what has been drawn by invoices (before GST) and the balance left to bill."
            stats={loading ? undefined : [
              { label: rows.length === 1 ? "PO" : "POs", value: rows.length },
              { label: groups.length === 1 ? "customer" : "customers", value: groups.length },
            ]}
            actions={canWrite ? (
              <button className={HERO_BTN_SOLID} onClick={() => { setEditPoId(null); setShowNew(true); }}>
                <Plus size={15} /> New PO
              </button>
            ) : undefined}
          >
            <Tabs tabs={PO_TABS} active={tab} onChange={setTab} />
            <div className="mt-3">{searchBox}</div>
          </PageHeader>
        );
      })()}
      {error && <ErrorBox error={error} />}
      {loading && <Spinner label="Loading purchase orders…" />}
      {!loading && groups.length === 0 && <TeachingEmpty page="pos" />}
      {!loading && groups.map((g) => (
        <div key={g.customer_id} className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
          <button
            type="button"
            onClick={() => toggle(g.customer_id)}
            className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left transition-colors duration-micro hover:bg-surface-2"
            aria-expanded={isOpen(g.customer_id)}
          >
            {isOpen(g.customer_id)
              ? <ChevronDown size={16} className="shrink-0 text-muted" />
              : <ChevronRight size={16} className="shrink-0 text-muted" />}
            <Building2 size={16} className="shrink-0 text-brand-600 dark:text-brand-300" />
            <span className="text-sm font-bold text-primary">{g.name}</span>
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold text-secondary">
              {g.pos.length} PO{g.pos.length === 1 ? "" : "s"}
            </span>
            <span className="ml-auto flex flex-wrap gap-x-5 text-xs text-muted">
              <span>Total <span className="font-semibold text-primary tnum">{inr(g.total)}</span></span>
              <span>Balance <span className="font-semibold text-primary tnum">{inr(g.balance)}</span></span>
            </span>
          </button>
          {isOpen(g.customer_id) && (
            <table className="w-full border-t border-subtle text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-muted">
                  <th className="px-4 py-2">PO Number</th>
                  <th className="px-3 py-2">Employee</th>
                  <th className="px-3 py-2">Period</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Total</th>
                  <th className="px-3 py-2">Consumed</th>
                  <th className="px-3 py-2">Balance</th>
                  <th className="px-3 py-2">Status</th>
                  {canWrite && <th className="px-3 py-2" />}
                </tr>
              </thead>
              <tbody>
                {g.pos.map((r) => (
                  <tr key={r.id} className="row-hover cursor-pointer border-t border-subtle"
                    onClick={() => crmNavigate(`pos/${r.id}`)}>
                    <td className="px-4 py-2.5 font-semibold text-primary">{r.po_number}</td>
                    <td className="px-3 py-2.5 text-secondary">{r.employee_name || "—"}</td>
                    <td className="px-3 py-2.5 text-xs">
                      {/* PO start → end, without opening the PO (16 Oct 2026, user ask). */}
                      <PoPeriod start={r.start_date} end={r.end_date} />
                    </td>
                    <td className="px-3 py-2.5 text-secondary">{r.po_type}</td>
                    <td className="px-3 py-2.5 tnum">{rowMoney(r, r.total_value)}</td>
                    <td className="px-3 py-2.5 tnum">{rowMoney(r, r.consumed_value)}</td>
                    <td className="px-3 py-2.5 tnum">{rowMoney(r, r.balance_value)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={r.status} /></td>
                    {canWrite && (
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          {r.status === "Active" && (
                            <button
                              type="button"
                              title={`Allocate ${r.po_number} to a project`}
                              aria-label={`Allocate ${r.po_number} to a project`}
                              disabled={allocLoadingId === r.id}
                              onClick={() => openAllocate(r)}
                              className="rounded-control p-1.5 text-muted transition-colors duration-micro hover:bg-surface-2 hover:text-brand-600 disabled:opacity-50 dark:hover:text-brand-300"
                            >
                              <Layers size={15} />
                            </button>
                          )}
                          <RowActions
                            entity="purchase order"
                            itemLabel={r.po_number}
                            onView={() => crmNavigate(`pos/${r.id}`)}
                            onEdit={() => { setShowNew(false); setEditPoId(r.id); }}
                            deleteUrl={`/api/purchase-orders/${r.id}`}
                            onDeleted={() => afterListDelete(r.id, setRows, load)}
                            notify={showToast}
                            canEdit={r.status !== "Cancelled"}
                            canDelete
                          colored />
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
      {(showNew || editPoId != null) && (
        <POFormModal
          customers={customers}
          editPoId={editPoId}
          onClose={closeForm}
          onSaved={(po) => {
            const wasEdit = editPoId != null;
            closeForm();
            showToast(wasEdit ? "Purchase order updated" : "Purchase order created");
            if (wasEdit) load();
            else crmNavigate(`pos/${po.id}`);
          }}
          onError={(m) => showToast(m, "err")}
          notify={showToast}
        />
      )}
      {allocPo && (
        <AllocateModal
          po={allocPo}
          customerName={customers[allocPo.customer_id]}
          onClose={() => setAllocPo(null)}
          onSaved={() => {
            setAllocPo(null);
            showToast("Project allocation saved");
            load();
          }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {toast}
    </div>
  );
}

/** "1 Apr 2026 → 31 Mar 2027" + an "ends in N d" / "expired" chip. */
function PoPeriod({ start, end }: { start?: string | null; end?: string | null }) {
  if (!start && !end) return <span className="text-muted">—</span>;
  const days = end ? Math.round((new Date(`${String(end).slice(0, 10)}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000) : null;
  return (
    <span className="block whitespace-nowrap">
      <span className="text-secondary">{start ? fmtDate(start) : "—"} → {end ? fmtDate(end) : "open"}</span>
      {days != null && days <= 45 && (
        <span className={`ml-1.5 rounded-full px-1.5 py-px text-[10px] font-bold ${days < 0
          ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
          : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300"}`}>
          {days < 0 ? `expired ${-days} d ago` : days === 0 ? "ends today" : `ends in ${days} d`}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------- New / Edit PO modal */

export function POFormModal({
  customers,
  editPoId = null,
  onClose,
  onSaved,
  onError,
  notify,
}: {
  customers: Record<number, string>;
  editPoId?: number | null;
  onClose: () => void;
  onSaved: (po: any) => void;
  onError: (msg: string) => void;
  notify: (msg: string, kind?: "ok" | "err") => void;
}) {
  const isEdit = editPoId != null;
  const [customerId, setCustomerId] = useState("");
  // The picker lists the Customers tab's ACTIVE customers (12 Oct 2026); an
  // existing PO keeps its own customer even when that one is inactive now.
  const pickerCustomers = useActiveCustomers(customerId);
  const [branches, setBranches] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]);
  const [billingId, setBillingId] = useState("");
  const [deliveryId, setDeliveryId] = useState("");
  const [billingAddr, setBillingAddr] = useState<AddrForm>(emptyAddr);
  const [deliveryAddr, setDeliveryAddr] = useState<AddrForm>(emptyAddr);
  const [contactId, setContactId] = useState("");
  // Which employee this PO funds (26 Aug 2026) — searched from the Employees master.
  const [employeeId, setEmployeeId] = useState("");
  const [employees, setEmployees] = useState<SearchableOption[]>([]);
  const [poNumber, setPoNumber] = useState("");
  /** Live duplicate check (26 Aug 2026): the server refuses duplicate PO
   * numbers at save — on the LAST step, as a missable toast. Warn while
   * typing instead, and block Next/Create while the number is taken. */
  const [poNumberTaken, setPoNumberTaken] = useState("");
  useEffect(() => {
    const typed = poNumber.trim();
    if (!typed) { setPoNumberTaken(""); return; }
    let alive = true;
    const t = window.setTimeout(() => {
      crmGet<{ available: boolean; existing?: { po_number: string; customer_name?: string | null } }>(
        `/api/purchase-orders/check-number${qs({ po_number: typed, exclude_id: editPoId || undefined })}`,
      )
        .then((r) => {
          if (!alive) return;
          setPoNumberTaken(r.data?.available === false
            ? `PO number '${typed}' already exists${r.data?.existing?.customer_name ? ` (${r.data.existing.customer_name})` : ""}. Use a different number.`
            : "");
        })
        .catch(() => { /* check failure must not block typing; save still validates */ });
    }, 450);
    return () => { alive = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [poNumber, editPoId]);
  const [receivedDate, setReceivedDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // Regular PO is the house default; edit hydration overwrites this from the row.
  const [poType, setPoType] = useState("Regular PO");
  const [paymentTerms, setPaymentTerms] = useState("");
  const [taxSlabKey, setTaxSlabKey] = useState("");
  const [interState, setInterState] = useState(false);
  const [totalValue, setTotalValue] = useState("");
  // 4 Dec 2026 — ₹ or $ PO, and one PO divided between employees.
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [shares, setShares] = useState<ShareRow[]>([]);
  /** 5 Dec 2026: the shares fill themselves (PO value ÷ people) until someone types an amount. */
  const [sharesAuto, setSharesAuto] = useState(true);
  const [hasInvoices, setHasInvoices] = useState(false);
  const [projects, setProjects] = useState<any[]>([]);
  const [allocProjectId, setAllocProjectId] = useState("");
  const [allocAmount, setAllocAmount] = useState("");
  /** When editing, remember an existing allocation so we don't double-POST allocate. */
  const [hadExistingAlloc, setHadExistingAlloc] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingPo, setLoadingPo] = useState(isEdit);
  const [loadErr, setLoadErr] = useState("");
  const [err, setErr] = useState("");
  const [stepIndex, setStepIndex] = useState(0);
  const [maxReached, setMaxReached] = useState(0);
  const [stepDir, setStepDir] = useState<1 | -1>(1);
  const [showNewContact, setShowNewContact] = useState(false);
  const [hydrated, setHydrated] = useState(!isEdit);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isEdit || editPoId == null) {
      setLoadingPo(false);
      setHydrated(true);
      return;
    }
    let alive = true;
    setLoadingPo(true);
    setLoadErr("");
    (async () => {
      try {
        const r = await crmGet<any>(`/api/purchase-orders/${editPoId}`);
        const po = r.data;
        if (!alive || !po) throw new Error("Purchase order not found");
        const cid = po.customer_id;
        const [brRes, ctRes] = await Promise.all([
          crmGet<any[]>(`/api/customers/${cid}/branches`),
          crmGet<any[]>(`/api/customers/${cid}/contacts`),
        ]);
        if (!alive) return;
        const br = brRes.data || [];
        const ct = ctRes.data || [];
        setBranches(br);
        setContacts(ct);
        setCustomerId(String(cid));
        setPoNumber(String(po.po_number || ""));
        setReceivedDate(po.received_date ? String(po.received_date).slice(0, 10) : "");
        setStartDate(po.start_date ? String(po.start_date).slice(0, 10) : "");
        setEndDate(po.end_date ? String(po.end_date).slice(0, 10) : "");
        setPoType(po.po_type || "Open PO");
        setPaymentTerms(po.payment_terms || "");
        const slab = po.tax_slab != null ? String(Number(po.tax_slab)) : "";
        setTaxSlabKey(TAX_SLABS.includes(Number(slab) as (typeof TAX_SLABS)[number]) ? slab : "");
        setInterState(po.igst != null && Number(po.igst) > 0);
        setTotalValue(po.total_value != null ? String(po.total_value) : "");
        setCurrency(currencyOf(po.currency));
        setHasInvoices(Number(po.invoice_count || 0) > 0);
        const savedShares: ShareRow[] = Array.isArray(po.employee_shares)
          ? po.employee_shares.map((x: any) => ({ employee_id: String(x.employee_id), amount: String(x.amount) }))
          : [];
        setShares(savedShares);
        // Saved amounts are a decision — never overwrite them by themselves.
        setSharesAuto(savedShares.length === 0);
        const billId = po.billing_branch_id != null ? String(po.billing_branch_id) : "";
        const delId = po.delivery_branch_id != null ? String(po.delivery_branch_id) : "";
        setBillingId(billId);
        setDeliveryId(delId);
        const billingSnap = snapToAddr(po.billing_address);
        const deliverySnap = snapToAddr(po.delivery_address);
        const snapMeaningful = (a: AddrForm) =>
          Boolean(a.address_line_1 || a.address_line_2 || a.city || a.state || a.pincode);
        setBillingAddr(
          snapMeaningful(billingSnap)
            ? billingSnap
            : (billId ? addrFromBranch(br.find((x: any) => String(x.id) === billId), "billing") : emptyAddr()),
        );
        setDeliveryAddr(
          snapMeaningful(deliverySnap)
            ? deliverySnap
            : (delId ? addrFromBranch(br.find((x: any) => String(x.id) === delId), "delivery") : emptyAddr()),
        );
        setContactId(po.contact_person_id != null ? String(po.contact_person_id) : "");
        setEmployeeId(po.employee_id != null ? String(po.employee_id) : "");
        const firstAlloc = Array.isArray(po.allocations) && po.allocations.length > 0 ? po.allocations[0] : null;
        if (firstAlloc?.project_id != null) {
          setAllocProjectId(String(firstAlloc.project_id));
          setAllocAmount(firstAlloc.allocated_amount != null ? String(firstAlloc.allocated_amount) : "");
          setHadExistingAlloc(true);
        } else {
          setAllocProjectId("");
          setAllocAmount("");
          setHadExistingAlloc(false);
        }
        setMaxReached(4);
        setHydrated(true);
        setLoadErr("");
      } catch (e: any) {
        if (alive) setLoadErr(e?.message || "Failed to load purchase order");
      } finally {
        if (alive) setLoadingPo(false);
      }
    })();
    return () => { alive = false; };
  }, [editPoId, isEdit]);

  // AUTO IGST (user decision, 26 Aug 2026): Karnex bills from Maharashtra, so
  // a billing address in any OTHER state is an inter-state supply → IGST on;
  // a Maharashtra billing address stays CGST+SGST. Recomputed whenever the
  // billing STATE changes (including on edit-open, so a wrongly saved split
  // self-corrects); the checkbox stays manually overridable afterwards.
  useEffect(() => {
    if (isEdit && !hydrated) return;
    const st = (billingAddr.state || "").trim().toLowerCase();
    if (!st) return;
    setInterState(!st.includes("maharashtra"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingAddr.state, hydrated]);

  useEffect(() => {
    // ALL employees, including Relieved (26 Aug 2026, user decision): POs are
    // being backfilled from April 2026, and many belong to people who have
    // since left. Relieved names are suffixed so Finance picks them knowingly;
    // active names sort first. Every page is fetched — the API caps at
    // 100/request and the directory holds ~290 people.
    fetchAllMaster<any>("/api/employees")
      .then((rows) => setEmployees(
        rows
          .sort((a: any, b: any) => Number(b.is_active) - Number(a.is_active))
          .map((e: any) => ({
            value: String(e.id),
            label: `${e.full_name || `${e.first_name} ${e.last_name || ""}`.trim()}${e.is_active ? "" : " (Relieved)"}`,
          }))))
      .catch(() => setEmployees([]));
  }, []);

  useEffect(() => {
    // Edit hydrate owns branches/contacts; customer is locked so skip reset.
    if (isEdit) return;
    setBranches([]); setContacts([]); setBillingId(""); setDeliveryId(""); setContactId("");
    setBillingAddr(emptyAddr()); setDeliveryAddr(emptyAddr());
    setProjects([]); setAllocProjectId(""); setAllocAmount("");
    if (!customerId) return;
    crmGet<any[]>(`/api/customers/${customerId}/branches`).then((r) => setBranches(r.data || [])).catch(() => {});
    crmGet<any[]>(`/api/customers/${customerId}/contacts`).then((r) => setContacts(r.data || [])).catch(() => {});
  }, [customerId, isEdit]);

  useEffect(() => {
    if (isEdit && !hydrated) return;
    if (!(isEdit && hadExistingAlloc)) {
      setAllocProjectId("");
      setAllocAmount("");
    }
    if (!customerId || !billingId) {
      setProjects([]);
      return;
    }
    let alive = true;
    crmGet<any[]>(`/api/projects${qs({ customer_id: customerId, limit: 100 })}`)
      .then((r) => {
        if (!alive) return;
        const rows = (r.data || []).filter(
          (p: any) => p.branch_id == null || String(p.branch_id) === billingId,
        );
        setProjects(rows);
      })
      .catch(() => { if (alive) setProjects([]); });
    return () => { alive = false; };
  }, [customerId, billingId, isEdit, hydrated, hadExistingAlloc]);

  const selectBillingBranch = (id: string) => {
    setBillingId(id);
    const b = branches.find((x) => String(x.id) === id);
    setBillingAddr(id ? addrFromBranch(b, "billing") : emptyAddr());
  };
  const selectDeliveryBranch = (id: string) => {
    setDeliveryId(id);
    const b = branches.find((x) => String(x.id) === id);
    setDeliveryAddr(id ? addrFromBranch(b, "delivery") : emptyAddr());
  };

  const slabN = parseGstRate(taxSlabKey);
  const totalN = num(totalValue);
  const poValueAmt = totalN ?? 0;
  const gstAmt = slabN === null ? 0 : round2(poValueAmt * slabN / 100);
  /** Sub value = taxable PO value; Total value = PO + GST. */
  const subValueAmt = poValueAmt;
  const totalWithGstAmt = round2(poValueAmt + gstAmt);
  const sgstAmt = round2(gstAmt / 2);
  const cgstAmt = round2(gstAmt / 2);

  const submit = async () => {
    const total = num(totalValue);
    if (!customerId) { setErr("Customer is required"); return; }
    if (!poNumber.trim()) { setErr("PO No is required"); return; }
    if (poNumberTaken) { setErr(poNumberTaken); return; }
    if (startDate && endDate && endDate < startDate) {
      setErr("PO End Date cannot be before PO Start Date");
      return;
    }
    if (total === undefined || total <= 0) { setErr("PO Value must be a positive number"); return; }
    const shareErr = sharesProblem(shares, total);
    if (shareErr) { setErr(shareErr); return; }
    setErr("");
    setBusy(true);
    try {
      const payload: any = {
        po_number: poNumber.trim(),
        po_type: poType,
        inter_state: interState,
        total_value: total,
        currency,
        employee_shares: shares
          .filter((r) => r.employee_id && Number(r.amount) > 0)
          .map((r) => ({ employee_id: Number(r.employee_id), amount: Number(r.amount) })),
      };
      if (!isEdit) payload.customer_id = Number(customerId);
      if (billingId) payload.billing_branch_id = Number(billingId);
      else if (isEdit) payload.billing_branch_id = null;
      if (deliveryId) payload.delivery_branch_id = Number(deliveryId);
      else if (isEdit) payload.delivery_branch_id = null;
      if (isEdit && customerId) payload.customer_id = Number(customerId);
      if (employeeId) payload.employee_id = Number(employeeId);
      else if (isEdit) payload.employee_id = null;
      if (receivedDate) payload.received_date = receivedDate;
      else if (isEdit) payload.received_date = null;
      if (startDate) payload.start_date = startDate;
      else if (isEdit) payload.start_date = null;
      if (endDate) payload.end_date = endDate;
      else if (isEdit) payload.end_date = null;
      if (paymentTerms.trim()) payload.payment_terms = paymentTerms.trim();
      else if (isEdit) payload.payment_terms = null;
      if (slabN !== null) payload.tax_slab = slabN;
      else if (isEdit) payload.tax_slab = null;
      const billingSnap = addrToSnapshot(billingAddr);
      const deliverySnap = addrToSnapshot(deliveryAddr);
      if (billingSnap) payload.billing_address = billingSnap;
      else if (isEdit) payload.billing_address = null;
      if (deliverySnap) payload.delivery_address = deliverySnap;
      else if (isEdit) payload.delivery_address = null;

      const res = isEdit
        ? await crmPut<any>(`/api/purchase-orders/${editPoId}`, payload)
        : await crmPost<any>("/api/purchase-orders", payload);
      const po = res.data;
      // Create: optional allocate. Edit: only allocate when none existed yet (avoid double-add).
      const shouldAllocate = !!allocProjectId && po?.id && (!isEdit || !hadExistingAlloc);
      if (shouldAllocate) {
        const alloc = num(allocAmount) ?? total;
        try {
          await crmPost(`/api/purchase-orders/${po.id}/allocate-project`, {
            project_id: Number(allocProjectId),
            allocated_amount: alloc,
            contact_person_id: contactId ? Number(contactId) : null,
          });
        } catch (e: any) {
          notify(
            `${isEdit ? "PO updated" : "PO created"}, but project allocation failed: ${e?.message || "unknown error"}`,
            "err",
          );
        }
      }
      onSaved(po);
    } catch (e: any) {
      const msg = e?.message || (isEdit ? "Failed to update purchase order" : "Failed to create purchase order");
      setErr(msg);  // visible on the Review step — a toast alone was missed
      onError(msg);
      setBusy(false);
    }
  };

  const poSteps = [
    { key: "header", title: "PO Header", subtitle: "Customer, PO number, and dates.", icon: <Receipt size={20} aria-hidden /> },
    { key: "address", title: "Billing & Delivery Address", subtitle: "Set the billing and delivery branches.", icon: <MapPin size={20} aria-hidden /> },
    { key: "commercial", title: "Commercial Details", subtitle: "PO type, value, GST slab, and tax split.", icon: <DollarSign size={20} aria-hidden /> },
    {
      key: "allocate",
      title: "Allocate to Project (optional)",
      subtitle: isEdit && hadExistingAlloc
        ? "Existing allocation shown. Add more from the PO detail page."
        : "Skip freely — you can allocate any time from the PO page after creating it.",
      icon: <Layers size={20} aria-hidden />,
    },
    {
      key: "review",
      title: "Review",
      subtitle: isEdit ? "Confirm the details, then save changes." : "Confirm the details, then create the PO.",
      icon: <ClipboardCheck size={20} aria-hidden />,
    },
  ];
  const totalSteps = poSteps.length;
  const isFirstStep = stepIndex <= 0;
  const isLastStep = stepIndex >= totalSteps - 1;
  const stepPct = Math.round(((stepIndex + 1) / totalSteps) * 100);
  const commercialStepIdx = poSteps.findIndex((s) => s.key === "commercial");
  const allocateStepIdx = poSteps.findIndex((s) => s.key === "allocate");

  const stepStatus = (key: string): WizardStep["status"] => {
    if (key === "header") return customerId && poNumber.trim() ? "complete" : "empty";
    if (key === "address") return (billingId || deliveryId || maxReached >= 1) ? "complete" : "empty";
    if (key === "allocate") return allocProjectId || maxReached >= allocateStepIdx ? "complete" : "empty";
    if (key === "commercial") return totalN !== undefined && totalN > 0 ? "complete" : totalValue !== "" ? "error" : "empty";
    return isLastStep ? "complete" : "empty";
  };
  const wizardSteps: WizardStep[] = poSteps.map((s) => ({
    key: s.key, title: s.title, sublabel: s.subtitle, status: stepStatus(s.key),
  }));

  const validateStep = (idx: number): boolean => {
    if (idx === 0) {
      if (!customerId) { setErr("Customer is required"); return false; }
      if (!poNumber.trim()) { setErr("PO No is required"); return false; }
      if (poNumberTaken) { setErr(poNumberTaken); return false; }
      if (startDate && endDate && endDate < startDate) {
        setErr("PO End Date cannot be before PO Start Date");
        return false;
      }
    }
    if (idx === commercialStepIdx && (totalN === undefined || totalN <= 0)) {
      setErr("PO Value must be a positive number");
      return false;
    }
    if (idx === commercialStepIdx) {
      const e = sharesProblem(shares, totalN);
      if (e) { setErr(e); return false; }
    }
    return true;
  };
  const goToStep = (i: number) => {
    if (i < 0 || i >= totalSteps || i > maxReached) return;
    setStepDir(i >= stepIndex ? 1 : -1);
    setStepIndex(i);
  };
  const goPrev = () => { if (isFirstStep) return; setStepDir(-1); setStepIndex((i) => Math.max(0, i - 1)); };
  const goNext = () => {
    if (!validateStep(stepIndex)) return;
    setErr("");
    if (isLastStep) return;
    const n = stepIndex + 1;
    setStepDir(1); setStepIndex(n); setMaxReached((m) => Math.max(m, n));
  };

  useEffect(() => {
    if (loadingPo) return;
    const t = window.setTimeout(() => {
      const el = bodyRef.current?.querySelector<HTMLElement>(
        "input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      );
      el?.focus?.();
    }, 220);
    return () => window.clearTimeout(t);
  }, [stepIndex, loadingPo]);

  if (loadingPo) {
    return (
      <Modal title="Edit Purchase Order" onClose={onClose} wide>
        <div className="py-10"><Spinner label="Loading purchase order…" /></div>
      </Modal>
    );
  }

  if (loadErr) {
    return (
      <Modal title="Edit Purchase Order" onClose={onClose} wide>
        <ErrorBox error={loadErr} />
      </Modal>
    );
  }

  const branchOptions = branches.map((b) => (
    <option key={b.id} value={b.id}>{b.branch_name}{b.is_primary ? " (primary)" : ""}</option>
  ));
  const billingBranch = branches.find((b) => String(b.id) === billingId);
  const deliveryBranch = branches.find((b) => String(b.id) === deliveryId);
  const billingBranchName = billingBranch?.branch_name;
  const deliveryBranchName = deliveryBranch?.branch_name;
  const billingAddressText = formatAddrForm(billingAddr);
  const deliveryAddressText = formatAddrForm(deliveryAddr);
  const contactName = contacts.find((c) => String(c.id) === contactId)?.name;
  const showGstCalc = slabN !== null && totalN !== undefined;
  const zeroRated = isZeroRated(taxSlabKey);
  const sharesSum = shares.reduce((t, r) => t + (Number(r.amount) > 0 ? Number(r.amount) : 0), 0);
  const shareErr = sharesProblem(shares, totalN);
  const allocLocked = isEdit && hadExistingAlloc;
  // 5 Dec 2026: amounts follow the PO value and the people picked until someone types one.
  useEffect(() => {
    if (!sharesAuto || !shares.length) return;
    const next = autoShares(shares, totalN);
    if (!sameShares(next, shares)) setShares(next);
  }, [sharesAuto, shares, totalN]);

  // PO form redesign (8 Oct 2026): each step is grouped into labelled blocks
  // (`WizardGroup`), dates / terms / GST take one-tap picks, and the PO being
  // built rides at the top of every step (`PoLiveStrip`) so nobody has to go
  // to Review to see what they are about to create. Same fields, same payload.
  const customerName = customers[Number(customerId)] || "";
  const employeeName = employees.find((e) => e.value === employeeId)?.label || "";
  const periodMonths = startDate && endDate && endDate >= startDate
    ? Math.max(1, Math.round((new Date(`${endDate}T00:00:00`).getTime() - new Date(`${startDate}T00:00:00`).getTime()) / (30.44 * 86400000)))
    : null;
  const setPeriod = (months: number) => {
    const from = startDate || new Date().toISOString().slice(0, 10);
    const d = new Date(`${from}T00:00:00`);
    d.setMonth(d.getMonth() + months);
    d.setDate(d.getDate() - 1);
    const pad = (n: number) => String(n).padStart(2, "0");
    if (!startDate) setStartDate(from);
    setEndDate(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
  };
  const PICK = "rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors";
  const pickCls = (on: boolean) => `${PICK} ${on
    ? "border-indigo-500 bg-indigo-600 text-white shadow-raised"
    : "border-subtle bg-surface-1 text-secondary hover:border-indigo-300 hover:text-primary"}`;
  const TERMS = ["Net 30 days", "Net 45 days", "Net 60 days", "Net 90 days", "Immediate"];
  const liveStrip = (
    <div className="mb-5 grid grid-cols-2 gap-2 rounded-card border border-indigo-100 bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 p-3 text-xs dark:border-indigo-900 dark:from-indigo-950/40 dark:via-sky-950/30 dark:to-emerald-950/30 sm:grid-cols-4">
      {[
        { k: "Customer", v: customerName || "Not chosen" , ok: !!customerId },
        { k: "PO No.", v: poNumber.trim() || "—", ok: !!poNumber.trim() && !poNumberTaken },
        { k: "PO value", v: totalN !== undefined && totalN > 0 ? fmtMoney(totalN, currency) : "—", ok: totalN !== undefined && totalN > 0 },
        { k: "Period", v: startDate || endDate ? `${startDate ? fmtDate(startDate) : "…"} → ${endDate ? fmtDate(endDate) : "…"}${periodMonths ? ` · ${periodMonths} mo` : ""}` : "—", ok: !!(startDate && endDate) },
      ].map((c) => (
        <div key={c.k} className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{c.k}</div>
          <div className={`truncate font-semibold ${c.ok ? "text-primary" : "text-muted"}`} title={c.v}>{c.v}</div>
        </div>
      ))}
    </div>
  );

  const renderStep = (key: string) => {
    if (key === "header") {
      return (
        <div className="space-y-5">
          {liveStrip}
          <WizardGroup icon={Building2} title="Who it is from" accent="from-indigo-500 to-violet-600"
            done={!!customerId && !!poNumber.trim() && !poNumberTaken}
            hint="The customer's purchase order — its number is the customer's reference and is checked for duplicates as you type.">
            <WizardField label="Customer" required icon="building" filled={!!customerId}>
              <select
                className={inputCls}
                value={customerId}
                onChange={(e) => {
                  const v = e.target.value;
                  setCustomerId(v);
                  // Editable on EDIT too (user request, 26 Aug 2026) — a wrong
                  // pick must be fixable. Everything customer-scoped resets;
                  // the server refuses the save if invoices/allocations exist.
                  if (isEdit) {
                    setBillingId(""); setDeliveryId(""); setContactId("");
                    setBillingAddr(emptyAddr()); setDeliveryAddr(emptyAddr());
                    setAllocProjectId(""); setAllocAmount("");
                    setBranches([]); setContacts([]);
                    if (v) {
                      crmGet<any[]>(`/api/customers/${v}/branches`).then((r) => setBranches(r.data || [])).catch(() => {});
                      crmGet<any[]>(`/api/customers/${v}/contacts`).then((r) => setContacts(r.data || [])).catch(() => {});
                    }
                  }
                }}
              >
                <option value="">Select customer…</option>
                {pickerCustomers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </WizardField>
            <WizardField label="PO No" required icon="hash" filled={!!poNumber.trim() && !poNumberTaken}
              error={poNumberTaken || undefined}>
              <input
                className={inputCls}
                value={poNumber}
                onChange={(e) => setPoNumber(e.target.value)}
                placeholder="e.g. 4560474441"
              />
            </WizardField>
            <WizardField label="Employee it funds (optional)" icon="user" filled={!!employeeId}>
              <SearchableSelect
                value={employeeId}
                options={employees}
                searchable
                placeholder="Search employee…"
                onChange={setEmployeeId}
              />
            </WizardField>
            <WizardField label="PO Date" icon="calendar" filled={!!receivedDate}>
              <input type="date" className={inputCls} value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
            </WizardField>
          </WizardGroup>

          <WizardGroup icon={CalendarRange} title="How long it runs" accent="from-sky-500 to-cyan-600"
            done={!!startDate && !!endDate && endDate >= startDate}
            hint="Pick the start date, then a length — or type the end date yourself."
            action={
              <div className="flex flex-wrap gap-1.5">
                {[3, 6, 12].map((m) => (
                  <button key={m} type="button" className={pickCls(periodMonths === m)} onClick={() => setPeriod(m)}>
                    {m === 12 ? "1 year" : `${m} months`}
                  </button>
                ))}
              </div>
            }>
            <WizardField label="PO Start Date" icon="calendar" filled={!!startDate}>
              <input type="date" className={inputCls} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </WizardField>
            <WizardField
              label="PO End Date"
              icon="calendar"
              filled={!!endDate}
              error={startDate && endDate && endDate < startDate ? "Must be on or after PO Start Date" : undefined}
            >
              <input
                type="date"
                className={inputCls}
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </WizardField>
          </WizardGroup>
          {/* Contact person removed from the header (26 Aug 2026, user decision):
              a contact only means something once a project is chosen, so the
              field now lives on the Allocate step / Allocate modal. */}
        </div>
      );
    }
    if (key === "address") {
      const addrGroup = (kind: "billing" | "delivery") => {
        const isBilling = kind === "billing";
        const id = isBilling ? billingId : deliveryId;
        return (
          <WizardGroup key={kind} icon={MapPin} cols={1}
            title={isBilling ? "Billing address" : "Delivery address"}
            accent={isBilling ? "from-violet-500 to-fuchsia-600" : "from-emerald-500 to-teal-600"}
            done={!!id}
            hint={isBilling ? "Printed as Bill To — the branch the invoice is raised on." : "Where the service is delivered (Ship To)."}
            action={!isBilling && billingId && deliveryId !== billingId ? (
              <button type="button" className={pickCls(false)} onClick={() => { selectDeliveryBranch(billingId); }}>
                Same as billing
              </button>
            ) : undefined}>
            <WizardField label={isBilling ? "Billing branch" : "Delivery branch"} icon="map" filled={!!id}>
              <select
                className={inputCls}
                value={id}
                onChange={(e) => (isBilling ? selectBillingBranch(e.target.value) : selectDeliveryBranch(e.target.value))}
                disabled={!customerId}
              >
                <option value="">{customerId ? "Select branch…" : "Select a customer first…"}</option>
                {branchOptions}
              </select>
            </WizardField>
            {id ? (
              <PoAddressFields
                title={isBilling ? "Billing Address" : "Delivery Address"}
                addr={isBilling ? billingAddr : deliveryAddr}
                onChange={isBilling ? setBillingAddr : setDeliveryAddr}
              />
            ) : (
              <p className="text-xs text-muted">Pick a branch to load its address — you can edit it for this PO.</p>
            )}
          </WizardGroup>
        );
      };
      return (
        <div className="space-y-5">
          {liveStrip}
          <div className="grid gap-5 lg:grid-cols-2">
            {addrGroup("billing")}
            {addrGroup("delivery")}
          </div>
        </div>
      );
    }
    if (key === "allocate") {
      const canPickProject = !!(customerId && billingId) && !allocLocked;
      const projectName = projects.find((p) => String(p.id) === allocProjectId)?.name;
      return (
        <div className="space-y-5">
          {liveStrip}
          <WizardGroup icon={Layers} title="Which project it funds" accent="from-amber-500 to-orange-600"
            done={!!allocProjectId}
            hint={allocLocked
              ? "Existing allocation shown — add more from the PO page."
              : "Optional. Invoices of this project draw on the PO. Skip it and allocate later from the PO page."}>
            <WizardField label="Project" icon="building" filled={!!allocProjectId}>
              <select
                className={inputCls}
                value={allocProjectId}
                disabled={!canPickProject}
                onChange={(e) => {
                  const pid = e.target.value;
                  setAllocProjectId(pid);
                  if (!pid) setAllocAmount("");
                  else if (allocAmount === "" || allocAmount === totalValue) setAllocAmount(totalValue);
                }}
              >
                <option value="">
                  {allocLocked
                    ? (projectName || `Project #${allocProjectId}`)
                    : !customerId
                      ? "Select a customer first…"
                      : !billingId
                        ? "Select a billing branch first…"
                        : projects.length === 0
                          ? "No projects for this customer/branch"
                          : "Select project…"}
                </option>
                {projects.map((pr) => (
                  <option key={pr.id} value={pr.id}>{pr.name}</option>
                ))}
                {allocLocked && allocProjectId && !projects.some((pr) => String(pr.id) === allocProjectId) && (
                  <option value={allocProjectId}>{projectName || `Project #${allocProjectId}`}</option>
                )}
              </select>
            </WizardField>
            <WizardField label="Allocated amount (₹)" icon="hash" filled={!!allocAmount && !!allocProjectId}>
              <input
                type="number"
                min={0}
                step="0.01"
                className={inputCls}
                value={allocAmount}
                disabled={!allocProjectId || allocLocked}
                placeholder={allocProjectId ? "Defaults to full PO value" : "Select a project first"}
                onChange={(e) => setAllocAmount(e.target.value)}
              />
            </WizardField>
            {/* Contact person lives on the allocation (26 Aug 2026). */}
            <WizardField label="Customer contact for this project" icon="user" filled={!!contactId}>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className={`${inputCls} min-w-0 flex-1`}
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  disabled={!allocProjectId || allocLocked}
                >
                  <option value="">—</option>
                  {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <button
                  type="button"
                  className={`${btnSecondary} !px-2.5 !py-2 shrink-0`}
                  disabled={!customerId}
                  title={!customerId ? "Select a customer first" : "Create new contact person"}
                  onClick={() => setShowNewContact(true)}
                >
                  <Plus size={15} /> New Contact
                </button>
              </div>
            </WizardField>
          </WizardGroup>
          {allocProjectId && totalN !== undefined && totalN > 0 && !allocLocked && (
            <div className="rounded-card border border-subtle bg-surface-1 p-3 text-xs text-secondary">
              <div className="mb-1 flex justify-between font-semibold text-primary">
                <span>{projectName}</span>
                <span className="tabular-nums">{inr(num(allocAmount) ?? totalN)} of {inr(totalN)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500"
                  style={{ width: `${Math.min(100, Math.round(((num(allocAmount) ?? totalN) / totalN) * 100))}%` }} />
              </div>
            </div>
          )}
        </div>
      );
    }
    if (key === "commercial") {
      return (
        <div className="space-y-5">
          {liveStrip}
          <WizardGroup icon={currency === "USD" ? DollarSign : IndianRupee} title="PO value" accent="from-emerald-500 to-teal-600"
            done={totalN !== undefined && totalN > 0}
            hint="The value BEFORE GST — invoices draw on it by their sub-total.">
            <WizardField label="Currency" required filled>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="PO currency">
                {CURRENCIES.map((c) => (
                  <button key={c.code} type="button" role="radio" aria-checked={currency === c.code}
                    disabled={isEdit && hasInvoices && currency !== c.code}
                    title={isEdit && hasInvoices && currency !== c.code ? "Invoices exist on this PO — its currency cannot change" : c.hint}
                    className={`${pickCls(currency === c.code)} disabled:cursor-not-allowed disabled:opacity-50`}
                    onClick={() => setCurrency(c.code)}>{c.label}</button>
                ))}
              </div>
              {currency === "USD" && (
                <p className="mt-1.5 text-[11px] text-secondary">
                  Every invoice on this PO is in $. Finance types the $ → ₹ rate when the tax invoice is generated;
                  dashboards add it in ₹ at that rate.
                </p>
              )}
            </WizardField>
            <WizardField label="PO Type" required filled={!!poType}>
              <div className="flex flex-wrap gap-1.5">
                {["Regular PO", "Open PO"].map((t) => (
                  <button key={t} type="button" className={pickCls(poType === t)} onClick={() => setPoType(t)}>{t}</button>
                ))}
                {(poType === "Standard" || poType === "Blanket") && (
                  <span className={pickCls(true)}>{poType} (legacy)</span>
                )}
              </div>
            </WizardField>
            <WizardField label={`PO Value (${symbolOf(currency)}, before GST)`} required icon="hash" filled={totalN !== undefined && totalN > 0}>
              <input
                type="number"
                min={0}
                step="0.01"
                className={`${inputCls} text-lg font-bold tabular-nums`}
                value={totalValue}
                placeholder="0.00"
                onChange={(e) => {
                  const v = e.target.value;
                  if (!allocLocked && (allocAmount === "" || allocAmount === totalValue)) setAllocAmount(v);
                  setTotalValue(v);
                }}
              />
            </WizardField>
          </WizardGroup>

          <WizardGroup icon={Percent} title="GST" accent="from-violet-500 to-indigo-600" done={!!taxSlabKey}
            hint={zeroRated
              ? "GST 0 % — export of services under LUT: no CGST, SGST or IGST on any invoice of this PO."
              : "Pick the slab; IGST for a customer in another state, else CGST + SGST."}>
            <WizardField label="Tax Slab (GST)" filled={!!taxSlabKey}>
              <div className="flex flex-wrap gap-1.5">
                {GST_SLAB_OPTIONS.map((o) => (
                  <button key={o.value} type="button" className={pickCls(taxSlabKey === o.value)}
                    onClick={() => setTaxSlabKey(taxSlabKey === o.value ? "" : o.value)}>{o.label}</button>
                ))}
              </div>
            </WizardField>
            {zeroRated ? (
              <div className="rounded-card border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
                <div className="font-bold">No tax on this PO's invoices</div>
                <div className="mt-0.5">Each invoice prints "Supply meant for export of services under LUT without payment of IGST"
                  with the LUT number from Settings ▸ Invoice.</div>
              </div>
            ) : (
              <WizardField label="Supply">
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={pickCls(!interState)} onClick={() => setInterState(false)}>Same state · CGST + SGST</button>
                  <button type="button" className={pickCls(interState)} onClick={() => setInterState(true)}>Inter-state · IGST</button>
                </div>
              </WizardField>
            )}
          </WizardGroup>

          {showGstCalc && (
            <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
              <div className="grid grid-cols-2 gap-px bg-[color:var(--border-subtle,#e2e8f0)] sm:grid-cols-4">
                {[
                  { k: "Sub value", v: fmtMoney(subValueAmt, currency) },
                  ...(zeroRated
                    ? [{ k: "GST", v: "0 % · LUT" }]
                    : interState
                      ? [{ k: "IGST", v: fmtMoney(gstAmt, currency) }]
                      : [{ k: "CGST", v: fmtMoney(cgstAmt, currency) }, { k: "SGST", v: fmtMoney(sgstAmt, currency) }]),
                  { k: "GST total", v: fmtMoney(gstAmt, currency) },
                ].map((c) => (
                  <div key={c.k} className="bg-surface-1 px-3 py-2">
                    <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{c.k}</div>
                    <div className="font-semibold tabular-nums text-primary">{c.v}</div>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-white">
                <span className="text-xs font-bold uppercase tracking-wide">Total value incl. GST</span>
                <span className="text-lg font-extrabold tabular-nums">{fmtMoney(totalWithGstAmt, currency)}</span>
              </div>
            </div>
          )}

          <WizardGroup icon={Layers} title="Employees on this PO (optional)" accent="from-amber-500 to-orange-600" cols={1}
            done={shares.length > 0 && !shareErr}
            hint="One PO for several people? Give each person a share — their invoices draw only their share.">
            {shares.length === 0 ? (
              <button type="button" className={`${pickCls(false)} inline-flex items-center gap-1`}
                onClick={() => { setSharesAuto(true); setShares([{ employee_id: employeeId || "", amount: "" }, { employee_id: "", amount: "" }]); }}>
                <Plus size={14} aria-hidden /> Divide this PO between employees
              </button>
            ) : (
              <div className="space-y-2">
                {shares.map((row, i) => (
                  <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-center">
                    <SearchableSelect
                      value={row.employee_id}
                      options={employees}
                      searchable
                      placeholder={`Employee ${i + 1}…`}
                      onChange={(v) => setShares((rs) => rs.map((r, j) => (j === i ? { ...r, employee_id: v } : r)))}
                    />
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{symbolOf(currency)}</span>
                      <input type="number" min={0} step="0.01" className={`${inputCls} !pl-7 tabular-nums`}
                        aria-label={`Share of employee ${i + 1}`} placeholder="0.00" value={row.amount}
                        onChange={(e) => { setSharesAuto(false); setShares((rs) => rs.map((r, j) => (j === i ? { ...r, amount: e.target.value } : r))); }} />
                    </div>
                    <button type="button" className="rounded-control px-2 py-1 text-xs font-semibold text-danger hover:bg-danger-soft"
                      onClick={() => setShares((rs) => rs.filter((_r, j) => j !== i))} aria-label={`Remove employee ${i + 1}`}>
                      Remove
                    </button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button type="button" className={`${pickCls(false)} inline-flex items-center gap-1`}
                    onClick={() => setShares((rs) => [...rs, { employee_id: "", amount: "" }])}>
                    <Plus size={14} aria-hidden /> Add employee
                  </button>
                  {totalN !== undefined && totalN > 0 && (sharesAuto ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <CheckCircle2 size={12} aria-hidden /> Split equally by itself — type an amount to change it
                    </span>
                  ) : (
                    <button type="button" className={pickCls(false)} onClick={() => setSharesAuto(true)}>
                      Split equally again
                    </button>
                  ))}
                  <span className={`ml-auto text-xs font-semibold tabular-nums ${shareErr ? "text-danger" : "text-secondary"}`}>
                    {fmtMoney(sharesSum, currency)} of {fmtMoney(totalN ?? 0, currency)} divided
                    {!shareErr && totalN !== undefined && totalN - sharesSum > 0.005 ? ` · ${fmtMoney(totalN - sharesSum, currency)} not given to anyone` : ""}
                  </span>
                </div>
                {shareErr && <p className="text-xs font-semibold text-danger">{shareErr}</p>}
              </div>
            )}
          </WizardGroup>

          <WizardGroup icon={FileText} title="Payment terms" accent="from-sky-500 to-blue-600" cols={1}
            done={!!paymentTerms.trim()} hint="The due date of every invoice on this PO comes from here.">
            <div className="flex flex-wrap gap-1.5">
              {TERMS.map((t) => (
                <button key={t} type="button" className={pickCls(paymentTerms.trim() === t)} onClick={() => setPaymentTerms(t)}>{t}</button>
              ))}
            </div>
            <textarea className={inputCls} rows={2} value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="e.g. Net 30 days from invoice date" aria-label="Payment terms" />
          </WizardGroup>
        </div>
      );
    }
    // review — a PO "card" the way it will read on the PO page
    const allocProjectName = projects.find((p) => String(p.id) === allocProjectId)?.name;
    const reviewRow = (k: string, v: React.ReactNode) => (
      <div className="flex justify-between gap-3 border-b border-subtle py-1.5 last:border-0">
        <dt className="text-muted">{k}</dt><dd className="text-right font-semibold text-primary">{v}</dd>
      </div>
    );
    return (
      <div className="space-y-5">
        <div className="overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised">
          <div className="flex flex-wrap items-end justify-between gap-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-4 text-white">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-white/80">Purchase order · {poType}</div>
              <div className="text-xl font-extrabold">{poNumber.trim() || "—"}</div>
              <div className="text-sm text-white/90">{customerName || "—"}{employeeName ? ` · for ${employeeName}` : ""}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold uppercase tracking-wide text-white/80">PO value (before GST)</div>
              <div className="text-2xl font-extrabold tabular-nums">{totalN !== undefined ? fmtMoney(totalN, currency) : "—"}</div>
              {showGstCalc && <div className="text-xs text-white/85">{fmtMoney(totalWithGstAmt, currency)} incl. GST</div>}
            </div>
          </div>
          <div className="grid gap-x-8 px-5 py-4 text-sm md:grid-cols-2">
            <dl>
              {reviewRow("PO date", receivedDate ? fmtDate(receivedDate) : "—")}
              {reviewRow("Period", `${startDate ? fmtDate(startDate) : "—"} → ${endDate ? fmtDate(endDate) : "—"}${periodMonths ? ` (${periodMonths} mo)` : ""}`)}
              {reviewRow("Payment terms", paymentTerms.trim() || "—")}
              {reviewRow("Currency", currency === "USD" ? "$ US Dollars" : "₹ Rupees")}
              {reviewRow("GST", zeroRated
                ? "0 % · export under LUT (no tax)"
                : taxSlabKey
                  ? `${GST_SLAB_OPTIONS.find((o) => o.value === taxSlabKey)?.label || `GST ${taxSlabKey}%`} · ${interState ? "IGST" : "CGST + SGST"}`
                  : "—")}
              {showGstCalc && !zeroRated && reviewRow("GST split", interState ? `IGST ${fmtMoney(gstAmt, currency)}` : `CGST ${fmtMoney(cgstAmt, currency)} + SGST ${fmtMoney(sgstAmt, currency)}`)}
              {shares.length > 0 && reviewRow("Divided between", (
                <span>{shares.filter((r) => r.employee_id).map((r) => (
                  <span key={r.employee_id} className="block">
                    {employees.find((e) => e.value === r.employee_id)?.label || `#${r.employee_id}`} · {fmtMoney(Number(r.amount) || 0, currency)}
                  </span>
                ))}</span>
              ))}
            </dl>
            <dl>
              {reviewRow("Bill to", <span>{billingBranchName || "—"}{billingAddressText ? <span className="block text-xs font-normal text-muted">{billingAddressText}</span> : null}</span>)}
              {reviewRow("Ship to", <span>{deliveryBranchName || "—"}{deliveryAddressText ? <span className="block text-xs font-normal text-muted">{deliveryAddressText}</span> : null}</span>)}
              {reviewRow("Project", allocProjectId
                ? `${allocProjectName || `#${allocProjectId}`} · ${allocAmount && num(allocAmount) !== undefined ? inr(num(allocAmount)!) : "full PO value"}`
                : "Not allocated yet")}
              {reviewRow("Customer contact", contactName || "—")}
            </dl>
          </div>
        </div>
      </div>
    );
  };

  const currentStep = poSteps[stepIndex];
  return (
    <WizardShell
      onClose={onClose}
      contentRef={bodyRef}
      steps={wizardSteps}
      currentIndex={stepIndex}
      maxReached={maxReached}
      onSelectStep={goToStep}
      ariaLabel="Purchase order wizard steps"
      topBar={
        <WizardTopBar
          title={isEdit ? "Edit Purchase Order" : "New Purchase Order"}
          stepIndex={stepIndex}
          totalSteps={totalSteps}
          stepPct={stepPct}
        />
      }
      footer={
        <WizardFooter
          stepIndex={stepIndex}
          totalSteps={totalSteps}
          isFirstStep={isFirstStep}
          isLastStep={isLastStep}
          busy={busy}
          onPrev={goPrev}
          onNext={goNext}
          onSubmit={() => void submit()}
          submitLabel={isEdit ? "Save changes" : "Create PO"}
          submitBusyLabel={isEdit ? "Saving…" : "Creating…"}
        />
      }
    >
      <WizardStepCard stepKey={currentStep.key} stepDir={stepDir} width="wide">
        <SectionHeaderBanner title={currentStep.title} description={currentStep.subtitle} icon={currentStep.icon} />
        {err && <div className="mb-4 text-sm text-danger" role="alert">{err}</div>}
        {renderStep(currentStep.key)}
      </WizardStepCard>
      {showNewContact && customerId && (
        <ContactPersonFormModal
          customerId={Number(customerId)}
          customerName={customers[Number(customerId)]}
          branches={branches}
          requireBranch
          lockCustomer
          onClose={() => setShowNewContact(false)}
          notify={notify}
          onSaved={(contact) => {
            setContacts((prev) => {
              if (prev.some((c) => c.id === contact.id)) {
                return prev.map((c) => (c.id === contact.id ? contact : c));
              }
              return [...prev, contact];
            });
            if (contact.id) setContactId(String(contact.id));
            setShowNewContact(false);
          }}
        />
      )}
    </WizardShell>
  );
}

/* =====================================================================
 * PURCHASE ORDER — detail
 * =================================================================== */

export function PODetailPage() {
  const { id } = useCrmParams();
  /* Both hooks must run unconditionally (rules-of-hooks) — combine after. */
  const canWriteRole = useHasRole("Finance");
  const canWrite = useCanAct("pos", "edit", canWriteRole);
  const canRaiseInvoice = useCanAct("invoices", "edit", canWriteRole);
  const [po, setPo] = useState<any | null>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [showAllocate, setShowAllocate] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showCancel, setShowCancel] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [showRenew, setShowRenew] = useState(false);
  const [toast, showToast] = useToast();
  const customers = useNameMap("/api/customers/names");

  const load = () => {
    crmGet<any>(`/api/purchase-orders/${id}`)
      .then((r) => {
        setPo(r.data);
        setError("");
        /* Name from the payload, else the open /names map below — never the
           Customers-tab-gated /api/customers/{id}, which a Finance login
           without that tab could not read ("#60" in the header). */
        setCustomerName(r.data?.customer_name || "");
      })
      .catch((e) => setError(e?.message || "Failed to load purchase order"));
    crmGet<any[]>(`/api/purchase-orders/${id}/invoices`)
      .then((r) => setInvoices(r.data || [])).catch(() => {});
  };
  useEffect(load, [id]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!po) return <Spinner label="Loading purchase order…" />;

  const money = (v: number | null | undefined) => fmtMoney(v, po.currency);
  const total = Number(po.total_value || 0);
  const consumed = Number(po.consumed_value || 0);
  const pct = total > 0 ? Math.min(100, Math.round((consumed / total) * 100)) : 0;
  const commercial = po.commercial || null;
  const formatSnap = (snap: any): string => {
    if (!snap || typeof snap !== "object") return "";
    return [
      snap.address_line_1, snap.address_line_2,
      [snap.city, snap.state].filter(Boolean).join(", "),
      snap.pincode, snap.country,
    ].map((p) => String(p || "").trim()).filter(Boolean).join(" · ");
  };
  const billingSnapText = formatSnap(po.billing_address);
  const deliverySnapText = formatSnap(po.delivery_address);

  const cancelPO = async () => {
    setCancelBusy(true);
    try {
      await crmPost(`/api/purchase-orders/${id}/cancel`);
      showToast("Purchase order cancelled");
      setShowCancel(false);
      load();
    } catch (e: any) {
      showToast(e?.message || "Failed to cancel PO", "err");
      setShowCancel(false);
    } finally {
      setCancelBusy(false);
    }
  };

  const allocCols: Column<any>[] = [
    { key: "project_name", label: "Project", render: (r) => r.project_name || `#${r.project_id}` },
    { key: "allocated_amount", label: "Allocated", render: (r) => money(r.allocated_amount) },
    { key: "consumed_amount", label: "Consumed", render: (r) => money(r.consumed_amount) },
    // Recorded at allocation time (26 Aug 2026) — replaced the PO-header field.
    { key: "contact_person_name", label: "Contact person", render: (r) => r.contact_person_name || "—" },
    { key: "hsn_sac", label: "HSN/SAC", render: (r) => r.hsn_sac || "—" },
  ];

  const invCols: Column<any>[] = [
    { key: "invoice_number", label: "Invoice #", render: (r) => <span className="font-semibold">{r.invoice_number}</span> },
    { key: "project_title", label: "Project", render: (r) => r.project_title || "—" },
    { key: "timesheet_period", label: "Period", render: (r) => r.timesheet_period || "—" },
    { key: "invoice_date", label: "Date", render: (r) => fmtDate(r.invoice_date) },
    { key: "grand_total", label: "Grand Total", render: (r) => money(r.grand_total) },
    { key: "paid_amount", label: "Paid", render: (r) => money(r.paid_amount) },
    { key: "balance_amount", label: "Balance", render: (r) => money(r.balance_amount ?? r.bank_receivables) },
    { key: "payment_status", label: "Status",
      render: (r) => r.kind === "Proforma"
        ? <ProformaKindBadge returned={!!r.returned_at} />
        : <StatusBadge status={r.payment_status} /> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={FileSpreadsheet}
        accent="violet"
        eyebrow={<CrmLink to="pos" className="text-white/85 hover:text-white hover:underline">Purchase Orders</CrmLink>}
        title={po.po_number}
        subtitle={<span className="inline-flex flex-wrap items-center gap-2"><StatusBadge status={po.status} />
          <span>{customerName || customers[po.customer_id] || `Customer #${po.customer_id}`}</span></span>}
        stats={[
          { label: "total value", value: money(po.total_value) },
          ...(po.balance_value != null ? [{ label: "balance", value: money(po.balance_value) }] : []),
          ...(po.end_date ? [{ label: "ends", value: fmtDate(po.end_date) }] : []),
        ]}
        actions={canWrite && po.status !== "Cancelled" ? (
          <>
            <button className={HERO_BTN} onClick={() => setShowEdit(true)}>
              <Pencil size={15} /> Edit
            </button>
            <button className={HERO_BTN} onClick={() => setShowRenew(true)}>
              <RefreshCw size={15} /> Renew PO
            </button>
            {po.status === "Active" && (
              <button className={`${HERO_BTN} !bg-rose-600 hover:!bg-rose-700`} onClick={() => setShowCancel(true)}>
                <Ban size={15} /> Cancel PO
              </button>
            )}
          </>
        ) : undefined}
      />

      {/* The renewal chain, stated on both ends. Finance used to track "which
          PO replaced which" outside the system entirely. */}
      {(po.renewed_from || (po.renewals || []).length > 0) && (
        <div className="rounded-card border border-subtle bg-surface-1 px-4 py-3 text-xs shadow-raised">
          {po.renewed_from && (
            <div className="text-secondary">
              Renews{" "}
              <CrmLink to={`pos/${po.renewed_from.id}`} className="font-semibold text-sky-600 hover:underline">
                {po.renewed_from.po_number}
              </CrmLink>
              {po.renewed_from.end_date ? ` (ended ${fmtDate(po.renewed_from.end_date)})` : ""}
            </div>
          )}
          {(po.renewals || []).map((r: any) => (
            <div key={r.id} className="text-secondary">
              Renewed by{" "}
              <CrmLink to={`pos/${r.id}`} className="font-semibold text-sky-600 hover:underline">
                {r.po_number}
              </CrmLink>
              {r.start_date ? ` (from ${fmtDate(r.start_date)})` : ""}
            </div>
          ))}
        </div>
      )}

      <Card title="PO Details" hero>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
          <InfoItem label="Customer">{customerName || customers[po.customer_id] || `#${po.customer_id}`}</InfoItem>
          <InfoItem label="Type">{po.po_type || "—"}</InfoItem>
          <InfoItem label="PO Date">{fmtDate(po.received_date)}</InfoItem>
          <InfoItem label="PO Start Date">{fmtDate(po.start_date)}</InfoItem>
          <InfoItem label="PO End Date">{fmtDate(po.end_date)}</InfoItem>
          <InfoItem label="Tax slab">{po.zero_rated ? "0 % · export under LUT" : po.tax_slab != null ? `${po.tax_slab}%` : "—"}</InfoItem>
          <InfoItem label="Currency">{isForeign(po.currency) ? "$ US Dollars" : "₹ Rupees"}</InfoItem>
          <InfoItem label="Total value" numeric>{money(po.total_value)}</InfoItem>
          <InfoItem label="Consumed" numeric>{money(po.consumed_value)}</InfoItem>
          <InfoItem label="Balance" numeric>{money(po.balance_value)}</InfoItem>
          <InfoItem label="Invoices" numeric>{po.invoice_count ?? invoices.length}</InfoItem>
          <InfoItem label="Contact">{po.contact?.name || "—"}</InfoItem>
          <InfoItem label="Billing branch">
            <span className="block">{po.billing_branch?.branch_name || "—"}</span>
            {billingSnapText ? <span className="mt-0.5 block text-xs font-normal text-muted">{billingSnapText}</span> : null}
          </InfoItem>
          <InfoItem label="Delivery branch">
            <span className="block">{po.delivery_branch?.branch_name || "—"}</span>
            {deliverySnapText ? <span className="mt-0.5 block text-xs font-normal text-muted">{deliverySnapText}</span> : null}
          </InfoItem>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {po.zero_rated ? (
            <GstChip label="GST" value="0 % · LUT, no tax" />
          ) : po.igst != null && Number(po.igst) > 0 ? (
            <GstChip label="IGST" value={`${po.igst}%`} />
          ) : po.tax_slab != null ? (
            <>
              <GstChip label="SGST" value={`${po.sgst ?? 0}%`} />
              <GstChip label="CGST" value={`${po.cgst ?? 0}%`} />
            </>
          ) : (
            <span className="text-xs text-muted">No GST slab configured</span>
          )}
        </div>
        {po.payment_terms && (
          <div className="mt-4">
            <InfoItem label="Payment terms">{po.payment_terms}</InfoItem>
          </div>
        )}
        <div className="mt-4">
          <div className="flex justify-between text-xs font-semibold text-muted">
            <span>Consumption</span>
            <span>{pct}% ({money(consumed)} of {money(total)})</span>
          </div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className={`h-full transition-all ${pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </Card>

      {commercial && (
        <Card title="Commercial">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <InfoItem label="PO value" numeric>{money(commercial.po_value)}</InfoItem>
            <InfoItem label="Tax slab">{commercial.tax_slab != null ? `${commercial.tax_slab}%` : "—"}</InfoItem>
            <InfoItem label="Sub total" numeric>{money(commercial.sub_total)}</InfoItem>
            <InfoItem label="Tax" numeric>{money(commercial.tax_amount)}</InfoItem>
            <InfoItem label="Grand total" numeric>{money(commercial.grand_total)}</InfoItem>
            {Number(commercial.igst_amount || 0) > 0 ? (
              <InfoItem label="IGST" numeric>{money(commercial.igst_amount)}</InfoItem>
            ) : (
              <>
                <InfoItem label="SGST" numeric>{money(commercial.sgst_amount)}</InfoItem>
                <InfoItem label="CGST" numeric>{money(commercial.cgst_amount)}</InfoItem>
              </>
            )}
          </div>
        </Card>
      )}

      {(po.employee_shares || []).length > 0 && (
        <Card title="Divided between employees">
          <div className="space-y-3">
            {(po.employee_shares || []).map((sh: any) => {
              const used = Number(sh.consumed_amount || 0);
              const amt = Number(sh.amount || 0);
              const p = amt > 0 ? Math.min(100, Math.round((used / amt) * 100)) : 0;
              return (
                <div key={sh.id} className="rounded-card border border-subtle bg-surface-1 px-4 py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                    <CrmLink to={`employees/${sh.employee_id}`} className="font-semibold text-primary hover:underline">{sh.employee_name}</CrmLink>
                    <span className="tabular-nums text-secondary">
                      {money(used)} invoiced of {money(amt)} · <span className="font-semibold text-primary">{money(sh.balance)} left</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                    <div className={`h-full ${p >= 100 ? "bg-rose-500" : p >= 80 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${p}%` }} />
                  </div>
                </div>
              );
            })}
            <p className="text-xs text-muted">An invoice from a person's timesheet draws only their share; the PO balance moves as usual.</p>
          </div>
        </Card>
      )}

      <Card
        title="Project Allocations"
        actions={
          canWrite && po.status === "Active" ? (
            <button className={btnSecondary} onClick={() => setShowAllocate(true)}>
              <Plus size={15} /> Allocate to project
            </button>
          ) : undefined
        }
      >
        <DataTable columns={allocCols} rows={po.allocations || []} emptyMessage="No project allocations yet" />
      </Card>

      {/* 30 Nov 2026 — SOW / fixed-price billing straight against the PO. */}
      <BillingPlanCard
        poId={po.id}
        customerName={customerName || customers[po.customer_id]}
        canEdit={canWrite && po.status !== "Cancelled"}
        canRaise={canRaiseInvoice && po.status === "Active"}
        notify={showToast}
        onChanged={load}
      />

      <Card title="Linked Invoices">
        <DataTable
          columns={invCols}
          rows={invoices}
          onRowClick={(r) => crmNavigate(`invoices/${r.id}`)} rowHref={(r: any) => `invoices/${r.id}`}
          emptyMessage="No invoices raised against this PO"
        />
      </Card>

      {showAllocate && (
        <AllocateModal
          po={po}
          customerName={customers[po.customer_id]}
          onClose={() => setShowAllocate(false)}
          onSaved={() => { setShowAllocate(false); showToast("Project allocation saved"); load(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {showEdit && (
        <POFormModal
          customers={{ ...customers, ...(po.customer_id ? { [po.customer_id]: customerName || customers[po.customer_id] || `#${po.customer_id}` } : {}) }}
          editPoId={po.id}
          onClose={() => setShowEdit(false)}
          onSaved={() => { setShowEdit(false); showToast("Purchase order updated"); load(); }}
          onError={(m) => showToast(m, "err")}
          notify={showToast}
        />
      )}
      {showRenew && (
        <RenewPoModal
          po={po}
          customerName={customerName || customers[po.customer_id] || ""}
          onClose={() => setShowRenew(false)}
          onRenewed={(newId, message) => {
            setShowRenew(false);
            showToast(message);
            crmNavigate(`pos/${newId}`);
          }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {showCancel && (
        <ConfirmModal
          title="Cancel Purchase Order"
          message={<>Cancel PO <b>{po.po_number}</b>? This cannot be undone. POs with invoices raised against them cannot be cancelled.</>}
          confirmLabel="Cancel PO"
          danger
          busy={cancelBusy}
          onConfirm={cancelPO}
          onClose={() => setShowCancel(false)}
        />
      )}
      {toast}
    </div>
  );
}

function AllocateModal({
  po,
  customerName,
  onClose,
  onSaved,
  onError,
}: {
  po: any;
  customerName?: string;
  onClose: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [projects, setProjects] = useState<any[]>([]);
  const [projectId, setProjectId] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");
  // Contact captured at allocation time (26 Aug 2026) — the customer's contacts.
  const [contacts, setContacts] = useState<any[]>([]);
  const [contactId, setContactId] = useState("");
  /** Detail row (26 Aug 2026): the LIST row has no allocations, so opening
   * from the list showed "already allocated ₹0" even on a part-allocated PO
   * and could prefill more than remains. The detail is authoritative. */
  const [detail, setDetail] = useState<any | null>(null);
  const eff = detail || po;

  useEffect(() => {
    // Only THIS customer's projects (26 Aug 2026): a HARMAN PO must not offer
    // Magna Steyr projects — an allocation across customers is always a mistake.
    crmGet<any[]>(`/api/projects${qs({ customer_id: po?.customer_id || undefined, limit: 100 })}`)
      .then((r) => setProjects(r.data || []))
      .catch(() => {});
    if (po?.customer_id) {
      crmGet<any[]>(`/api/customers/${po.customer_id}/contacts`)
        .then((r) => setContacts(r.data || []))
        .catch(() => { /* select degrades to empty — allocation still saves */ });
    }
    crmGet<any>(`/api/purchase-orders/${po.id}`)
      .then((r) => setDetail(r.data))
      .catch(() => setDetail(null));
  }, [po?.customer_id, po?.id]);

  const allocatedSum = (eff.allocations || []).reduce((s: number, a: any) => s + Number(a.allocated_amount || 0), 0);
  const remaining = Number(eff.total_value || 0) - allocatedSum;

  // Auto-fill (user decision, 26 Aug 2026): the amount defaults to the PO's
  // unallocated value — most allocations are the whole PO. Editable after.
  const prefilledRef = React.useRef(false);
  useEffect(() => {
    if (detail === null || prefilledRef.current) return;
    prefilledRef.current = true;
    if (remaining > 0) setAmount(String(remaining));
  }, [detail, remaining]);
  const amtN = num(amount);
  const amountErr =
    amount === "" ? "" :
    amtN === undefined || amtN <= 0 ? "Amount must be a positive number" :
    amtN > remaining ? `Exceeds unallocated amount (${inr(remaining)})` : "";

  const submit = async () => {
    if (!projectId || amtN === undefined || amtN <= 0 || amountErr) return;
    setBusy(true);
    try {
      await crmPost(`/api/purchase-orders/${po.id}/allocate-project`, {
        project_id: Number(projectId),
        allocated_amount: amtN,
        contact_person_id: contactId ? Number(contactId) : null,
      });
      onSaved();
    } catch (e: any) {
      const msg = e?.message || "Failed to allocate";
      setServerError(msg);
      onError(msg);
      setBusy(false);
    }
  };

  return (
    <FinanceModalShell
      title="Allocate to Project"
      subtitle="Distribute this purchase order value across a delivery project."
      icon={<Layers size={20} aria-hidden />}
      onClose={onClose}
      busy={busy}
      error={serverError}
      onSubmit={() => void submit()}
      submitLabel="Allocate"
      submitBusyLabel="Saving…"
      submitDisabled={busy || !projectId || !!amountErr || amount === ""}
    >
      {/* The PO's key facts, right where the decision is made (user request,
          26 Aug 2026): value, customer and the received/start/end dates. */}
      <div className="mb-1 grid grid-cols-2 gap-x-6 gap-y-2 rounded-card border border-subtle bg-surface-2/40 p-3 text-sm sm:grid-cols-3">
        <div><div className="text-[11px] font-bold uppercase text-muted">PO Value</div>
          <div className="font-semibold text-primary">{inr(eff.total_value)}</div></div>
        <div><div className="text-[11px] font-bold uppercase text-muted">Customer</div>
          <div className="font-semibold text-primary">{customerName || "—"}</div></div>
        <div><div className="text-[11px] font-bold uppercase text-muted">PO Date</div>
          <div className="font-semibold text-primary">{eff.received_date ? fmtDate(eff.received_date) : "—"}</div></div>
        <div><div className="text-[11px] font-bold uppercase text-muted">PO Start Date</div>
          <div className="font-semibold text-primary">{eff.start_date ? fmtDate(eff.start_date) : "—"}</div></div>
        <div><div className="text-[11px] font-bold uppercase text-muted">PO End Date</div>
          <div className="font-semibold text-primary">{eff.end_date ? fmtDate(eff.end_date) : "—"}</div></div>
      </div>
      <InfoChip>
        PO total {inr(eff.total_value)} · already allocated {inr(allocatedSum)} · unallocated {inr(remaining)}
      </InfoChip>
      <WizardField label="Project" required icon="building">
        <select className={inputCls} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          <option value="">
            {projects.length === 0
              ? `No projects for ${customerName || "this customer"} yet — create one first`
              : "Select project…"}
          </option>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </WizardField>
      <WizardField label="Amount (₹)" required icon="hash" error={amountErr || undefined} filled={amtN !== undefined && amtN > 0 && !amountErr}>
        <input type="number" min={0} step="0.01" className={inputCls} value={amount} onChange={(e) => setAmount(e.target.value)} />
      </WizardField>
      <WizardField label="Contact person" icon="user" filled={!!contactId}>
        <select className={inputCls} value={contactId} onChange={(e) => setContactId(e.target.value)}>
          <option value="">—</option>
          {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </WizardField>
    </FinanceModalShell>
  );
}

/**
 * Raise the next PO in a series from the one that is expiring.
 *
 * Before this, the expiry notices told Finance a PO was running out and then
 * left them to re-key the same customer, branches, contact, tax slab and
 * payment terms into a blank New PO form. Everything except the number, the
 * value and the dates is inherited here and shown as inherited, so the person
 * renewing can see what is carried rather than having to remember it.
 *
 * The PO number has no default on purpose: it is the customer's reference, so
 * generating one would invent a document that does not exist on their side.
 */
function RenewPoModal({
  po,
  customerName,
  onClose,
  onRenewed,
  onError,
}: {
  po: any;
  customerName: string;
  onClose: () => void;
  onRenewed: (newPoId: number, message: string) => void;
  onError: (msg: string) => void;
}) {
  const dayAfter = (iso?: string | null) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  };

  const [poNumber, setPoNumber] = useState("");
  const [totalValue, setTotalValue] = useState("");
  const [startDate, setStartDate] = useState(() => dayAfter(po.end_date));
  const [endDate, setEndDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState("");

  const totalN = num(totalValue);
  const totalErr =
    totalValue === "" ? "" : totalN === undefined || totalN <= 0 ? "Enter a positive PO value" : "";
  const dateErr =
    startDate && endDate && endDate < startDate ? "End date is before the start date" : "";
  const unspent = Number(po.balance_value || 0);

  const submit = async () => {
    if (!poNumber.trim() || totalN === undefined || totalN <= 0 || totalErr || dateErr) return;
    setBusy(true);
    try {
      const res = await crmPost<any>(`/api/purchase-orders/${po.id}/renew`, {
        po_number: poNumber.trim(),
        total_value: totalN,
        start_date: startDate || null,
        end_date: endDate || null,
      });
      onRenewed(res.data?.id, res.message || "Renewal purchase order created");
    } catch (e: any) {
      const msg = e?.message || "Failed to renew the purchase order";
      setServerError(msg);
      onError(msg);
      setBusy(false);
    }
  };

  return (
    <FinanceModalShell
      title="Renew Purchase Order"
      subtitle={`Raise the next PO for ${customerName || "this customer"}, carrying forward the terms of ${po.po_number}.`}
      icon={<RefreshCw size={20} aria-hidden />}
      onClose={onClose}
      busy={busy}
      error={serverError}
      onSubmit={() => void submit()}
      submitLabel="Create renewal"
      submitBusyLabel="Creating…"
      submitDisabled={busy || !poNumber.trim() || totalValue === "" || !!totalErr || !!dateErr}
    >
      <InfoChip>
        Carried over: customer, billing and delivery branch, contact, PO type, tax slab and payment
        terms. {po.po_number} is left exactly as it is — its invoices still reconcile against it.
      </InfoChip>
      {unspent > 0 && (
        <InfoChip>
          {po.po_number} has {inr(unspent)} unspent. That balance stays with it and is not added to
          the renewal — enter the new order's own value below.
        </InfoChip>
      )}
      <WizardField label="New PO number" required icon="hash"
        info="As issued by the customer — this is their reference, not ours.">
        <input className={inputCls} value={poNumber}
          onChange={(e) => setPoNumber(e.target.value)} placeholder="e.g. 4500123456" />
      </WizardField>
      <WizardField label="PO value (₹)" required icon="hash"
        error={totalErr || undefined} filled={totalN !== undefined && totalN > 0 && !totalErr}>
        <input type="number" min={0} step="0.01" className={inputCls} value={totalValue}
          onChange={(e) => setTotalValue(e.target.value)} />
      </WizardField>
      <WizardField label="Start date" icon="calendar"
        info="Defaults to the day after the current PO ends, so there is no uncovered day between them.">
        <input type="date" className={inputCls} value={startDate}
          onChange={(e) => setStartDate(e.target.value)} />
      </WizardField>
      <WizardField label="End date" icon="calendar" error={dateErr || undefined}>
        <input type="date" className={inputCls} value={endDate}
          onChange={(e) => setEndDate(e.target.value)} />
      </WizardField>
    </FinanceModalShell>
  );
}

/* =====================================================================
 * INVOICES — list
 * =================================================================== */

/** Every tax invoice with its IRN (21 Oct 2026) — Finance + Sales + Admin / CEO. */
const EINVOICE_TAB = EINVOICE_TAB_KEY;
/* 24 Oct 2026: ONE tab per stage — Proforma · Awaiting customer · Pending
   e-invoice · Unpaid · Partially paid · Paid (+ the E-invoice register).
   See crm/lib/invoiceStages.ts. */
const INVOICE_TABS = INVOICE_STAGE_TABS;

/** One colour per stage — the All tab's Stage filter dots and its Stage column. */
const STAGE_CHIP: Record<string, { dot: string; chip: string }> = {
  proforma: { dot: "bg-orange-500", chip: "bg-orange-50 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300" },
  awaiting_customer: { dot: "bg-amber-500", chip: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  pending_einvoice: { dot: "bg-sky-500", chip: "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300" },
  unpaid: { dot: "bg-rose-500", chip: "bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300" },
  partially_paid: { dot: "bg-purple-500", chip: "bg-purple-50 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300" },
  paid: { dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300" },
};

function StageChip({ stage }: { stage?: string | null }) {
  const words = stageWords(stage);
  if (!words) return <span className="text-xs text-muted">—</span>;
  return <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${STAGE_CHIP[stage || ""]?.chip || ""}`}>{words}</span>;
}

/** The All tab's Stage filter (20 Nov 2026): several stages at once, each with
 *  its count, plus a one-click "Still open" (raised, not yet fully paid). */
function StageFilterPills({ counts, value, onChange }: {
  counts: Record<string, number> | null; value: string[]; onChange: (next: string[]) => void;
}) {
  const pill = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 transition ${
      active ? "bg-brand-600 text-[#fff] ring-brand-600" : "bg-surface-1 text-secondary ring-border hover:bg-surface-2"}`;
  const openPicked = value.length === OPEN_STAGES.length && OPEN_STAGES.every((s) => value.includes(s));
  const openCount = counts ? OPEN_STAGES.reduce((a, s) => a + (counts[s] || 0), 0) : undefined;
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by stage">
      <span className="mr-1 text-xs font-semibold uppercase tracking-wide text-muted">Stage</span>
      <button type="button" className={pill(value.length === 0)} aria-pressed={value.length === 0} onClick={() => onChange([])}>
        All stages {counts ? <span className="tnum opacity-80">{allInvoicesCount(counts)}</span> : null}
      </button>
      <button type="button" className={pill(openPicked)} aria-pressed={openPicked}
        title="Raised and not yet fully paid: awaiting customer, pending e-invoice, unpaid, partially paid"
        onClick={() => onChange(openPicked ? [] : [...OPEN_STAGES])}>
        Still open {openCount != null ? <span className="tnum opacity-80">{openCount}</span> : null}
      </button>
      <span className="mx-1 h-4 w-px bg-border" aria-hidden />
      {INVOICE_STAGE_FILTERS.map((st) => {
        const on = value.includes(st.stage);
        return (
          <button key={st.stage} type="button" className={pill(on)} aria-pressed={on}
            onClick={() => onChange(toggleStage(value, st.stage))}>
            <span className={`h-1.5 w-1.5 rounded-full ${STAGE_CHIP[st.stage]?.dot || "bg-slate-400"}`} />
            {st.label} {counts ? <span className="tnum opacity-80">{counts[st.stage] ?? 0}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Customer approval + (Finance / Admin / CEO only) IRN state of a list row. */
function ApprovalChip({ r }: { r: any }) {
  if (r.kind === "Proforma") return <span className="text-xs text-muted">—</span>;
  if (!r.customer_approved_at) {
    return <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Awaiting customer</span>;
  }
  if (r.irn_recorded === false) {
    return <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
      title={`Customer approved ${fmtDate(r.customer_approved_at)}`}>Approved · IRN pending</span>;
  }
  return <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
    title={`Customer approved ${fmtDate(r.customer_approved_at)}`}>{r.irn_recorded ? "Approved · IRN added" : "Customer approved"}</span>;
}

/** `embedded` — rendered as a tab of the Projects hub: the hub already carries
 *  the page header, so only a compact action row is shown. */
export function InvoicesPage({ embedded = false }: { embedded?: boolean } = {}) {
  /* Both hooks must run unconditionally (rules-of-hooks) — combine after. */
  const canWriteRole = useHasRole("Finance");
  const canWrite = useCanAct("invoices", "edit", canWriteRole);
  /* Admin / CEO delete an invoice with whatever is recorded on it (server rule, 20 Nov 2026). */
  const isAdminUser = useHasRole();
  const invoiceDeleteNote = isAdminUser
    ? "As Admin, payments and TDS recorded on it (even TDS marked received) are removed with it, and money that came from a Received Amount goes back on account. Invoices with a credit note still cannot be deleted."
    : undefined;
  /* The E-invoice tab is for Finance + every Sales rung + Admin / CEO (the server's rule). */
  const canSeeEInvoices = useHasRole("Finance", "Sales", "Sales_Head");
  /* Each list is a sub-tab a template / custom role can switch off (22 Oct 2026);
     E-invoice still needs the role rule above on top. */
  const invSub = useSubTabs("invoices");
  /* Each tab carries its count (server `meta.stage_counts`, same filters). */
  const [stageCounts, setStageCounts] = useState<Record<string, number> | null>(null);
  /* The search the counts above were worked out for — the "found in another
     tab" jump only trusts counts of the term on screen (2 Nov 2026). */
  const [countsSearch, setCountsSearch] = useState<string | null>(null);
  /* Invoices ▸ Pending work (26 Nov 2026): its count comes from its own list. */
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    crmGet<any[]>("/api/invoices/pending-work?limit=1")
      .then((r) => {
        const c = ((r.meta as any)?.counts || {}) as Record<string, { count: number }>;
        if (alive) setPendingCount(Object.values(c).reduce((a, x) => a + (x?.count || 0), 0));
      })
      .catch(() => { if (alive) setPendingCount(null); });
    return () => { alive = false; };
  }, []);
  const invoiceTabs = INVOICE_TABS
    .filter((x) => (x.key !== EINVOICE_TAB || canSeeEInvoices) && invSub.allowed(x.key))
    .map((x) => ({ key: x.key, label: x.label,
      count: x.key === ALL_INVOICES_TAB_KEY ? allInvoicesCount(stageCounts)
        : x.key === PENDING_TAB_KEY ? pendingCount ?? undefined
        : x.stage && stageCounts ? stageCounts[x.stage] ?? 0 : undefined }));
  const invTabKeys = invoiceTabs.map((x) => x.key);
  /* `?tab=Proforma` deep link (28 Sep 2026: the work desk's "Proformas to
     convert" queue lands here). 20 Nov 2026 (user ask): the list opens on All. */
  const defaultInvTab = invTabKeys.includes(ALL_INVOICES_TAB_KEY) ? ALL_INVOICES_TAB_KEY
    : invTabKeys.includes("Unpaid") ? "Unpaid" : (invTabKeys[0] || "Unpaid");
  const [rawInvTab, setTab] = usePageTab<string>("tab", defaultInvTab, invTabKeys);
  const tab = invTabKeys.includes(rawInvTab) || !invTabKeys.length ? rawInvTab : invTabKeys[0];
  const einvoiceTab = tab === EINVOICE_TAB;
  const pendingTab = tab === PENDING_TAB_KEY;
  /* Tabs that render their own panel instead of the invoice list. */
  const ownTab = einvoiceTab || pendingTab;
  const allTab = tab === ALL_INVOICES_TAB_KEY;
  /* The All tab's Stage filter — several stages at once (server CSV). */
  const [stageFilter, setStageFilter] = useSessionState<string[]>("inv.stages", []);
  const stagesPicked = allTab ? stageFilter : [];
  const stageKey = stagesPicked.join(",");
  const [search, setSearch] = useSessionState("inv.search", "");
  const [page, setPage] = useSessionState("inv.page", 1);
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showNew, setShowNew] = useState(false);

  // Deep-link create (hub "New …" buttons): ?create=1 opens the dialog once,
  // then strips the flag so refresh / back never reopen it.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("create") === "1") {
      setShowNew(true);
      sp.delete("create");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${sp.toString()}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, showToast] = useToast();
  const projects = useNameMap("/api/projects?limit=100");
  const pos = useNameMap("/api/purchase-orders?limit=100", "po_number");
  const [bulkSettle, setBulkSettle] = useState(false);
  const load = useCallback(() => setReloadKey((k) => k + 1), []);
  /* 20 Nov 2026 (Finance ask): map money from here — tick invoices (or press Map on
     a row / a customer's group) → cash from Received Amount + TDS from Received TDS. */
  const [mapSel, setMapSel] = useState<Map<number, MapPick>>(new Map());
  const [mapIds, setMapIds] = useState<number[] | null>(null);
  /* Customer + project filters (25 Aug 2026): server-side — paginated list. */
  const [customerFilter, setCustomerFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  /* Branch (once a customer is chosen) + the month the invoice bills (16 Oct 2026). */
  const [branchFilter, setBranchFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [branchChoices, setBranchChoices] = useState<{ id: number; name: string }[]>([]);
  /* Status column filter + More filters (26 Oct 2026, user ask). The status is
     per tab (each tab holds its own statuses), so it resets on a tab change. */
  const [statusFilter, setStatusFilter] = useState("");
  const [statusCounts, setStatusCounts] = useState<StatusCount[] | null>(null);
  const [more, setMore] = useSessionState<InvoiceMoreFilters>("inv.more", EMPTY_MORE_FILTERS);
  const [moreOpen, setMoreOpen] = useState(() => moreFilterCount(more) > 0);
  const [moreOptions, setMoreOptions] = useState<{ employees: FilterOption[]; pos: FilterOption[] }>({ employees: [], pos: [] });
  const moreKey = JSON.stringify(more);
  /* A backwards range is said in the panel, never sent (the list would read empty). */
  const moreQuery = rangeProblem(more) ? {} : moreFilterQuery(more);
  const typing = !!(search || more.amountMin || more.amountMax);
  const customerNames = useNameMap("/api/customers/names");
  // Filter lists ACTIVE customers only (22 Oct 2026); the name map above still
  // resolves an inactive customer printed on an older invoice.
  const activeCustomerOpts = useActiveCustomers(customerFilter);
  // Customer-wise view (14 Sep 2026, like Purchase Orders): fetch the whole
  // status tab so every customer's section is complete.
  const [view, setView] = useGroupView();

  useEffect(() => {
    // The E-invoice tab loads its own register (EInvoiceRegister).
    if (tab === EINVOICE_TAB || tab === PENDING_TAB_KEY) { setLoading(false); return undefined; }
    let alive = true;
    setLoading(true);
    const t = window.setTimeout(() => {
      const params = {
        ...invoiceTabParams(tab, stagesPicked),
        search,
        customer_id: customerFilter || undefined,
        project_id: projectFilter || undefined,
        branch_id: branchFilter || undefined,
        month: monthFilter || undefined,
        status: statusFilter || undefined,
        ...moreQuery,
      };
      const req = view === "customer"
        ? fetchAllMaster<any>("/api/invoices", params).then((all) => ({ data: all, meta: undefined }))
        : crmGet<any[]>(`/api/invoices${qs({ ...params, page, limit: 20 })}`);
      req
        .then((r) => {
          if (!alive) return;
          setRows(r.data || []); setMeta(r.meta); setError("");
          const bs = (r.meta as any)?.branches as { id: number; name: string }[] | undefined;
          if (bs) setBranchChoices(bs);
        })
        .catch((e) => { if (alive) setError(e?.message || "Failed to load invoices"); })
        .finally(() => { if (alive) setLoading(false); });
    }, typing ? 300 : 0);
    return () => { alive = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `moreKey` stands for `more`
  }, [tab, search, page, reloadKey, customerFilter, projectFilter, branchFilter, monthFilter, view, statusFilter, moreKey, stageKey]);
  /* The counts on the tabs: one tiny request (limit 1) with the same filters,
     whichever tab is open. A failure just leaves the tabs without numbers. */
  useEffect(() => {
    let alive = true;
    const t = window.setTimeout(() => {
      crmGet<any[]>(`/api/invoices${qs({
        search, customer_id: customerFilter || undefined, project_id: projectFilter || undefined,
        branch_id: branchFilter || undefined, month: monthFilter || undefined,
        ...moreQuery,
        /* The open tab's Status choices + counts and the More filters pickers ride along. */
        ...(tab === EINVOICE_TAB || tab === PENDING_TAB_KEY ? {} : { ...invoiceTabParams(tab, stagesPicked), with_status_counts: true }),
        with_stage_counts: true, limit: 1,
      })}`)
        .then((r) => {
          if (!alive) return;
          const m = (r.meta as any) || {};
          setStageCounts((m.stage_counts as Record<string, number>) || null);
          setCountsSearch(search);
          setStatusCounts((m.status_counts as StatusCount[]) || null);
          if (m.filter_options) setMoreOptions(m.filter_options);
        })
        .catch(() => { if (alive) { setStageCounts(null); setStatusCounts(null); } });
    }, typing ? 300 : 0);
    return () => { alive = false; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `moreKey` stands for `more`
  }, [tab, search, reloadKey, customerFilter, projectFilter, branchFilter, monthFilter, moreKey, stageKey]);
  /* 2 Nov 2026 (screenshot): an invoice number searched on the WRONG tab read
     "No invoices yet". When the open tab holds nothing for the search but
     another tab does, the page moves to that tab once per search term (a
     replace — Back is not filled with jumps), and the strip below names every
     tab that holds a match. */
  const searchTerm = search.trim();
  const elsewhere = searchTerm && countsSearch === search && !ownTab && !allTab
    ? tabsWithMatches(stageCounts, tab, invTabKeys) : [];
  const currentStage = INVOICE_TABS.find((x) => x.key === tab)?.stage || "";
  const hereCount = stageCounts && currentStage ? stageCounts[currentStage] ?? 0 : null;
  const jumpedFor = useRef<string>("");
  useEffect(() => {
    if (!searchTerm || countsSearch !== search || ownTab || allTab) return;
    if (hereCount === 0 && elsewhere.length > 0 && jumpedFor.current !== searchTerm) {
      jumpedFor.current = searchTerm;
      setTab(elsewhere[0].key, { replace: true });
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the counts drive it
  }, [stageCounts, countsSearch, search, tab]);
  const foundElsewhere = elsewhere.length > 0 ? (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200">
      <Search size={13} />
      <span>“{searchTerm}” is also in:</span>
      {elsewhere.map((t) => (
        <button key={t.key} type="button"
          className="rounded-full border border-sky-300 bg-white px-2.5 py-0.5 font-semibold text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200"
          onClick={() => { setTab(t.key); setPage(1); }}>
          {t.label} · {t.count}
        </button>
      ))}
    </div>
  ) : null;
  /* A search that finds nothing on this tab never reads "No invoices yet". */
  const anyFilterBesidesSearch = !!(customerFilter || projectFilter || branchFilter || monthFilter || statusFilter
    || moreFilterCount(more) || stagesPicked.length);
  const searchEmpty = searchTerm ? (
    <div className="mx-auto max-w-md py-6 text-center text-sm text-secondary">
      <Search size={20} className="mx-auto mb-2 text-muted" />
      {elsewhere.length > 0 ? (
        <>Nothing on this tab for “{searchTerm}” — it is under{" "}
          {elsewhere.map((t, i) => (
            <span key={t.key}>{i > 0 ? ", " : ""}
              <button type="button" className="font-semibold text-brand-700 underline dark:text-brand-300"
                onClick={() => { setTab(t.key); setPage(1); }}>{t.label}</button>
            </span>
          ))}.</>
      ) : (
        <>No invoice or Proforma matches “{searchTerm}” on any tab.
          {anyFilterBesidesSearch ? " A customer, project, month, stage or status filter is on — clear it and search again." : " Check the number — the search reads the invoice number, PI number, PO number, customer, project and employee."}</>
      )}
    </div>
  ) : null;
  useChangeEffect(() => { setPage(1); }, [search, customerFilter, projectFilter, branchFilter, monthFilter, statusFilter, moreKey, stageKey]);
  /* A status belongs to its stages — a new tab / stage pick drops the choice. */
  useChangeEffect(() => { setStatusFilter(""); }, [tab, stageKey]);
  useChangeEffect(() => { setBranchFilter(""); setBranchChoices([]); }, [customerFilter]);
  const extraFilters = (
    <>
      {customerFilter && branchChoices.length > 0 && (
        <select className="input-recessed !w-44 rounded-control px-3 py-2 text-sm"
          value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} title="Filter by customer branch">
          <option value="">All branches</option>
          {branchChoices.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      )}
      <input type="month" className="input-recessed !w-40 rounded-control px-3 py-2 text-sm" value={monthFilter}
        onChange={(e) => setMonthFilter(e.target.value)} title="The month the invoice bills" aria-label="Invoice month" />
    </>
  );

  const columns: Column<any>[] = [
    { key: "invoice_number", label: "Invoice #", render: (r) => <span className="font-semibold">{r.invoice_number}</span> },
    /* What the invoice is for, without opening it (16 Oct 2026, user ask). */
    { key: "month_label", label: "For month", render: (r) => <WorkMonth label={r.month_label} period={r.period_label} /> },
    { key: "employee", label: "Employee", render: (r) => r.employee || <span className="text-muted">—</span> },
    { key: "branch_name", label: "Branch", render: (r) => r.branch_name || <span className="text-muted">—</span> },
    { key: "project", label: "Project", render: (r) => projects[r.project_id] || `#${r.project_id}` },
    { key: "po", label: "PO", render: (r) => (r.po_id ? pos[r.po_id] || `#${r.po_id}` : "—") },
    { key: "invoice_date", label: "Invoice Date", render: (r) => fmtDate(r.invoice_date) },
    { key: "due_date", label: "Due Date", render: (r) => fmtDate(r.due_date) },
    { key: "grand_total", label: "Grand Total", render: (r) => rowMoney(r, r.grand_total) },
    { key: "paid_amount", label: "Paid", render: (r) => rowMoney(r, r.paid_amount) },
    { key: "balance_amount", label: "Balance", render: (r) => rowMoney(r, r.balance_amount) },
    { key: "payment_status", label: "Status",
      render: (r) => r.status_key
        ? <InvoiceStatusChip statusKey={r.status_key} label={r.status_label} daysLate={r.days_late} />
        : r.kind === "Proforma"
          ? <ProformaKindBadge returned={!!r.returned_at} />
          : <StatusBadge status={r.payment_status} /> },
    { key: "customer_approval", label: "Customer / IRN", render: (r) => <ApprovalChip r={r} /> },
  ];
  /* The All tab mixes every stage, so it says each row's (20 Nov 2026). */
  if (allTab) {
    const at = columns.findIndex((c) => c.key === "payment_status");
    columns.splice(at, 0, { key: "stage", label: "Stage", render: (r) => <StageChip stage={r.stage} /> });
  }

  /* ---- Map money shortcut (20 Nov 2026) ---- */
  const canMap = canWrite && !ownTab;
  const toPick = (r: any): MapPick => ({ id: r.id, number: r.invoice_number || `#${r.id}`,
    customer_id: r.customer_id ?? null, customer_name: r.customer_name || "", balance: Number(r.balance_amount || 0) });
  const mapSelected = new Set<string | number>(mapSel.keys());
  const onMapSelection = (next: Set<string | number>) => setMapSel((prev) => {
    const m = new Map<number, MapPick>();
    for (const raw of next) {
      const id = Number(raw);
      const row = rows.find((r) => r.id === id);
      const pick = prev.get(id) ?? (row && mappableInvoice(row) ? toPick(row) : undefined);
      if (pick) m.set(id, pick);
    }
    return m;
  });
  useChangeEffect(() => { setMapSel(new Map()); }, [tab]);
  const selCustomers = pickCustomers(mapSel.values());
  const selOpen = [...mapSel.values()].reduce((a, p) => a + p.balance, 0);
  const mapButton = (r: any) => (canMap && mappableInvoice(r) ? (
    <button type="button" title="Map cash from Received Amount and TDS from Received TDS"
      onClick={(e) => { e.stopPropagation(); setMapIds([r.id]); }}
      className="inline-flex h-7 items-center gap-1 rounded-control bg-emerald-600 px-2 text-xs font-semibold text-white hover:bg-emerald-700">
      <Wallet size={13} /> Map
    </button>
  ) : null);
  const mapBar = canMap && mapSel.size > 0 ? (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-card border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm shadow-raised dark:border-emerald-800 dark:bg-emerald-950/40">
      <Wallet size={16} className="text-emerald-700 dark:text-emerald-300" />
      <span><b>{mapSel.size}</b> invoice{mapSel.size === 1 ? "" : "s"} ticked · <b className="tabular-nums">{mapRupee(Math.round(selOpen * 100) / 100)}</b> open</span>
      {selCustomers.length > 1
        ? <span className="font-semibold text-amber-700 dark:text-amber-300">Tick invoices of one customer — now: {selCustomers.join(", ")}</span>
        : <span className="text-secondary">{selCustomers[0]}</span>}
      <span className="ml-auto flex gap-2">
        <button type="button" className={btnSecondary} onClick={() => setMapSel(new Map())}>Clear</button>
        <button type="button" className={btnPrimary} disabled={selCustomers.length !== 1}
          onClick={() => setMapIds([...mapSel.keys()])}>
          <Wallet size={15} /> Map money…
        </button>
      </span>
    </div>
  ) : null;
  const rowActionsWithMap = (r: any) => (
    <div className="flex items-center gap-1">
      {mapButton(r)}
      <RowActions
        entity="invoice"
        itemLabel={r.invoice_number}
        onView={() => crmNavigate(`invoices/${r.id}`)}
        onEdit={() => crmNavigate(`invoices/${r.id}?edit=1`)}
        deleteUrl={`/api/invoices/${r.id}`}
        deleteNote={invoiceDeleteNote}
        onDeleted={() => afterListDelete(r.id, setRows, load)}
        notify={showToast}
        canEdit={canWrite}
        canDelete={canWrite}
      colored />
    </div>
  );
  const groupMap = (rs: any[]) => {
    const open = rs.filter(mappableInvoice);
    if (!canMap || !open.length) return null;
    return (
      <>
        <span className="text-xs text-secondary">{open.length} open · {mapRupee(Math.round(open.reduce((a, r) => a + Number(r.balance_amount || 0), 0) * 100) / 100)}</span>
        <button type="button" className={`${btnPrimary} !px-3 !py-1 text-xs`} onClick={() => setMapIds(open.slice(0, 100).map((r) => r.id))}>
          <Wallet size={13} /> Map money to these {open.length}…
        </button>
      </>
    );
  };

  const moreCount = moreFilterCount(more);
  const statusAndMore = ownTab ? null : (
    <div className="space-y-3">
      {allTab && <StageFilterPills counts={stageCounts} value={stageFilter} onChange={setStageFilter} />}
      <div className="flex flex-wrap items-center gap-2">
        <StatusFilterPills counts={statusCounts} value={statusFilter} onChange={setStatusFilter} />
        <div className="ml-auto">
          <MoreFiltersToggle open={moreOpen} count={moreCount} onToggle={() => setMoreOpen((o) => !o)} />
        </div>
      </div>
      {moreOpen && (
        <MoreFiltersPanel value={more} onChange={setMore} employees={moreOptions.employees} pos={moreOptions.pos} />
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {embedded ? (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button className={btnSecondary} onClick={() => crmNavigate("invoices/tax-generator")}>
              <FileText size={15} /> New Tax Invoice
            </button>
            {canWrite && (
              <button className={btnPrimary} onClick={() => setShowNew(true)}>
                <Plus size={15} /> New Invoice
              </button>
            )}
          </div>
          <Tabs tabs={invoiceTabs} active={tab} onChange={(k) => { setTab(k); setPage(1); }} />
        </>
      ) : (
        <PageHeader
          icon={Receipt}
          accent="violet"
          eyebrow="Finance"
          title="Invoices"
          subtitle="Proformas raised by the GM, the tax invoices Finance issues from them, and what each customer has paid."
          stats={view === "customer"
            ? (loading ? undefined : [{ label: rows.length === 1 ? "invoice" : "invoices", value: rows.length }])
            : (meta ? [{ label: meta.total === 1 ? "invoice" : "invoices", value: meta.total }] : undefined)}
          actions={
            <>
              <button className={HERO_BTN} onClick={() => crmNavigate("invoices/tax-generator")}>
                <FileText size={15} /> New Tax Invoice
              </button>
              {canWrite && (
                <button className={HERO_BTN_SOLID} onClick={() => setShowNew(true)}>
                  <Plus size={15} /> New Invoice
                </button>
              )}
            </>
          }
        >
          <Tabs tabs={invoiceTabs} active={tab} onChange={(k) => { setTab(k); setPage(1); }} />
        </PageHeader>
      )}
      {INVOICE_TABS.find((x) => x.key === tab)?.hint && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs text-muted">{INVOICE_TABS.find((x) => x.key === tab)?.hint}</p>
          {/* 20 Nov 2026 (Finance ask): close small balances left on partly paid invoices. */}
          {tab === "Partially_Paid" && canWriteRole && (
            <button type="button" className={`${btnPrimary} !px-3 !py-1 text-xs`} onClick={() => setBulkSettle(true)}>
              Settle small balances…
            </button>
          )}
        </div>
      )}
      {bulkSettle && (
        <BulkSettleDialog onClose={() => setBulkSettle(false)}
          onDone={(msg) => { setBulkSettle(false); showToast(msg); load(); }} />
      )}
      {einvoiceTab ? <EInvoiceRegister /> : null}
      {pendingTab ? <PendingWorkPanel onCount={setPendingCount} /> : null}
      {statusAndMore}
      {canMap && !mapSel.size && (tab === "Unpaid" || tab === "Partially_Paid") && rows.some(mappableInvoice) && (
        <p className="flex items-center gap-1.5 text-xs text-emerald-800 dark:text-emerald-300">
          <Wallet size={13} /> Tick invoices of one customer (or press <b>Map</b> on a row) to put cash from Received Amount and TDS from Received TDS on them in one step.
        </p>
      )}
      {mapBar}
      {foundElsewhere}
      {!ownTab && error && <ErrorBox error={error} />}
      {ownTab ? null : view === "customer" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className="input-recessed !w-64 rounded-control px-3 py-2 text-sm" placeholder="Search invoice / PI / PO number, customer, employee…"
              value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search invoices" />
            {extraFilters}
            <select className="input-recessed !w-48 rounded-control px-3 py-2 text-sm"
              value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} title="Filter by project">
              <option value="">All projects</option>
              {Object.entries(projects).sort((a, b) => a[1].localeCompare(b[1]))
                .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <ViewToggle view={view} onChange={setView} />
            <span className="ml-auto text-xs text-muted">{rows.length} invoice{rows.length === 1 ? "" : "s"}</span>
          </div>
          <CustomerGroupedList<any>
            rows={rows}
            loading={loading}
            columns={columns}
            customerId={(r) => r.customer_id}
            customerName={(r) => r.customer_name}
            noun="invoice"
            summary={(rs) => (
              <>
                <span>Total <span className="font-semibold text-primary tnum">{inr(rs.reduce((a, r) => a + Number(r.grand_total || 0), 0))}</span></span>
                <span>Paid <span className="font-semibold text-primary tnum">{inr(rs.reduce((a, r) => a + Number(r.paid_amount || 0), 0))}</span></span>
                <span>Balance <span className="font-semibold text-primary tnum">{inr(rs.reduce((a, r) => a + Number(r.balance_amount || 0), 0))}</span></span>
              </>
            )}
            onRowClick={(r) => crmNavigate(`invoices/${r.id}`)} rowHref={(r: any) => `invoices/${r.id}`}
            rowKey={(r) => r.id}
            empty={searchEmpty ?? <TeachingEmpty page="invoices" />}
            rowActions={rowActionsWithMap}
            groupActions={groupMap}
          />
        </div>
      ) : (
      <DataTable
        columns={columns}
        rows={rows}
        meta={meta}
        headerRight={meta ? <span className="whitespace-nowrap text-xs font-medium text-muted">{meta.total} {meta.total === 1 ? "invoice" : "invoices"}, page {meta.page}/{Math.max(1, meta.pages || 1)}</span> : undefined}
        loading={loading}
        search={search}
        onSearch={(q) => { setSearch(q); setPage(1); }}
        onPage={setPage}
        onRowClick={(r) => crmNavigate(`invoices/${r.id}`)} rowHref={(r: any) => `invoices/${r.id}`}
        filters={
          <>
            <select className="input-recessed !w-48 rounded-control px-3 py-2 text-sm"
              value={customerFilter} onChange={(e) => setCustomerFilter(e.target.value)}
              title="Filter by customer">
              <option value="">All customers</option>
              {activeCustomerOpts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="input-recessed !w-48 rounded-control px-3 py-2 text-sm"
              value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)}
              title="Filter by project">
              <option value="">All projects</option>
              {Object.entries(projects).sort((a, b) => a[1].localeCompare(b[1]))
                .map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            {extraFilters}
            <ViewToggle view={view} onChange={setView} />
          </>
        }
        emptyMessage={searchEmpty ?? <TeachingEmpty page="invoices" />}
        selectable={canMap}
        selectedIds={mapSelected}
        onSelectionChange={onMapSelection}
        rowActions={rowActionsWithMap}
      />
      )}
      {mapIds && (
        <MapMoneyDialog invoiceIds={mapIds} onClose={() => setMapIds(null)}
          onDone={(msg) => { setMapIds(null); setMapSel(new Map()); showToast(msg); load(); }} />
      )}
      {showNew && (
        <ManualInvoiceDialog
          mode="new"
          onClose={() => setShowNew(false)}
          onSaved={(msg, inv) => { setShowNew(false); showToast(msg); crmNavigate(`invoices/${inv.id}`); }}
        />
      )}
      {toast}
    </div>
  );
}

/* =====================================================================
 * INVOICE — detail
 * =================================================================== */

/** Change request on a GENERATED invoice (11 Sep 2026, user flow): the
 *  customer asked for a correction → Sales/Finance describe WHY, adjust the
 *  header and/or the line qty/rate, and send it for approval. Sales / Sales
 *  Head (Admin/CEO always) approve; only then the invoice changes. Every
 *  request lands in the invoice's change history and Admin, CEO and Sales
 *  Head are notified with the before → after. */
type RevisionRow = {
  id: number; status: string; reason: string; changes: Record<string, any>;
  requested_by?: number | null; requested_by_name?: string | null; requested_at?: string | null;
  decided_by?: number | null; decided_by_name?: string | null; decided_at?: string | null;
  decision_note?: string | null;
  snapshot_before?: any; snapshot_after?: any;
};

function describeChanges(ch: Record<string, any>): string[] {
  const out: string[] = [];
  const lab: Record<string, string> = {
    invoice_number: "Invoice no.", invoice_date: "Invoice date", due_date: "Due date", buyer_state_code: "Buyer state code",
  };
  for (const k of Object.keys(lab)) {
    if (ch[k]) out.push(`${lab[k]}: ${ch[k].from ?? "—"} → ${ch[k].to ?? "—"}`);
  }
  if (ch.po_id) out.push(`Purchase order: ${ch.po_id.from_label ?? "—"} → ${ch.po_id.to_label ?? "—"}`);
  if (ch.amounts) {
    // Admin / CEO typed the amounts (24 Nov 2026) — or undid that.
    const words: Record<string, string> = { sub_total: "Sub-total", tax_amount: "GST", round_off: "Round off", grand_total: "Grand total" };
    out.push(ch.kind === "restored" ? "Amount correction undone" : "Amounts corrected by hand");
    for (const [k, v] of Object.entries(ch.amounts as Record<string, { from: number | null; to: number | null }>)) {
      out.push(`${words[k] || k}: ${v.from == null ? "—" : inr(v.from)} → ${v.to == null ? "—" : inr(v.to)}`);
    }
  }
  for (const lc of (ch.lines || []) as any[]) {
    const parts: string[] = [];
    if (lc.qty) parts.push(`qty ${lc.qty.from} → ${lc.qty.to}`);
    if (lc.rate) parts.push(`rate ${inr(lc.rate.from)} → ${inr(lc.rate.to)}`);
    if (lc.description_change) parts.push(`description "${lc.description_change.from}" → "${lc.description_change.to}"`);
    out.push(`Line ${lc.s_no}: ${parts.join(", ")}`);
  }
  return out;
}

/** "Contract Staffing Service K Jyothish - Jul 2026" → "… — 01/07/2026 to 31/07/2026"
 *  when the invoice carries its billing window (user preference: exact dates,
 *  not the month label). */
function periodDescription(desc: string, billing: any): string {
  const ps = billing?.period_start; const pe = billing?.period_end;
  const dmy = (iso: string) => { const [y, m, d] = String(iso).slice(0, 10).split("-"); return `${d}/${m}/${y}`; };
  if (!ps || !pe) return desc;
  const stripped = desc.replace(/\s*[-–—]\s*[A-Za-z]{3,9}\s+\d{4}\s*$/, "");
  return `${stripped} — ${dmy(ps)} to ${dmy(pe)}`;
}

function RequestChangeModal({ invoice, onClose, onSaved }: {
  invoice: any;
  onClose: () => void;
  onSaved: (message?: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [number, setNumber] = useState<string>(String(invoice.invoice_number || ""));
  const [invoiceDate, setInvoiceDate] = useState<string>(String(invoice.invoice_date || "").slice(0, 10));
  // PO picker (11 Sep 2026): every PO of this customer, the ones raised for
  // this employee first, so Sales can move the invoice to the right PO.
  const [poId, setPoId] = useState<string>(invoice.po_id ? String(invoice.po_id) : "");
  const [poOptions, setPoOptions] = useState<Array<{
    id: number; po_number: string; status: string; employee_name?: string | null; for_this_employee: boolean;
    balance_value?: number | null; total_value?: number | null; start_date?: string | null; end_date?: string | null; is_current: boolean;
  }>>([]);
  useEffect(() => {
    crmGet<any[]>(`/api/invoices/${invoice.id}/po-options`)
      .then((r) => setPoOptions(r.data || []))
      .catch(() => setPoOptions([]));
  }, [invoice.id]);
  const [lines, setLines] = useState<Array<{ id: number; s_no: number; description: string; qty: string; rate: string }>>(
    ((invoice.lines || []) as any[]).map((l) => ({
      id: Number(l.id), s_no: Number(l.s_no), description: String(l.description || ""),
      qty: String(l.qty ?? ""), rate: String(l.rate ?? ""),
    })),
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const origLines = (invoice.lines || []) as any[];
  const lineChanges = lines.flatMap((l) => {
    const o = origLines.find((x) => Number(x.id) === l.id);
    if (!o) return [];
    const q = Number(l.qty); const r = Number(l.rate);
    const c: Record<string, unknown> = { id: l.id };
    if (Number.isFinite(q) && q > 0 && Math.abs(q - Number(o.qty)) > 1e-9) c.qty = q;
    if (Number.isFinite(r) && r > 0 && Math.abs(r - Number(o.rate)) > 1e-9) c.rate = r;
    return Object.keys(c).length > 1 ? [c] : [];
  });
  // One number, once (26 Nov 2026): a renumber is checked while it is typed.
  const numberCheck = useInvoiceNumberCheck(number, { excludeId: invoice.id, currentNumber: invoice.invoice_number });
  const numberTaken = numberCheck.state === "taken";
  const poChanged = !!poId && Number(poId) !== Number(invoice.po_id || 0);
  const headerDirty = number.trim() !== String(invoice.invoice_number || "")
    || invoiceDate !== String(invoice.invoice_date || "").slice(0, 10)
    || poChanged;
  const dirty = headerDirty || lineChanges.length > 0;
  const previewSub = lines.reduce((acc, l) => {
    const q = Number(l.qty); const r = Number(l.rate);
    return acc + (Number.isFinite(q) && Number.isFinite(r) ? Math.round(q * r * 100) / 100 : 0);
  }, 0);

  const save = async () => {
    setErr("");
    if (reason.trim().length < 10) { setErr("Give a reason (at least 10 characters) — the approver and the history need it"); return; }
    if (!dirty) { setErr("Nothing changed"); return; }
    if (numberTaken) { setErr("This invoice number is already present in the tool — use a different number"); return; }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = { reason: reason.trim(), lines: lineChanges };
      if (number.trim() && number.trim() !== invoice.invoice_number) payload.invoice_number = number.trim();
      if (invoiceDate && invoiceDate !== String(invoice.invoice_date || "").slice(0, 10)) payload.invoice_date = invoiceDate;
      if (poChanged) payload.po_id = Number(poId);
      const res = await crmPost<any>(`/api/invoices/${invoice.id}/revisions`, payload);
      onSaved(res.message);
    } catch (e: any) {
      setErr(e?.message || "Failed to send the change request");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={`Request a change — ${invoice.invoice_number}`} onClose={onClose} dirty={dirty || !!reason} medium
      footer={
        <div className="flex justify-end gap-2">
          <button className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} onClick={() => void save()} disabled={busy || !dirty || numberTaken}>
            {busy ? "Sending…" : "Send for approval"}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {err && <ActionError error={err} />}
        <p className="text-xs text-secondary">
          This invoice has been generated (and may already be with the customer), so changes are not applied
          directly: Sales / Sales Head approve the request first, the change is kept in the invoice's history,
          and Admin, CEO and Sales Head are notified with exactly what changed.
        </p>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-secondary">Reason for the change *</span>
          <textarea className={`${inputCls} min-h-[72px]`} value={reason} onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Customer AP team asked for their PO reference as the invoice number and one LOP day deducted" />
        </label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-secondary">Invoice number</span>
            <input className={inputCls} value={number} onChange={(e) => setNumber(e.target.value)} maxLength={64}
              aria-invalid={numberTaken || undefined} />
            <InvoiceNumberHint check={numberCheck} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-secondary">Invoice date</span>
            <input type="date" className={inputCls} value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-secondary">Purchase order</span>
          <select className={inputCls} value={poId} onChange={(e) => setPoId(e.target.value)}>
            {!poOptions.length && <option value={poId}>{invoice.po_number || "—"}</option>}
            {poOptions.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.po_number}{p.employee_name ? ` — ${p.employee_name}` : ""}
                {p.for_this_employee ? " (this employee)" : ""}
                {p.balance_value != null ? ` · balance ${inr(p.balance_value)}` : ""}
                {p.is_current ? " · current" : ""}
              </option>
            ))}
          </select>
          {poChanged && (
            <span className="mt-1 block text-[11px] text-warning">
              On approval the amount is released from the current PO and drawn from the new one.
            </span>
          )}
        </label>
        <div className="rounded-card border border-subtle">
          <div className="border-b border-subtle px-3 py-2 text-xs font-bold uppercase tracking-wide text-muted">Lines</div>
          <div className="divide-y divide-[color:var(--border-subtle)]">
            {lines.map((l, i) => (
              <div key={l.id} className="grid grid-cols-1 gap-2 px-3 py-2 sm:grid-cols-[1fr_120px_150px_130px] sm:items-end">
                <div className="text-sm text-primary">
                  <span className="mr-2 text-xs font-semibold text-muted">#{l.s_no}</span>
                  {periodDescription(l.description, invoice.billing)}
                </div>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-muted">Qty</span>
                  <input type="number" min={0} step="0.01" className={`${inputCls} text-xs`} value={l.qty}
                    onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))} />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-muted">Rate</span>
                  <input type="number" min={0} step="0.01" className={`${inputCls} text-xs`} value={l.rate}
                    onChange={(e) => setLines((ls) => ls.map((x, j) => (j === i ? { ...x, rate: e.target.value } : x)))} />
                </label>
                <div className="pb-2 text-right text-sm font-semibold text-primary">
                  {inr(Math.round(Number(l.qty) * Number(l.rate) * 100) / 100)}
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-subtle px-3 py-2 text-sm">
            <span className="font-semibold text-secondary">Sub-total after change (GST recomputed on approval)</span>
            <span className="font-bold text-primary">{inr(previewSub)}</span>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Pending request banner + the invoice's change history. */
function InvoiceRevisionsCard({ invoiceId, meId, refreshKey, onChanged, notify }: {
  invoiceId: number;
  meId: number;
  refreshKey: number;
  onChanged: () => void;
  notify: (m: string, kind?: "ok" | "err") => void;
}) {
  const [rows, setRows] = useState<RevisionRow[]>([]);
  const [meta, setMeta] = useState<any>({});
  const [busy, setBusy] = useState(false);
  const [rejecting, setRejecting] = useState<RevisionRow | null>(null);
  const [, setNote] = useState("");

  const load = useCallback(() => {
    crmGet<RevisionRow[]>(`/api/invoices/${invoiceId}/revisions`)
      .then((r) => { setRows(r.data || []); setMeta(r.meta || {}); })
      .catch(() => { setRows([]); setMeta({}); });
  }, [invoiceId]);
  useEffect(load, [load, refreshKey]);

  const pending = rows.find((r) => r.status === "Pending");
  const canApprove = !!meta.can_approve && !!pending && pending.requested_by !== meId;

  const act = async (path: string, body: Record<string, unknown>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await crmPost<any>(path, body);
      notify(res.message || okMsg);
      setRejecting(null); setNote("");
      load(); onChanged();
    } catch (e: any) {
      notify(e?.message || "Failed", "err");
    } finally {
      setBusy(false);
    }
  };

  if (!rows.length) return null;
  return (
    <Card title="Change History">
      {pending && (
        <div className="mb-3 rounded-card border border-amber-300 bg-amber-50 px-4 py-3 text-sm dark:border-amber-700 dark:bg-amber-900/20">
          <div className="font-bold text-amber-800 dark:text-amber-200">Change request awaiting approval</div>
          <div className="mt-1 text-secondary">
            Requested by <b>{pending.requested_by_name || "—"}</b> on {fmtDate(pending.requested_at)} — “{pending.reason}”
          </div>
          <ul className="mt-1 list-disc pl-5 text-secondary">
            {describeChanges(pending.changes).map((t, i) => <li key={i}>{t}</li>)}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {canApprove && (
              <>
                <button className={btnPrimary} disabled={busy}
                  onClick={() => void act(`/api/invoices/${invoiceId}/revisions/${pending.id}/approve`, {}, "Approved")}>
                  Approve &amp; apply
                </button>
                <button className={btnDanger} disabled={busy} onClick={() => setRejecting(pending)}>Reject</button>
              </>
            )}
            {pending.requested_by === meId && (
              <button className={btnSecondary} disabled={busy}
                onClick={() => void act(`/api/invoices/${invoiceId}/revisions/${pending.id}/cancel`, {}, "Withdrawn")}>
                Withdraw my request
              </button>
            )}
            {!canApprove && pending.requested_by !== meId && (
              <span className="text-xs text-muted">Sales / Sales Head, Admin or CEO can approve this.</span>
            )}
            {pending.requested_by === meId && !meta.can_approve && (
              <span className="text-xs text-muted">Waiting for Sales / Sales Head approval.</span>
            )}
          </div>
        </div>
      )}
      <div className="divide-y divide-[color:var(--border-subtle)]">
        {rows.map((r) => (
          <div key={r.id} className="py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={r.status} />
              <span className="text-secondary">
                {r.requested_by_name || "—"} · {fmtDate(r.requested_at)}
                {r.decided_by_name ? ` → ${r.status.toLowerCase()} by ${r.decided_by_name} on ${fmtDate(r.decided_at)}` : ""}
              </span>
            </div>
            <div className="mt-0.5 text-secondary">Reason: {r.reason}</div>
            <ul className="list-disc pl-5 text-secondary">
              {describeChanges(r.changes).map((t, i) => <li key={i}>{t}</li>)}
            </ul>
            {r.decision_note && <div className="text-xs text-muted">Note: {r.decision_note}</div>}
            {r.status === "Approved" && r.snapshot_before && r.snapshot_after && (
              <div className="text-xs text-muted">
                Grand total {inr(r.snapshot_before.grand_total)} → {inr(r.snapshot_after.grand_total)}
              </div>
            )}
          </div>
        ))}
      </div>
      {rejecting && (
        <DecisionDialog
          person={rejecting.requested_by_name ? { name: rejecting.requested_by_name, meta: "requested this change" } : null}
          spec={{
            tone: "rose", icon: XCircle, eyebrow: "Invoice change request", title: "Reject this change",
            intro: <>The invoice stays exactly as it is. The requester is told why, and can raise a corrected request.</>,
            reason: { label: "Why? (sent to the requester)", required: true, min: 10,
              placeholder: "What is wrong with the requested change…",
              picks: ["Amounts do not match the approved timesheet", "PO balance does not cover it",
                "Customer has not asked for this change", "Raise it as a credit note instead"] },
            happens: [
              { icon: FileText, text: <>Invoice figures, GST and the PO drawdown are untouched.</> },
              { icon: Bell, text: <>The requester and Finance are notified with your reason.</> },
            ],
            confirmLabel: "Reject change", busyLabel: "Rejecting…",
          }}
          onClose={() => setRejecting(null)}
          onConfirm={async (n) => {
            const res = await crmPost<any>(`/api/invoices/${invoiceId}/revisions/${rejecting.id}/reject`, { note: n });
            notify(res.message || "Rejected");
            setRejecting(null); setNote("");
            load(); onChanged();
          }}
        />
      )}
    </Card>
  );
}

/** What the off-screen e-invoice capture renders (loaded on demand). */
type EInvoiceCapture = {
  Doc: typeof import("../components/invoice/InvoicePage").TaxInvoiceDocument;
  data: import("../components/invoice/types").InvoiceData;
  fileName: string;
  exportPdf: typeof import("../components/invoice/exportTaxInvoicePdf").exportTaxInvoicePdf;
};

export function InvoiceDetailPage() {
  const { id } = useCrmParams();
  /* Both hooks must run unconditionally (rules-of-hooks) — combine after. */
  const canWriteRole = useHasRole("Finance");
  const canWrite = useCanAct("invoices", "edit", canWriteRole);
  const [inv, setInv] = useState<any | null>(null);
  // 0173 — a dollar invoice prints in $; rupee invoices keep ₹ formatting.
  const money = (v: number | null | undefined) => (isForeign(inv?.currency) ? fmtMoney(v, inv?.currency) : inr(v));
  const [error, setError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [taxPdfBusy, setTaxPdfBusy] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [reversing, setReversing] = useState<PaymentRow | null>(null);
  const [showTds, setShowTds] = useState(false);
  const [settleMode, setSettleMode] = useState<"settle" | "undo" | null>(null);
  const [amountsMode, setAmountsMode] = useState<"correct" | "undo" | null>(null);
  // The list's pencil lands here with ?edit=1 (11 Sep 2026) — open the editor
  // straight away, then drop the flag so Back/refresh does not reopen it.
  const [showEdit, setShowEdit] = useState<boolean>(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("edit") === "1") {
        u.searchParams.delete("edit");
        window.history.replaceState(window.history.state, "", u.toString());
        return true;
      }
    } catch { /* ignore */ }
    return false;
  });
  const [docxBusy, setDocxBusy] = useState(false);
  const einvBusy = false; // the e-invoice opens synchronously in a new tab (22 Oct 2026)
  const [einvDownload, setEinvDownload] = useState<"pdf" | "docx" | null>(null);
  // The e-invoice PDF (22 Oct 2026) is the SAME sheet as the tax invoice with
  // the e-Invoice band, captured off screen — loaded on demand so the PDF
  // libraries stay out of this page's bundle.
  const [einvCapture, setEinvCapture] = useState<EInvoiceCapture | null>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const [revKey, setRevKey] = useState(0);
  // Proforma → Tax (23 Sep 2026): Finance converts / returns / corrects.
  // Convert + Return are an APPROVAL button (`invoice.convert_proforma`) —
  // `me.approvals` decides, the same answer the server gate gives.
  const canConvert = useCanApprove("invoice.convert_proforma");
  const [proformaModal, setProformaModal] = useState<"convert" | "return" | "edit" | null>(null);
  const me = useMe();
  const salesRole = useHasRole("Sales", "Sales_Head");
  const canRequestChange = canWrite || salesRole;
  const [toast, showToast] = useToast();

  const load = () => {
    crmGet<any>(`/api/invoices/${id}`)
      .then((r) => {
        setInv(r.data);
        setError("");
      })
      .catch((e) => setError(e?.message || "Failed to load invoice"));
  };
  useEffect(load, [id]);

  // Once the off-screen e-invoice sheet has painted, capture it and clean up.
  useEffect(() => {
    if (!einvCapture) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        if (!captureRef.current) throw new Error("The e-invoice sheet did not render.");
        await einvCapture.exportPdf(captureRef.current, einvCapture.fileName);
        if (!cancelled) showToast("E-invoice (PDF) downloaded");
      } catch (e: any) {
        if (!cancelled) showToast(e?.message || "Could not download the e-invoice", "err");
      } finally {
        if (!cancelled) {
          setEinvCapture(null);
          setEinvDownload(null);
        }
      }
    }, 400);
    return () => { cancelled = true; window.clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [einvCapture]);

  if (error) return <ErrorBox error={error} onRetry={load} />;
  if (!inv) return <Spinner label="Loading invoice…" />;

  const isProforma = inv.kind === "Proforma";
  const docLabel = isProforma ? "Proforma Invoice" : "Tax Invoice";
  const tds = inv.tds_record;
  const gst = inv.gst;
  const displayTax = gst != null ? Number(gst.total_gst) : Number(inv.tax_amount);
  const displayGrand = gst != null ? Number(gst.grand_total) : Number(inv.grand_total);
  const paid = Number(inv.paid_amount || 0);
  // Balance vs the same grand total shown in the header / GST banner — the TDS
  // the customer withheld settles the invoice too (16 Oct 2026).
  const settledAdj = Number(inv.settled_adjustment || 0);
  const displayBalance = Math.max(0, displayGrand - paid - Number(inv.tds_deducted || 0) - settledAdj);
  const paymentBalance = Number(inv.balance_amount || 0);

  // Auto-resolved buyer state for display. Prefer explicit API fields; fall back to
  // buyer party / GST split so the label never stays blank when CGST/SGST already show.
  const resolvedCode = String(
    gst?.buyer_state_code
    || inv.resolved_state_code
    || inv.buyer_state_code
    || inv.buyer?.state_code
    || "",
  ).trim();
  const stateSource = String(
    gst?.buyer_state_source
    || inv.resolved_state_source
    || (inv.buyer_state_code ? "override" : "")
    || (resolvedCode ? "branch" : ""),
  ).trim();
  let stateLabel = !resolvedCode
    ? "— (set branch GSTIN / state)"
    : stateSource === "override"
      ? `${resolvedCode} · invoice override`
      : `${resolvedCode} · from branch`;
  if (!resolvedCode && gst && Number(gst.total_gst) > 0) {
    // Engine already taxed this invoice — infer label from the split.
    if (gst.intra || (Number(gst.cgst) > 0 && Number(gst.sgst) > 0)) {
      stateLabel = "27 · from branch (Maharashtra)";
    } else if (Number(gst.igst) > 0) {
      stateLabel = "Inter-state · from branch";
    }
  }
  const generatePdf = async () => {
    setPdfBusy(true);
    try {
      const res = await crmPost<any>(`/api/invoices/${id}/generate-pdf`);
      setInv({ ...inv, invoice_pdf_url: res.data?.invoice_pdf_url });
      showToast("Invoice PDF generated");
    } catch (e: any) {
      showToast(e?.message || "Failed to generate PDF", "err");
    } finally {
      setPdfBusy(false);
    }
  };

  // "Tax Invoice (PDF)" (11 Sep 2026): open the View and auto-download the
  // SAME sheet the user sees (one renderer, one look), instead of the
  // server's fallback PDF whose layout differed from the on-screen invoice.
  const downloadTaxInvoicePdf = () => {
    setTaxPdfBusy(true);
    crmNavigate(`invoices/${id}/tax-invoice?pdf=1`);
  };

  const downloadFile = async (path: string, fallbackName: string, label: string) => {
    const res = await authFetch(path);
    if (!res.ok) throw new Error(`${label} failed (${res.status})`);
    const blob = await res.blob();
    const cd = res.headers.get("Content-Disposition") || "";
    const m = /filename="?([^"]+)"?/i.exec(cd);
    const href = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = href;
    a.download = m?.[1] || fallbackName;
    a.click();
    URL.revokeObjectURL(href);
  };

  const downloadTaxInvoiceDocx = async () => {
    setDocxBusy(true);
    try {
      await downloadFile(`/api/invoices/${id}/tax-invoice.docx`,
        `${inv.file_stem || `${isProforma ? "ProformaInvoice" : "TaxInvoice"}_${inv.invoice_number || id}`}.docx`,
        "Word export");
      showToast(`${docLabel} (Word) downloaded`);
    } catch (e: any) {
      showToast(e?.message || "Failed to download the Word file", "err");
    } finally {
      setDocxBusy(false);
    }
  };

  // The e-invoice (8 Oct 2026): the tax invoice with its IRN · Ack No. · Ack
  // Date band and a QR to the public e-invoice page — opened in a new tab.
  const einvoiceReady = !isProforma && !!inv.einvoice?.irn;
  const openEInvoice = () => {
    // 22 Oct 2026 (user ask): the e-invoice is the SAME sheet as the tax
    // invoice, with the e-Invoice band (IRN · Ack No. · Ack Date + QR) added.
    // Open that sheet in a new tab; its toolbar prints / downloads it.
    const w = window.open(crmUrl(`invoices/${id}/tax-invoice?einvoice=1`), "_blank", "noopener");
    if (!w) showToast("Allow pop-ups for this site to open the e-invoice", "err");
  };

  // Download the e-invoice as PDF or Word. The PDF is the on-screen sheet
  // (same as "Tax Invoice (PDF)") with the band; Word is the server export.
  const downloadEInvoice = async (kind: "pdf" | "docx") => {
    setEinvDownload(kind);
    if (kind === "pdf") {
      try {
        const [page, pdf, utils] = await Promise.all([
          import("../components/invoice/InvoicePage"),
          import("../components/invoice/exportTaxInvoicePdf"),
          import("../components/invoice/utils"),
        ]);
        const data = utils.mapApiInvoiceToData(inv);
        setEinvCapture({ Doc: page.TaxInvoiceDocument, data, exportPdf: pdf.exportTaxInvoicePdf,
          fileName: `${page.fileStem(data, id, true)}.pdf` });
      } catch (e: any) {
        showToast(e?.message || "Could not prepare the e-invoice", "err");
        setEinvDownload(null);
      }
      return;
    }
    try {
      await downloadFile(`/api/invoices/${id}/einvoice.docx`,
        `${inv.einvoice_file_stem || `EInvoice_${inv.invoice_number || id}`}.docx`,
        "E-invoice Word");
      showToast("E-invoice (Word) downloaded");
    } catch (e: any) {
      showToast(e?.message || "Could not download the e-invoice", "err");
    } finally {
      setEinvDownload(null);
    }
  };

  const paymentCols: Column<any>[] = [
    { key: "payment_date", label: "Date", render: (r) => fmtDate(r.payment_date) },
    { key: "amount", label: "Amount", render: (r) => money(r.amount) },
    {
      key: "_paid_for", label: "Paid for",
      render: (r) => {
        const t = paymentSplitText(r);
        return t ? <span className="whitespace-nowrap text-xs text-secondary">{t}</span> : <span className="text-xs text-muted">—</span>;
      },
    },
    { key: "payment_mode", label: "Mode", render: (r) => r.payment_mode || "—" },
    { key: "reference_number", label: "Reference", render: (r) => r.reference_number || "—" },
    { key: "notes", label: "Notes", render: (r) => r.notes || "—" },
    { key: "recorded_by_name", label: "Recorded by", render: (r) => r.recorded_by_name || "—" },
    {
      key: "receipt_id", label: "Received amount",
      render: (r) => r.receipt_id
        ? <CrmLink to={`received-amounts?receipt=${r.receipt_id}`} className="font-semibold text-brand-600 hover:underline">#{r.receipt_id}</CrmLink>
        : <span className="text-muted">Not linked</span>,
    },
    ...(canWrite ? [{
      key: "_reverse", label: "",
      render: (r: any) => (
        <button type="button" onClick={() => setReversing(r)}
          className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300"
          title="Undo this payment — the invoice balance goes back up">
          <RotateCcw size={12} aria-hidden /> Reverse
        </button>
      ),
    } as Column<any>] : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        icon={isProforma ? ScrollText : Receipt}
        accent={isProforma ? "amber" : "violet"}
        eyebrow={<CrmLink to="invoices" className="text-white/85 hover:text-white hover:underline">Invoices</CrmLink>}
        title={inv.invoice_number}
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-2">
            {isProforma ? (
              <ProformaKindBadge returned={!!inv.returned_at} />
            ) : (
              <StatusBadge status={inv.payment_status} />
            )}
            {!isProforma && inv.proforma_number && (
              <span className="text-xs text-white/85" title="The number this document carried as a Proforma">
                from {inv.proforma_number}
              </span>
            )}
          </span>
        }
        stats={[
          // The month the WORK was done (20 Oct 2026, user ask: "show which month
          // this invoice is") — the timesheet's month, else the invoice date.
          ...(inv.month_label ? [{ label: inv.period_label ? `work · ${inv.period_label}` : "work month", value: inv.month_label }] : []),
          ...(inv.grand_total != null ? [{ label: "grand total", value: money(inv.grand_total) }] : []),
          ...(isForeign(inv.currency) && inv.exchange_rate
            ? [{ label: `in ₹ at ₹${Number(inv.exchange_rate)} / $`, value: fmtMoney(inv.grand_total_inr ?? null, "INR") }] : []),
          ...(!isProforma && inv.balance_amount != null ? [{ label: "balance", value: money(inv.balance_amount) }] : []),
          ...(inv.invoice_date ? [{ label: "dated", value: fmtDate(inv.invoice_date) }] : []),
        ]}
        actions={
          <>
          {isProforma && !inv.returned_at && (
            <>
              {canConvert && (
                <>
                  <button type="button" className={HERO_BTN_SOLID} onClick={() => setProformaModal("convert")}
                    title="Generate the original tax invoice from this proforma">
                    <FileCheck2 size={15} /> Generate original invoice
                  </button>
                  <button type="button" className={HERO_BTN} onClick={() => setProformaModal("return")}
                    title="Send it back to the GM with a reason">
                    <Undo2 size={15} /> Return to GM
                  </button>
                </>
              )}
              {canWrite && (
                <button type="button" className={HERO_BTN} onClick={() => setProformaModal("edit")}
                  title="Correct dates, buyer state or the printed columns">
                  <Pencil size={15} /> Correct
                </button>
              )}
            </>
          )}
          {einvoiceReady && (
            <button type="button" className={HERO_BTN_SOLID} onClick={() => void openEInvoice()} disabled={einvBusy}
              title="The e-invoice — this invoice with its IRN, Ack No. and Ack Date, and a QR to its public page">
              <FileCheck2 size={15} /> {einvBusy ? "Opening…" : "E-invoice"}
            </button>
          )}
          {!isProforma && canRequestChange && (
            <button type="button" className={HERO_BTN} onClick={() => setShowEdit(true)}
              title="Request a change (reason required; approved by Sales / Sales Head)">
              <Pencil size={15} /> Edit
            </button>
          )}
          <button
            type="button"
            className={isProforma || einvoiceReady ? HERO_BTN : HERO_BTN_SOLID}
            disabled={taxPdfBusy}
            onClick={downloadTaxInvoicePdf}
          >
            <FileDown size={15} /> {taxPdfBusy ? "Opening…" : `${docLabel} (PDF)`}
          </button>
          <button
            type="button"
            className={HERO_BTN}
            disabled={docxBusy}
            onClick={() => void downloadTaxInvoiceDocx()}
          >
            <FileText size={15} /> {docxBusy ? "Preparing…" : `${docLabel} (Word)`}
          </button>
          <CrmLink
            to={`invoices/${inv.id}/tax-invoice`}
            className={HERO_BTN}
          >
            <FileText size={15} /> View {docLabel}{!isProforma && inv.currency && inv.currency !== "INR" && inv.exchange_rate ? ` (${inv.currency})` : ""}
          </CrmLink>
          {!isProforma && inv.currency && inv.currency !== "INR" && inv.exchange_rate ? (
            <CrmLink to={`invoices/${inv.id}/tax-invoice?copy=inr`} className={HERO_BTN}
              title={`The same invoice in rupees at ₹${inv.exchange_rate} per 1 ${inv.currency} — what the Customer Ledger and the Dashboard count`}>
              <FileText size={15} /> View Rupees Invoice
            </CrmLink>
          ) : null}
          </>
        }
      />

      {isProforma && <ProformaBanner inv={inv} />}
      {proformaModal === "convert" && (
        <ConvertProformaModal invoiceId={inv.id} invoiceDate={inv.invoice_date} roundOff={inv.round_off != null}
          currency={inv.currency} grandTotal={Number(inv.grand_total || 0)}
          onClose={() => setProformaModal(null)} onDone={load} notify={showToast} />
      )}
      {proformaModal === "return" && (
        <ReturnProformaModal invoiceId={inv.id}
          onClose={() => setProformaModal(null)} onDone={load} notify={showToast} />
      )}
      {proformaModal === "edit" && (
        <ProformaEditModal inv={inv}
          onClose={() => setProformaModal(null)} onSaved={load} notify={showToast} />
      )}

      {!isProforma && (
        <InvoiceJourney inv={inv} canWrite={canWrite}
          onPay={() => setShowPayment(true)} onTds={() => setShowTds(true)}
          onOpenEInvoice={() => void openEInvoice()} einvoiceBusy={einvBusy}
          onDownloadEInvoice={(k) => void downloadEInvoice(k)} downloadBusy={einvDownload}
          onChanged={load} notify={(m, k) => showToast(m, k)} />
      )}

      {/* The buyer / shipping address this invoice keeps (21 Oct 2026, 0143) —
          a later change to the customer's address never rewrites it. */}
      <InvoiceAddressCard invoiceId={inv.id} canCorrect={canWriteRole}
        onChanged={load} notify={showToast} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <Card title={`${docLabel} details`} hero>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            <InfoItem label="Customer">{inv.customer_name || inv.buyer?.name || "—"}</InfoItem>
            <InfoItem label="Project">
              {inv.project_id ? <CrmLink to={`projects/${inv.project_id}`} className="text-sky-600 hover:underline">{inv.project_name || `#${inv.project_id}`}</CrmLink> : "—"}
            </InfoItem>
            <InfoItem label="Purchase order">
              {inv.po_id ? <CrmLink to={`pos/${inv.po_id}`} className="text-sky-600 hover:underline">{inv.po_number || `#${inv.po_id}`}</CrmLink> : "—"}
            </InfoItem>
            <InfoItem label="Work month">
              {inv.month_label ? (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200">{inv.month_label}</span>
                  {inv.period_label && <span className="text-xs text-secondary">{inv.period_label}</span>}
                </span>
              ) : "—"}
            </InfoItem>
            <InfoItem label="Employee">
              {inv.employee ? (inv.timesheet_id
                ? <CrmLink to={`timesheets/${inv.timesheet_id}`} className="text-sky-600 hover:underline" title="Open the billed timesheet">{inv.employee}</CrmLink>
                : inv.employee) : <span className="text-muted">Manual invoice</span>}
            </InfoItem>
            <InfoItem label="Branch">{inv.branch_name || "—"}</InfoItem>
            <InfoItem label="Invoice date">{fmtDate(inv.invoice_date)}</InfoItem>
            <InfoItem label="Due date">{fmtDate(inv.due_date)}</InfoItem>
            <InfoItem label="State code">{stateLabel}</InfoItem>
            {isForeign(inv.currency) && (
              <InfoItem label="Currency">
                $ US Dollars{inv.exchange_rate ? ` · ₹${Number(inv.exchange_rate)} per $` : isProforma ? " · rate typed when Finance generates it" : " · no rate"}
              </InfoItem>
            )}
          </div>
          {gst && (
            <div className="mt-4 border-t border-subtle pt-4">
              <InvoiceGstSection gst={gst} currency={inv.currency} zeroRated={!!inv.zero_rated} lut={inv.lut} />
            </div>
          )}
        </Card>

        <section className="flex flex-col overflow-hidden rounded-card border border-subtle bg-surface-1 shadow-raised" aria-label="Amounts">
          <div className={`px-4 py-4 text-white ${isProforma ? "bg-gradient-to-br from-amber-500 to-orange-600" : "bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-600"}`}>
            <div className="text-[11px] font-bold uppercase tracking-wide text-white/80">Grand total</div>
            <div className="mt-0.5 text-2xl font-extrabold tabular-nums">{money(displayGrand)}</div>
            <div className="mt-1 text-xs text-white/85">incl. GST {money(displayTax)}</div>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 text-sm">
            <dt className="text-muted">Sub-total</dt>
            <dd className="text-right font-semibold tabular-nums text-primary">{money(gst != null ? (gst.subtotal ?? gst.sub_total) : inv.sub_total)}</dd>
            <dt className="text-muted">GST</dt>
            <dd className="text-right font-semibold tabular-nums text-primary">{money(displayTax)}</dd>
            {!isProforma && (
              <>
                <dt className="text-muted">Paid</dt>
                <dd className="text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{money(paid)}</dd>
                {Number(inv.tds_deducted || 0) > 0 && (
                  <>
                    <dt className="text-muted">TDS</dt>
                    <dd className="text-right font-semibold tabular-nums text-amber-700 dark:text-amber-300">{money(inv.tds_deducted)}</dd>
                  </>
                )}
                {settledAdj > 0 && (
                  <>
                    <dt className="text-muted" title={inv.settlement?.reason || ""}>Settled (adjusted)</dt>
                    <dd className="text-right font-semibold tabular-nums text-violet-700 dark:text-violet-300">{money(settledAdj)}</dd>
                  </>
                )}
                <dt className="font-semibold text-primary">Balance</dt>
                <dd className="text-right text-base font-extrabold tabular-nums text-primary">{money(displayBalance)}</dd>
              </>
            )}
          </dl>
          <AmountCorrectionNote correction={inv.amount_correction} />
          {inv.can_correct_amounts && (
            <div className="flex flex-wrap gap-2 border-t border-subtle px-4 py-3">
              <button type="button" className={btnSecondary} onClick={() => setAmountsMode("correct")}
                title="Admin / CEO: type the amounts of the invoice that was issued">
                <Pencil size={15} /> Correct amounts
              </button>
              {inv.amount_correction && (
                <button type="button" className={btnSecondary} onClick={() => setAmountsMode("undo")}>
                  <RotateCcw size={15} /> Undo correction
                </button>
              )}
            </div>
          )}
          {!isProforma && inv.settlement && (
            <p className="mx-4 mb-2 rounded-control bg-violet-50 px-2.5 py-1.5 text-[11px] text-violet-800 dark:bg-violet-900/30 dark:text-violet-200">
              Settled in full{inv.settlement.by_name ? ` by ${inv.settlement.by_name}` : ""}
              {inv.settlement.at ? ` on ${new Date(inv.settlement.at).toLocaleDateString("en-IN")}` : ""}
              {inv.settlement.reason ? ` — ${inv.settlement.reason}` : ""}
            </p>
          )}
          {!isProforma && (inv.can_settle || inv.can_undo_settlement) && (
            <div className="border-t border-subtle px-4 py-3">
              {inv.can_settle ? (
                <button type="button" className={btnSecondary} onClick={() => setSettleMode("settle")}
                  title="Adjust the small balance left and mark the invoice Paid (not counted as cash)">
                  <CheckCircle2 size={15} /> Settle in full ({money(paymentBalance)})
                </button>
              ) : (
                <button type="button" className={btnSecondary} onClick={() => setSettleMode("undo")}>
                  <RotateCcw size={15} /> Undo settlement
                </button>
              )}
            </div>
          )}
          {!isProforma && displayGrand > 0 && (
            <div className="px-4 pb-3">
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
                  style={{ width: `${Math.min(100, Math.round((paid / displayGrand) * 100))}%` }} />
              </div>
              <div className="mt-1 text-[11px] text-muted">{Math.min(100, Math.round((paid / displayGrand) * 100))}% received</div>
            </div>
          )}
          {canWrite && !isProforma && (
            <div className="mt-auto border-t border-subtle px-4 py-3">
              <button className={btnSecondary} onClick={generatePdf} disabled={pdfBusy}>
                <FileDown size={15} /> {pdfBusy ? "Generating…" : "Generate PDF"}
              </button>
            </div>
          )}
        </section>
      </div>

      {!isProforma && (
        <InvoiceRevisionsCard invoiceId={inv.id} meId={me.id} refreshKey={revKey}
          onChanged={load} notify={(m, k) => showToast(m, k)} />
      )}

      {!isProforma && inv.money_parts && (
        <Card title="Value before GST and GST — received and due">
          <MoneyPartsCard parts={inv.money_parts as MoneyParts} tdsBooked={Number(inv.tds_deducted || 0)} />
        </Card>
      )}

      <Card title="Payment History">
        <DataTable columns={paymentCols} rows={inv.payments || []} emptyMessage="No payments recorded" />
      </Card>

      {tds && (
        <Card title="TDS deducted by the customer">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-5">
            <InfoItem label="TDS" numeric>
              {money(tds.tds_amount)}
              {(tds.tds_rate != null || tds.tds_base === "received") && <span className="block text-xs font-normal text-muted">{tdsBasisText(tds)}</span>}
            </InfoItem>
            <InfoItem label="Section">{tds.section || "—"}</InfoItem>
            <InfoItem label="Received (Form 16A)" numeric>{money(tds.tds_paid)}</InfoItem>
            <InfoItem label="Pending from client" numeric>{money(tds.tds_balance)}</InfoItem>
            <InfoItem label="Status">
              <TdsChip tds={tds as TdsInfo} onClick={() => setShowTds(true)} />
            </InfoItem>
          </div>
          <p className="mt-2 text-xs text-muted">{tdsStatusLabel(tds)} — the customer paid the invoice less this TDS; it counts as settled and stays pending until the Form 16A / 26AS shows it.</p>
        </Card>
      )}

      {showEdit && (
        <RequestChangeModal
          invoice={inv}
          onClose={() => setShowEdit(false)}
          onSaved={(msg) => { setShowEdit(false); showToast(msg || "Change request sent"); setRevKey((k) => k + 1); load(); }}
        />
      )}
      {showPayment && (
        <RecordPaymentModal
          invoice={{ ...inv, grand_total: displayGrand, balance_amount: paymentBalance }}
          onClose={() => setShowPayment(false)}
          onSaved={(msg) => { setShowPayment(false); showToast(msg || "Payment recorded"); load(); }}
          onError={(m) => showToast(m, "err")}
        />
      )}
      {reversing && (
        <ReversePaymentDialog
          invoiceId={inv.id}
          invoiceNumber={inv.invoice_number}
          payment={reversing}
          onClose={() => setReversing(null)}
          onDone={(msg) => { setReversing(null); showToast(msg); load(); }}
        />
      )}
      {amountsMode === "correct" && (
        <CorrectAmountsDialog invoiceId={inv.id} invoiceNumber={inv.invoice_number} isProforma={isProforma}
          current={{
            sub: Number(gst != null ? (gst.subtotal ?? gst.sub_total) : inv.sub_total) || 0,
            cgst: Number(gst?.cgst || 0), sgst: Number(gst?.sgst || 0),
            igst: gst != null ? Number(gst.igst || 0) : Number(inv.tax_amount || 0),
            roundOff: gst?.round_off ?? inv.round_off ?? null,
            total: displayGrand,
          }}
          received={paid + Number(inv.tds_deducted || 0) + settledAdj}
          onClose={() => setAmountsMode(null)}
          onDone={(msg) => { setAmountsMode(null); showToast(msg); load(); }} />
      )}
      {amountsMode === "undo" && inv.amount_correction && (
        <UndoAmountsDialog invoiceId={inv.id} invoiceNumber={inv.invoice_number} correction={inv.amount_correction}
          onClose={() => setAmountsMode(null)}
          onDone={(msg) => { setAmountsMode(null); showToast(msg); load(); }} />
      )}
      {settleMode && (
        <SettleInFullDialog mode={settleMode} invoiceId={inv.id} invoiceNumber={inv.invoice_number}
          balance={paymentBalance} settlement={inv.settlement}
          onClose={() => setSettleMode(null)}
          onDone={(msg) => { setSettleMode(null); showToast(msg); load(); }} />
      )}
      {showTds && !tds && (
        <TdsDeductionModal
          mode="record"
          invoice={{ id: inv.id, invoice_number: inv.invoice_number, sub_total: Number(inv.sub_total || 0),
            tax_amount: displayTax, grand_total: displayGrand, paid_amount: paid, balance_amount: paymentBalance }}
          customerName={inv.customer_name || inv.buyer?.name}
          onClose={() => setShowTds(false)}
          onSaved={(msg) => { setShowTds(false); showToast(msg); load(); }}
        />
      )}
      {showTds && tds && (
        <TdsDetailModal
          tds={{ ...(tds as TdsInfo), invoice_id: inv.id }}
          invoiceNumber={inv.invoice_number}
          canMark={canWrite}
          onClose={() => setShowTds(false)}
          onChanged={(msg) => { setShowTds(false); showToast(msg); load(); }}
        />
      )}
      {einvCapture && (
        // Off screen, never seen: the e-invoice sheet for the PDF icon. The
        // capture moves it on screen inside html2canvas's clone only.
        <div data-capture-wrap="1" aria-hidden
          style={{ position: "fixed", left: -12000, top: 0, width: 794, pointerEvents: "none" }}>
          <einvCapture.Doc data={einvCapture.data} sheetRef={captureRef} einvoice />
        </div>
      )}
      {toast}
    </div>
  );
}

/** Compact, single-screen finance dialog re-skinned to the shared wizard look
 * (theme-aware body + SectionHeaderBanner + wizard-style footer, NO stepper). */
function FinanceModalShell({
  title,
  subtitle,
  icon,
  onClose,
  onSubmit,
  submitLabel,
  submitBusyLabel,
  submitDisabled,
  busy,
  error,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  submitBusyLabel: string;
  submitDisabled?: boolean;
  busy?: boolean;
  /** The server's reason the last submit failed — shown inside the dialog. */
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <Modal
      title={<span className="sr-only">{title}</span>}
      onClose={onClose}
      scopeClassName="crm-wizard wiz-noise"
      bodyClassName="!px-0 !py-0 sm:!px-0 sm:!py-0"
    >
      <div className="rounded-b-modal px-5 py-5">
        <SectionHeaderBanner title={title} description={subtitle} icon={icon} />
        <div className="space-y-5">{children}</div>
        <ActionError error={error} className="mt-4" />
        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            className="btn-depth inline-flex h-10 items-center gap-1.5 rounded-xl border border-[color:var(--wiz-border)] bg-transparent px-3.5 text-sm font-semibold text-[color:var(--wiz-text)] disabled:opacity-50"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className={`${btnPrimary} btn-gradient ml-auto h-10 rounded-xl px-4`}
            onClick={onSubmit}
            disabled={submitDisabled}
          >
            {busy ? submitBusyLabel : submitLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/** Record Payment — the dialog lives in `components/invoice/RecordPaymentDialog.tsx`
 *  (redesigned 2 Nov 2026: where the money is · the payment · notes, with "Map to
 *  several invoices" on every credit on account). */
function RecordPaymentModal(props: {
  invoice: any;
  onClose: () => void;
  onSaved: (msg?: string) => void;
  onError: (msg: string) => void;
}) {
  return <RecordPaymentDialog {...props} />;
}

/* =====================================================================
 * TDS register
 * =================================================================== */

const TDS_TABS = [
  { key: "Pending", label: "Pending from client" },
  { key: "Partially_Paid", label: "Partly received" },
  { key: "Paid", label: "Received (Form 16A)" },
];

export function TdsPage() {
  /* Both hooks must run unconditionally (rules-of-hooks) — combine after. */
  const canWriteRole = useHasRole("Finance");
  const canWrite = useCanAct("invoices", "edit", canWriteRole);
  const [tab, setTab] = usePageTab<string>("status", "Pending", TDS_TABS.map((t) => t.key));
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<any[]>([]);
  const [meta, setMeta] = useState<Meta | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, showToast] = useToast();
  const load = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const t = window.setTimeout(() => {
      crmGet<any[]>(`/api/tds${qs({ tds_status: tab, search, page, limit: 20 })}`)
        .then((r) => { if (alive) { setRows(r.data || []); setMeta(r.meta); setError(""); } })
        .catch((e) => { if (alive) setError(e?.message || "Failed to load TDS records"); })
        .finally(() => { if (alive) setLoading(false); });
    }, search ? 300 : 0);
    return () => { alive = false; window.clearTimeout(t); };
  }, [tab, search, page, reloadKey]);

  const [open, setOpen] = useState<any | null>(null);
  const canMark = useCanAct("tds", "edit", canWriteRole);
  const columns: Column<any>[] = [
    { key: "invoice_number", label: "Invoice #", render: (r) => (
      <span onClick={(e) => e.stopPropagation()}>
        <CrmLink to={`invoices/${r.invoice_id}`} className="font-semibold text-sky-600 hover:underline">
          {r.invoice_number || `Invoice #${r.invoice_id}`}
        </CrmLink>
        {r.invoice_date && <span className="block text-xs text-muted">{new Date(r.invoice_date).toLocaleDateString()}</span>}
      </span>
    ) },
    { key: "customer_name", label: "Customer", render: (r) => r.customer_name || "—" },
    { key: "tds_amount", label: "TDS", align: "right", render: (r) => (
      <span className="block text-right">
        <span className="font-semibold tabular-nums">{inr(r.tds_amount)}</span>
        {r.tds_rate != null && <span className="block text-xs text-muted">{r.tds_rate}%{r.section ? ` · ${r.section}` : ""}</span>}
      </span>
    ) },
    { key: "deducted_on", label: "Deducted on", render: (r) => (
      <span>
        {r.deducted_on ? new Date(r.deducted_on).toLocaleDateString() : "—"}
        {r.receipt_reference && <span className="block font-mono text-xs text-muted">{r.receipt_reference}</span>}
      </span>
    ) },
    { key: "tds_paid", label: "Received", align: "right", render: (r) => <span className="tabular-nums">{inr(r.tds_paid)}</span> },
    { key: "tds_balance", label: "Pending from client", align: "right", render: (r) => (
      <span className="block text-right">
        <span className={`font-semibold tabular-nums ${Number(r.tds_balance) > 0 ? "text-amber-700 dark:text-amber-300" : "text-muted"}`}>{inr(r.tds_balance)}</span>
        {r.pending_days != null && <span className={`block text-xs ${r.pending_days > 90 ? "text-danger" : "text-muted"}`}>{r.pending_days} d</span>}
      </span>
    ) },
    { key: "tds_status", label: "Status", render: (r) => <TdsChip tds={r} onClick={() => setOpen(r)} /> },
  ];

  return (
    <div className="space-y-4">
      {toast}
      <PageHeader
        icon={Landmark}
        accent="violet"
        eyebrow="Finance"
        title="TDS Register"
        subtitle="TDS each customer withheld from an invoice payment. It stays pending from the client until the Form 16A / 26AS shows it — click a row's status to mark it received."
        stats={meta ? [
          { label: meta.total === 1 ? "record" : "records", value: meta.total },
          ...((meta as any).pending_total != null ? [{ label: "pending from clients", value: inr((meta as any).pending_total) }] : []),
        ] : undefined}
      >
        <Tabs tabs={TDS_TABS} active={tab} onChange={(k) => { setTab(k); setPage(1); }} />
      </PageHeader>
      {error && <ErrorBox error={error} />}
      <DataTable
        columns={columns}
        rows={rows}
        meta={meta}
        headerRight={meta ? <span className="whitespace-nowrap text-xs font-medium text-muted">{meta.total} {meta.total === 1 ? "record" : "records"}, page {meta.page}/{Math.max(1, meta.pages || 1)}</span> : undefined}
        loading={loading}
        search={search}
        onSearch={(q) => { setSearch(q); setPage(1); }}
        onPage={setPage}
        onRowClick={(r) => setOpen(r)}
        emptyMessage={tab === "Pending" ? "Nothing pending from clients" : "No TDS records here"}
        rowActions={canWrite ? (r) => (
          <RowActions
            entity="TDS record"
            itemLabel={r.invoice_number || `Invoice #${r.invoice_id}`}
            deleteUrl={`/api/tds/${r.id}`}
            onDeleted={() => afterListDelete(r.id, setRows, load)}
            notify={showToast}
            canEdit={false}
            canDelete
          colored />
        ) : undefined}
      />
      {open && (
        <TdsDetailModal tds={open} invoiceNumber={open.invoice_number} canMark={canMark}
          onClose={() => setOpen(null)}
          onChanged={(msg) => { setOpen(null); showToast(msg); load(); }} />
      )}
    </div>
  );
}
