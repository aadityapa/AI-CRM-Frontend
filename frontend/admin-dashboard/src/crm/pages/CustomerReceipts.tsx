/**
 * Customer Received Amount (7 Sep 2026, user request). Every bank credit
 * Finance records from a customer, and the employees' invoices it settled.
 *
 * 16 Oct 2026 (user ask: "remove it from Projects and map it with the branch"):
 * it is no longer a Projects hub tab. It lives in two places —
 *   * the customer BRANCH page (Customers ▸ customer ▸ branch ▸ Received
 *     Amount): `scope` = that customer + branch; the list shows only that
 *     branch's receipts and "Add received amount" is locked to it;
 *   * the "Received Amount" sidebar page (`received-amounts`, Finance / Admin):
 *     every branch, grouped Customer ▸ Branch.
 *
 * "Add received amount" asks for Received Date, Amount, Payment Mode,
 * Reference Number, the invoices it covers (multi-select, per employee) and
 * Notes. The server allocates the amount across the ticked invoices oldest
 * first; anything left over stays on the receipt as unallocated.
 *
 * TDS (16 Oct 2026, Finance ask): ticking an invoice in "Add received amount"
 * asks whether the customer deducted TDS (`TdsDeductionModal`: rate %, base
 * before GST / total) and shows the amount to receive from the customer. The
 * TDS settles the invoice beside the cash and is followed separately as
 * "Pending from client" — the chip on every receipt line opens it
 * (`TdsDetailModal`, Mark received when the Form 16A is in).
 *
 * 19 Oct 2026 (user ask): a third home — the CUSTOMER page's "Received Amount"
 * tab (after Project Employees): every branch of that customer, Add locked to
 * the customer (the branch is picked in the dialog). The dialog takes the
 * PROOF of the credit — a bank screenshot (paste with Ctrl+V), remittance
 * advice or UTR PDF (`POST /api/customer-receipts/proof`) — kept on the receipt
 * and on every invoice payment it makes; a saved receipt can get its proof
 * later (`PUT …/{id}/proof`). Each open invoice shows the month it bills, the
 * employee, project, due date and how late it is.
 *
 * API: routers/crm/customer_receipts.py.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Clock, FileImage, Link2, Lock, MapPin, Pencil, Percent, Plus, Trash2, Upload, Wallet, X } from "lucide-react";
import {
  DEFAULT_SECTIONS, TdsChip, TdsDeductionModal, TdsDetailModal, locksCash, netDue, sendsTds, tdsChipText, tdsPayload,
  type TdsChoice, type TdsInfo, type TdsSection,
} from "../components/invoice/TdsDeduction";
import { DialogActions, DialogFailure, DialogHero, DialogSection } from "../components/dialogKit";
import { crmDelete, crmGet, crmPost, crmUpload, qs } from "../api";
import { fileViewHref } from "./FileView";
import type { Meta } from "../api";
import { useHasRole } from "../CrmApp";
import { useCanAct } from "../useAccess";
import { useActiveCustomers } from "../lib/activeCustomers";
import { DataTable } from "../components/DataTable";
import type { Column, ColumnFilterValue } from "../components/DataTable";
import { CustomerGroupedList, ViewToggle, useGroupView } from "../components/CustomerGroupedList";
import { fetchAllMaster } from "../lib/fetchAllMaster";
import { CrmLink } from "../routerHooks";
import { HERO_BTN_SOLID, PageHeader } from "../components/PageHeader";
import {
  ConfirmModal, ErrorBox, Modal, btnPrimary, inputCls, useToast,
} from "../components/ui";
import {
  PAYMENT_MODES, ProofChip, blockNote, daysLate, fmtDate, inr, isoDay, pillCls,
  type BranchOption, type BranchScope, type InvoiceOption, type Receipt,
} from "./receipts/receiptShared";
import { ReceiptDetailModal, isLikelyMatch, isPartlyPaid, mapPlan, orderByLikelyMatch } from "./receipts/ReceiptWorkbench";
import { InvoiceSearchHits, type InvoiceHit } from "./receipts/InvoiceSearchHits";
import { BranchModeToggle, BranchSummary, PickChip, branchTotals, type BranchPick } from "./receipts/BranchSummary";

export { daysLate };
export type { BranchScope };


/** The customer page's "By branch / One list" choice, per browser. */
const BRANCH_MODE_KEY = "crm.receipts.customerView";

/** Branch groups in the order of the branch cards: biggest payer first, the
 *  receipts with no branch last. */
const byBranchPaid = (a: { rows: Receipt[]; name: string }, b: { rows: Receipt[]; name: string }) => {
  const none = (g: { rows: Receipt[] }) => (g.rows.some((r) => !r.branch_id) ? 1 : 0);
  const paid = (g: { rows: Receipt[] }) => g.rows.reduce((s, r) => s + Number(r.amount || 0), 0);
  return none(a) - none(b) || paid(b) - paid(a) || a.name.localeCompare(b.name);
};

/** One group per (customer, branch) in the grouped view — a stable number key. */
const groupKey = (r: { customer_id: number; branch_id?: number | null }) => r.customer_id * 100000 + (r.branch_id || 0);


export function CustomerReceiptsPage({ scope, standalone = false }: {
  /** Set on the branch page: only that branch, Add locked to it. */
  scope?: BranchScope;
  /** The sidebar page: full-width header, grouped Customer ▸ Branch. */
  standalone?: boolean;
} = {}) {
  const invEdit = useCanAct("invoices", "edit", useHasRole("Finance"));
  // 25 Nov 2026: the "Received Amount" page granted at Edit in Access Control works it too.
  const pageEdit = useCanAct("received-amounts", "edit", false);
  const canEdit = invEdit || pageEdit;
  const [toastNode, showToast] = useToast();
  const [rows, setRows] = useState<Receipt[]>([]);
  const [meta, setMeta] = useState<(Meta & { total_received?: number }) | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  // `?q=` (20 Nov 2026) — the invoice page's "Map in Received Amount" link.
  const [search, setSearch] = useState(() => {
    try { return new URLSearchParams(window.location.search).get("q") || ""; } catch { return ""; }
  });
  const [debounced, setDebounced] = useState("");
  const [sort, setSort] = useState<{ by: string; dir: "asc" | "desc" }>({ by: "received_date", dir: "desc" });
  const [colFilters, setColFilters] = useState<Record<string, ColumnFilterValue>>({});
  const [customers, setCustomers] = useState<{ value: string; label: string }[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [removing, setRemoving] = useState<Receipt | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  // The receipt open in the workbench (22 Oct 2026) — row click, or a row button
  // that opens straight into Map invoices / Edit details.
  const [detail, setDetail] = useState<{ receipt: Receipt; start?: "map" | "edit" | null } | null>(null);
  // "TDS pending from client" pop-up (16 Oct 2026).
  const [tdsOpen, setTdsOpen] = useState<{ tds: TdsInfo; invoiceNumber?: string | null } | null>(null);
  const canMarkTds = useCanAct("tds", "edit", useHasRole("Finance"));

  useEffect(() => {
    const t = window.setTimeout(() => { setDebounced(search); setPage(1); }, 350);
    return () => window.clearTimeout(t);
  }, [search]);
  useEffect(() => {
    crmGet<any[]>("/api/customers/names?status=Active")
      .then((r) => setCustomers((r.data || []).map((c: any) => ({ value: String(c.id), label: String(c.name) }))
        .sort((a: any, b: any) => a.label.localeCompare(b.label))))
      .catch(() => {});
  }, []);

  // Customer-wise view (14 Sep 2026, like Purchase Orders): fetch every page
  // of the current filters so each customer's section is complete.
  const [groupView, setView] = useGroupView();
  // Primitives, so a parent re-render (a fresh `scope` object) never refetches.
  const scopeCustomer = scope?.customerId ?? null;
  const scopeBranch = scope?.branchId ?? null;
  // The customer page (24 Nov 2026, user ask "place it branch-wise"): branch
  // cards on top, the receipts grouped by branch (or one list), a card narrows
  // the list to that branch.
  const customerScoped = scopeCustomer != null && !scopeBranch;
  const [branchMode, setBranchModeState] = useState<"branch" | "flat">(() => {
    try { return localStorage.getItem(BRANCH_MODE_KEY) === "flat" ? "flat" : "branch"; } catch { return "branch"; }
  });
  const setBranchMode = (m: "branch" | "flat") => {
    setBranchModeState(m);
    setPage(1);
    try { localStorage.setItem(BRANCH_MODE_KEY, m); } catch { /* private window */ }
  };
  const [branchPick, setBranchPick] = useState<BranchPick>(null);
  const [branchRows, setBranchRows] = useState<Receipt[]>([]);
  // A branch's own list is short and has one customer — always the flat table.
  const view = scopeBranch ? "flat" : customerScoped ? (branchMode === "branch" ? "customer" : "flat") : scope ? "flat" : groupView;
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        search: debounced, sort_by: sort.by, sort_dir: sort.dir,
        customer_id: scopeCustomer ?? (colFilters.customer_name?.value || undefined),
        branch_id: scopeBranch ?? (customerScoped && branchPick != null ? branchPick : undefined),
        payment_mode: colFilters.payment_mode?.value || undefined,
        received_from: colFilters.received_date?.from || undefined,
        received_to: colFilters.received_date?.to || undefined,
      };
      let shown: Receipt[];
      if (view === "customer") {
        shown = await fetchAllMaster<Receipt>("/api/customer-receipts", params);
        setRows(shown);
        setMeta(undefined);
      } else {
        const res = await crmGet<Receipt[]>(`/api/customer-receipts${qs({ ...params, page, limit: 20 })}`);
        shown = res.data || [];
        setRows(shown);
        setMeta(res.meta as any);
      }
      // The branch cards always cover every branch of the customer (same
      // search / date / mode filters) — never only the page or the picked one.
      if (customerScoped) {
        setBranchRows(view === "customer" && branchPick == null ? shown
          : await fetchAllMaster<Receipt>("/api/customer-receipts", { ...params, branch_id: undefined }));
      }
    } catch (e: any) {
      setError(e?.message || "Failed to load received amounts");
    } finally {
      setLoading(false);
    }
  }, [page, debounced, sort, colFilters, view, scopeCustomer, scopeBranch, customerScoped, branchPick]);
  const branchTotalsShown = useMemo(() => branchTotals(branchRows), [branchRows]);
  const pickBranch = (p: BranchPick) => { setBranchPick(p); setPage(1); };
  useEffect(() => { load(); }, [load]);
  /* 2 Nov 2026: a search that names an INVOICE — the server's `invoice_hits`
     (what came in on it, which receipts paid it). Its own tiny request, so the
     customer-wise view (which reads every page, no meta) gets it too. */
  const [hits, setHits] = useState<InvoiceHit[]>([]);
  useEffect(() => {
    const term = debounced.trim();
    if (!term) { setHits([]); return undefined; }
    let alive = true;
    crmGet<Receipt[]>(`/api/customer-receipts${qs({ search: term, customer_id: scopeCustomer ?? undefined, limit: 1 })}`)
      .then((res) => { if (alive) setHits(((res.meta as any)?.invoice_hits || []) as InvoiceHit[]); })
      .catch(() => { if (alive) setHits([]); });
    return () => { alive = false; };
  }, [debounced, scopeCustomer]);
  const openReceiptById = (id: number) => {
    const local = rows.find((x) => x.id === id);
    if (local) { openReceipt(local); return; }
    crmGet<Receipt>(`/api/customer-receipts/${id}`)
      .then((res) => res.data && setDetail({ receipt: res.data, start: null }))
      .catch((e: any) => showToast(e?.message || "That receipt could not be opened", "err"));
  };
  const searching = debounced.trim();
  const emptyText = searching
    ? (hits.length
      ? `No received amount pays “${searching}” yet — see the invoice above.`
      : `Nothing matches “${searching}” — the search reads the invoice / PI number, reference (UTR), notes, customer and branch.`)
    : "No amounts received yet — Finance records the first one with “Add received amount”.";
  // Keep the open receipt in step with the list after a reload.
  useEffect(() => {
    setDetail((d) => {
      if (!d) return d;
      const fresh = rows.find((x) => x.id === d.receipt.id);
      return fresh ? { ...d, receipt: fresh, start: null } : d;
    });
  }, [rows]);
  const openReceipt = (r: Receipt, start: "map" | "edit" | null = null) => setDetail({ receipt: r, start });
  // 23 Oct 2026: "Receipts to map" on the work desk links `received-amounts?receipt=<id>`.
  useEffect(() => {
    let id = 0;
    try { id = Number(new URLSearchParams(window.location.search).get("receipt") || 0); } catch { /* none */ }
    if (!id) return;
    crmGet<Receipt>(`/api/customer-receipts/${id}`)
      .then((res) => res.data && setDetail({ receipt: res.data, start: res.data.unallocated_amount > 0 ? "map" : "edit" }))
      .catch((e: any) => showToast(e?.message || "That receipt could not be opened", "err"));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // "Set branch" on a "No branch on record" group (23 Oct 2026).
  const [assigning, setAssigning] = useState<Receipt[] | null>(null);

  const columns: Column<Receipt>[] = useMemo(() => { const all: Column<Receipt>[] = [
    { key: "received_date", label: "Received", sortable: true, render: (r) => fmtDate(r.received_date),
      filter: { type: "date-range" } },
    { key: "customer_name", label: "Customer", sortable: true, render: (r) => r.customer_name || "—",
      filter: { type: "select", options: customers } },
    { key: "branch_name", label: "Branch", sortable: true, render: (r) => r.branch_name
      ? <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200"><MapPin size={11} aria-hidden /> {r.branch_name}</span>
      : canEdit ? (
        <button type="button" onClick={(e) => { e.stopPropagation(); setAssigning([r]); }}
          className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800"
          title="Which branch paid this? Set it">
          <MapPin size={11} aria-hidden /> Set branch
        </button>
      ) : <span className="text-muted">—</span> },
    { key: "amount", label: "Amount", sortable: true, align: "right",
      render: (r) => (
        <span className="block text-right">
          <span className="font-semibold tabular-nums text-primary">{inr(r.amount)}</span>
          {Number(r.prior_period_amount || 0) > 0 && (
            <span className="block text-[11px] tabular-nums text-muted"
              title={r.prior_period_note ? `Earlier financial year: ${r.prior_period_note}` : "Earlier financial year — not tracked"}>
              − {inr(r.prior_period_amount)} earlier FY
            </span>
          )}
          {Number(r.tds_total || 0) > 0 && (
            <span className={`block text-[11px] tabular-nums ${Number(r.tds_pending || 0) > 0 ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}
              title="TDS the customer withheld on these invoices">
              + TDS {inr(r.tds_total)}{Number(r.tds_pending || 0) > 0 ? " pending" : " received"}
            </span>
          )}
        </span>
      ) },
    { key: "payment_mode", label: "Mode", render: (r) => r.payment_mode || "—",
      filter: { type: "select", options: PAYMENT_MODES.map((m) => ({ value: m, label: m })) } },
    { key: "reference_number", label: "Reference", render: (r) => (
      <span className="flex flex-col items-start gap-1">
        <span>{r.reference_number || "—"}</span>
        {r.proof_url ? <ProofChip url={r.proof_url} name={r.proof_name} />
          : <span className="text-[11px] text-muted">No proof</span>}
      </span>
    ) },
    // 20 Nov 2026 (user ask): the "Invoices settled" column is gone from every
    // list — open a received amount to see and map its invoices (and TDS).
    { key: "unallocated_amount", label: "On account", align: "right", render: (r) => (
      Number(r.unallocated_amount || 0) > 0
        ? <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800 ring-1 ring-inset ring-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800"
            title="Received but not mapped to an invoice yet">{inr(r.unallocated_amount)}</span>
        : <span className="text-[11px] text-emerald-700 dark:text-emerald-300">Fully mapped</span>
    ) },
    { key: "notes", label: "Notes", render: (r) => (
      <span className="block max-w-[220px] truncate text-secondary" title={r.notes || ""}>{r.notes || "—"}</span>
    ) },
  ];
    return all.filter((c) => !scope || (c.key !== "customer_name" && (c.key !== "branch_name" || !scope.branchId)));
  }, [customers, scope, canEdit]);

  const iconBtn = "inline-flex items-center justify-center rounded-control p-1.5 transition-colors";
  const rowButtons = (r: Receipt) => (
    <span className="inline-flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      {r.unallocated_amount > 0 && (
        <button type="button" className={`${iconBtn} text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30`}
          title={`Map the ${inr(r.unallocated_amount)} on account to invoices`} aria-label="Map invoices"
          onClick={() => openReceipt(r, "map")}>
          <Link2 size={15} />
        </button>
      )}
      <button type="button" className={`${iconBtn} text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/30`}
        title="Edit date, amount, mode, reference, branch or notes" aria-label="Edit receipt"
        onClick={() => openReceipt(r, "edit")}>
        <Pencil size={15} />
      </button>
      {r.branch_id && (
        <button type="button" className={`${iconBtn} text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30`}
          title={`Added to ${r.branch_name || "a branch"} by mistake? Move it to another branch`}
          aria-label="Move to another branch"
          onClick={() => setAssigning([r])}>
          <MapPin size={15} />
        </button>
      )}
      <button type="button" className={`${iconBtn} text-muted hover:bg-danger-soft hover:!text-danger`}
        title="Remove this receipt and restore the invoice balances" aria-label="Delete receipt"
        onClick={() => setRemoving(r)}>
        <Trash2 size={15} />
      </button>
    </span>
  );
  const totalShown = rows.reduce((a, r) => a + Number(r.amount || 0), 0);
  const tdsPendingShown = rows.reduce((a, r) => a + Number(r.tds_pending || 0), 0);
  const tdsLink = tdsPendingShown > 0 ? (
    <CrmLink to="tds" className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-300 hover:underline dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800"
      title="TDS the customer withheld that is still pending from the client — open the TDS register">
      <Percent size={12} aria-hidden /> TDS pending from client {inr(tdsPendingShown)}
    </CrmLink>
  ) : null;
  return (
    <div className="space-y-4">
      {toastNode}
      {standalone ? (
        <PageHeader icon={Wallet} accent="teal" eyebrow="Finance" title="Received Amount"
          subtitle="Money received from each customer branch, and the employees' invoices it settled. Also on every branch page (Customers ▸ customer ▸ branch)."
          stats={[
            { label: view === "customer" ? "receipts" : "receipts in this filter", value: meta?.total ?? rows.length },
            ...(meta?.total_received != null ? [{ label: "received (this filter)", value: inr(meta.total_received) }]
              : view === "customer" ? [{ label: "received", value: inr(totalShown) }] : []),
          ]}
          actions={canEdit ? (
            <button className={HERO_BTN_SOLID} onClick={() => setShowAdd(true)}>
              <Plus size={15} /> Add received amount
            </button>
          ) : undefined}>
          {tdsLink}
        </PageHeader>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-primary">
              {scope ? `Received from ${scope.branchName || scope.customerName || "this customer"}` : "Customer Received Amount"}
            </h2>
            <p className="text-xs text-muted">
              {scope?.branchId
                ? "Money this branch paid, and the employees' invoices of this branch it settled."
                : scope
                ? "Every amount this customer paid, branch by branch, with its proof and the employees' invoices it settled."
                : "Money received from customers, recorded by Finance, and the employees\u2019 invoices it settled."}
              {meta?.total_received != null && (
                <> Total received{scope ? "" : " (this filter)"}: <b className="text-primary">{inr(meta.total_received)}</b>.</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {tdsLink}
            {canEdit && (
              <button className={btnPrimary} onClick={() => setShowAdd(true)}>
                <Plus size={15} /> Add received amount
              </button>
            )}
          </div>
        </div>
      )}
      {searching && (
        <InvoiceSearchHits hits={hits} term={searching} onOpenReceipt={openReceiptById}
          noReceipts={!loading && rows.length === 0} />
      )}
      {customerScoped && !error && (
        <BranchSummary totals={branchTotalsShown} pick={branchPick} onPick={pickBranch} loading={loading} />
      )}
      {error ? (
        <ErrorBox error={error} onRetry={load} />
      ) : view === "customer" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input className={`${inputCls} !w-64`} placeholder="Search invoice no., UTR, customer, branch…" value={search}
              onChange={(e) => setSearch(e.target.value)} aria-label="Search received amounts" />
            {customerScoped ? <BranchModeToggle mode={branchMode} onChange={setBranchMode} />
              : <ViewToggle view={view} onChange={setView} />}
            {customerScoped && branchPick != null && <PickChip pick={branchPick} totals={branchTotalsShown} onClear={() => pickBranch(null)} />}
            <span className="ml-auto text-xs text-muted">
              {rows.length} receipt{rows.length === 1 ? "" : "s"} · total {inr(rows.reduce((a, r) => a + Number(r.amount || 0), 0))}
            </span>
          </div>
          <CustomerGroupedList<Receipt>
            rows={rows}
            loading={loading}
            defaultOpen={customerScoped}
            groupOrder={customerScoped ? byBranchPaid : undefined}
            columns={columns.filter((c) => c.key !== "customer_name" && c.key !== "branch_name")}
            customerId={(r) => groupKey(r)}
            customerName={(r) => customerScoped
              ? (r.branch_name || "No branch on record")
              : `${r.customer_name || `Customer #${r.customer_id}`} · ${r.branch_name || "No branch on record"}`}
            noun="receipt"
            summary={(rs) => (
              <>
                <span>Received <span className="font-semibold text-primary tnum">{inr(rs.reduce((a, r) => a + Number(r.amount || 0), 0))}</span></span>
                <span>Unallocated <span className="font-semibold text-primary tnum">{inr(rs.reduce((a, r) => a + Number(r.unallocated_amount || 0), 0))}</span></span>
              </>
            )}
            onRowClick={(r) => openReceipt(r)}
            groupActions={canEdit ? (rs) => (rs.some((r) => !r.branch_id) ? (
              <>
                <span className="text-xs text-amber-800 dark:text-amber-200">
                  {rs.filter((r) => !r.branch_id).length} receipt{rs.filter((r) => !r.branch_id).length === 1 ? "" : "s"} with no branch named.
                </span>
                <button type="button" className={`${btnPrimary} !px-3 !py-1 text-xs`}
                  onClick={() => setAssigning(rs.filter((r) => !r.branch_id))}>
                  <MapPin size={13} aria-hidden /> Set branch
                </button>
              </>
            ) : null) : undefined}
            rowKey={(r) => r.id}
            empty={<div className="rounded-card border border-subtle bg-surface-1 p-6 text-sm text-muted">{emptyText}</div>}
            rowActions={canEdit ? (r) => rowButtons(r) : undefined}
          />
        </div>
      ) : (
        <DataTable<Receipt>
          columns={columns}
          rows={rows}
          meta={meta}
          loading={loading}
          search={search}
          onSearch={setSearch}
          sort={sort}
          onSort={(by) => setSort((s) => ({ by, dir: s.by === by && s.dir === "desc" ? "asc" : "desc" }))}
          onPage={setPage}
          columnFilters={colFilters}
          onColumnFilter={(key, v) => {
            setColFilters((prev) => { const n = { ...prev }; if (v) n[key] = v; else delete n[key]; return n; });
            setPage(1);
          }}
          onRowClick={(r) => openReceipt(r)}
          headerRight={meta ? (
            <span className="whitespace-nowrap text-xs font-medium text-muted">
              {meta.total} receipt{meta.total === 1 ? "" : "s"}, page {meta.page}/{Math.max(1, meta.pages || 1)}
            </span>
          ) : undefined}
          filters={customerScoped ? (
            <span className="flex flex-wrap items-center gap-2">
              <BranchModeToggle mode={branchMode} onChange={setBranchMode} />
              {branchPick != null && <PickChip pick={branchPick} totals={branchTotalsShown} onClear={() => pickBranch(null)} />}
            </span>
          ) : scope ? undefined : <ViewToggle view={view} onChange={setView} />}
          emptyMessage={emptyText}
          rowActions={canEdit ? (r) => rowButtons(r) : undefined}
        />
      )}
      {detail && (
        <ReceiptDetailModal
          receipt={detail.receipt}
          startWith={detail.start}
          canEdit={canEdit}
          onClose={() => setDetail(null)}
          onChanged={(msg, updated) => {
            showToast(msg);
            if (updated) setDetail({ receipt: updated, start: null });
            load();
          }}
          onDelete={(r) => { setDetail(null); setRemoving(r); }}
          onTds={(tds, invoiceNumber) => setTdsOpen({ tds, invoiceNumber })}
          toast={(m, kind) => showToast(m, kind)}
        />
      )}
      {assigning && assigning.length > 0 && (
        <AssignBranchModal
          receipts={assigning}
          onClose={() => setAssigning(null)}
          onSaved={(msg) => { setAssigning(null); showToast(msg); load(); }}
        />
      )}
      {showAdd && (
        <AddReceiptModal
          customers={customers}
          preset={scope}
          onClose={() => setShowAdd(false)}
          onSaved={(msg) => { setShowAdd(false); showToast(msg); load(); }}
        />
      )}
      {tdsOpen && (
        <TdsDetailModal tds={tdsOpen.tds} invoiceNumber={tdsOpen.invoiceNumber} canMark={canMarkTds}
          onClose={() => setTdsOpen(null)}
          onChanged={(msg) => { setTdsOpen(null); showToast(msg); load(); }} />
      )}
      {removing && (
        <ConfirmModal
          title="Remove this receipt?"
          message={`${inr(removing.amount)} received from ${removing.customer_name} on ${fmtDate(removing.received_date)} will be removed and the ${removing.allocations.length} invoice(s) it settled will show their balance again${Number(removing.tds_total || 0) > 0 ? ` (the TDS ${inr(removing.tds_total)} recorded with it is removed too)` : ""}.`}
          confirmLabel="Remove"
          danger
          busy={removeBusy}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            setRemoveBusy(true);
            try {
              const res = await crmDelete(`/api/customer-receipts/${removing.id}`);
              showToast(res.message || "Receipt removed");
              setRemoving(null);
              load();
            } catch (e: any) {
              showToast(e?.message || "Failed to remove", "err");
            } finally {
              setRemoveBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

/**
 * "Set branch" (23 Oct 2026, user ask): name the branch that paid on one or
 * several receipts of ONE customer. The customer's branches come from the same
 * read the Add dialog uses (`invoice-options` meta). 20 Nov 2026: a receipt
 * already mapped to the old branch's invoices MOVES too (mapped across
 * branches, each invoice keeps its own branch); another customer is refused.
 */
function AssignBranchModal({ receipts, onClose, onSaved }: {
  receipts: Receipt[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const customerId = receipts[0].customer_id;
  const [branches, setBranches] = useState<BranchOption[] | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    crmGet<InvoiceOption[]>(`/api/customer-receipts/invoice-options${qs({ customer_id: customerId, include_paid: true })}`)
      .then((res) => {
        const bs = ((res.meta as any)?.branches || []) as BranchOption[];
        setBranches(bs);
        if (bs.length === 1) setPick(bs[0].id);
      })
      .catch((e: any) => setErr(e?.message || "Could not read the branches"));
  }, [customerId]);
  const total = receipts.reduce((a, r) => a + Number(r.amount || 0), 0);
  // 5 Nov 2026: the same dialog MOVES a receipt saved on the wrong branch.
  const current = receipts.length === 1 ? receipts[0].branch_id ?? null : null;
  const moving = current != null;
  const save = async () => {
    if (!pick) return;
    setBusy(true);
    setErr("");
    try {
      const res = await crmPost("/api/customer-receipts/assign-branch", { receipt_ids: receipts.map((r) => r.id), branch_id: pick });
      onSaved(res.message || "Branch set");
    } catch (e: any) {
      setErr(e?.message || "Could not set the branch");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal title={moving ? "Move to another branch" : "Set the branch that paid"} onClose={onClose} medium
      hero={<DialogHero icon={MapPin} tone="emerald" eyebrow="Received amount"
        title={moving ? `Move from ${receipts[0].branch_name || "this branch"} to…` : "Which branch paid?"}
        person={{ name: receipts[0].customer_name || `Customer #${customerId}`,
                  meta: `${receipts.length} receipt${receipts.length === 1 ? "" : "s"} · ${inr(total)}` }} />}>
      <div className="space-y-3">
        {branches === null && !err && <div className="text-sm text-muted">Loading the branches…</div>}
        {branches && branches.length === 0 && (
          <div className="rounded-card bg-surface-2 p-3 text-sm text-secondary">
            This customer has no branches on record. Add one on the customer page first.
          </div>
        )}
        {branches && branches.length > 0 && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Branch">
            {branches.filter((b) => b.id !== current).map((b) => (
              <button key={b.id} type="button" role="radio" aria-checked={pick === b.id} onClick={() => setPick(b.id)}
                className={`flex min-w-[10rem] items-start gap-2 rounded-card border px-3 py-2 text-left text-sm transition-colors ${pick === b.id ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500 dark:bg-emerald-950/40" : "border-subtle bg-surface-1 hover:bg-surface-2"}`}>
                <MapPin size={15} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
                <span className="font-semibold text-primary">{b.name}</span>
              </button>
            ))}
          </div>
        )}
        <ul className="max-h-48 space-y-1 overflow-auto rounded-card border border-subtle bg-surface-2 p-2 text-xs">
          {receipts.map((r) => (
            <li key={r.id} className="flex justify-between gap-2">
              <span>{fmtDate(r.received_date)} · {r.reference_number || r.payment_mode || "—"}</span>
              <span className="font-semibold tabular-nums text-primary">{inr(r.amount)}</span>
            </li>
          ))}
        </ul>
        {moving && (
          <p className="rounded-control bg-sky-50 px-3 py-2 text-xs text-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
            The receipt moves to the branch you pick. Invoices it already pays stay mapped and keep their own branch —
            nothing to unmap. The move is written on the customer's Activity Log.
          </p>
        )}
        {err && <div className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{err}</div>}
      </div>
      <DialogActions tone="emerald" icon={MapPin} label={moving ? "Move receipt" : `Set branch on ${receipts.length}`} busy={busy}
        disabled={!pick} onCancel={onClose} onConfirm={() => void save()}
        hint={pick ? undefined : "Pick the branch"} />
    </Modal>
  );
}

/**
 * "Add received amount" (redesigned 8 Oct 2026 on the dialog kit): the money
 * (customer · amount · date · mode · reference) → the invoices it settles
 * (an invoice still waiting for the customer's approval / its IRN is shown
 * LOCKED with the reason — the server refuses it too) → notes, with a live
 * "where the money goes" summary beside it. Same POST as before.
 */
function AddReceiptModal({ customers, preset, onClose, onSaved }: {
  customers: { value: string; label: string }[];
  /** From the branch page — customer and branch fixed. */
  preset?: BranchScope;
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const [customerId, setCustomerId] = useState(preset ? String(preset.customerId) : "");
  // Active customers — the Customers tab's list (12 Oct 2026); inactive ones on request.
  const [showInactive, setShowInactive] = useState(false);
  const pickList = useActiveCustomers(customerId, { includeInactive: showInactive });
  const [receivedDate, setReceivedDate] = useState(() => isoDay(0));
  const [amount, setAmount] = useState("");
  /* 0173 — ₹ or $: a dollar credit pays only dollar invoices (VinFast). */
  const [currency, setCurrency] = useState<"INR" | "USD">("INR");
  /* Part of the credit for an earlier financial year (20 Nov 2026, Finance ask):
     set aside, never mapped — only the current-year part is counted here. */
  const [priorOn, setPriorOn] = useState(false);
  const [priorAmount, setPriorAmount] = useState("");
  const [priorNote, setPriorNote] = useState("");
  const [mode, setMode] = useState("NEFT");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [options, setOptions] = useState<InvoiceOption[]>([]);
  const [optLoading, setOptLoading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  /** Amount Finance typed for an invoice (20 Nov 2026); blank = what is left, oldest first. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [invQuery, setInvQuery] = useState("");
  /* One payment = one branch (16 Oct 2026, user decision): "" = not picked,
     "none" = invoices with no branch on record, else the branch id. */
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [noBranch, setNoBranch] = useState<{ invoices: number; balance: number } | null>(null);
  const presetBranch = preset?.branchId ?? null;
  const [branchKey, setBranchKey] = useState(presetBranch ? String(presetBranch) : "");
  const [invMonth, setInvMonth] = useState("");
  const needsBranch = branches.length > 0 || !!noBranch;
  const branchStep = needsBranch && !presetBranch;
  const branchOptions = useMemo(() => options.filter((o) => !needsBranch || !branchKey ? !needsBranch
    /* + invoices with no branch on record — any branch's money may go on them (24 Oct 2026). */
    : branchKey === "none" ? !o.branch_id : (!o.branch_id || String(o.branch_id) === branchKey)), [options, needsBranch, branchKey]);
  const monthChoices = useMemo(() => [...new Map(branchOptions.filter((o) => o.month)
    .map((o) => [o.month as string, o.month_label || o.month])).entries()].sort((a, b) => b[0].localeCompare(a[0])),
  [branchOptions]);
  // TDS per ticked invoice (16 Oct 2026): a choice, null = "no TDS", absent = not asked.
  const [tdsMap, setTdsMap] = useState<Record<number, TdsChoice | null>>({});
  const [tdsAsk, setTdsAsk] = useState<InvoiceOption | null>(null);
  const [defaultRate, setDefaultRate] = useState(10);
  const [sections, setSections] = useState<TdsSection[]>(DEFAULT_SECTIONS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Proof of the credit (19 Oct 2026): uploaded as soon as it is picked / pasted.
  const [proof, setProof] = useState<{ url: string; name: string; preview?: string } | null>(null);
  const [proofBusy, setProofBusy] = useState(0);
  const uploadProof = useCallback(async (file: File) => {
    if (file.size > 15 * 1024 * 1024) { setError("The proof file is larger than 15 MB"); return; }
    setError("");
    setProofBusy(1);
    try {
      const res = await crmUpload<{ url: string; name: string }>("/api/customer-receipts/proof", file, {},
        (pct) => setProofBusy(Math.max(1, pct)));
      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      setProof({ url: res.data.url, name: res.data.name || file.name, preview });
    } catch (e: any) {
      setError(e?.message || "Could not upload the proof");
    } finally {
      setProofBusy(0);
    }
  }, []);
  // A screenshot pasted anywhere in the dialog (Ctrl+V) becomes the proof.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items || [])].find((i) => i.kind === "file");
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      const named = file.name && file.name !== "image.png" ? file
        : new File([file], `payment-screenshot-${isoDay(0)}.${(file.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, { type: file.type });
      void uploadProof(named);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [uploadProof]);
  const openOptions = branchOptions;
  /* Search across invoice no., employee, project and month; ticked rows stay in
     the list whatever the query so a selection can't silently vanish. */
  const visibleOptions = useMemo(() => {
    const q = invQuery.trim().toLowerCase();
    return branchOptions.filter((o) => selected.has(o.id) || (
      String(o.currency || "INR").toUpperCase() === currency
      && (!invMonth || o.month === invMonth)
      && (!q || [o.invoice_number, o.employee_name, o.project_name, o.month_label]
        .filter(Boolean).join(" ").toLowerCase().includes(q))));
  }, [branchOptions, invQuery, invMonth, selected, currency]);
  // 0173 — a customer whose open invoices are all in $ (VinFast) starts in $.
  useEffect(() => {
    if (!branchOptions.length) return;
    const curs = new Set(branchOptions.map((o) => String(o.currency || "INR").toUpperCase()));
    if (curs.size === 1) setCurrency(curs.has("USD") ? "USD" : "INR");
  }, [branchOptions]);

  useEffect(() => {
    setSelected(new Set());
    setTdsMap({});
    setBranchKey("");
    setInvMonth("");
    if (!customerId) { setOptions([]); setBranches([]); setNoBranch(null); return; }
    let alive = true;
    setOptLoading(true);
    crmGet<InvoiceOption[]>(`/api/customer-receipts/invoice-options?customer_id=${customerId}`)
      .then((r) => {
        if (!alive) return;
        setOptions(r.data || []);
        const m = (r.meta || {}) as { branches?: BranchOption[]; no_branch?: { invoices: number; balance: number };
          default_tds_rate?: number; tds_sections?: TdsSection[] };
        if (m.default_tds_rate) setDefaultRate(Number(m.default_tds_rate));
        if (m.tds_sections?.length) setSections(m.tds_sections);
        const bs = m.branches || [];
        setBranches(bs);
        setNoBranch(m.no_branch || null);
        // From the branch page → that branch; one branch and nothing unassigned → pick it.
        if (presetBranch) setBranchKey(String(presetBranch));
        else if (bs.length === 1 && !m.no_branch) setBranchKey(String(bs[0].id));
      })
      .catch((e: any) => { if (alive) setError(e?.message || "Could not load invoices"); })
      .finally(() => { if (alive) setOptLoading(false); });
    return () => { alive = false; };
  }, [customerId, presetBranch]);

  const gross = Number(amount) || 0;
  const prior = priorOn ? Math.max(0, Number(priorAmount) || 0) : 0;
  /** The part counted in Orbit — what is mapped / kept on account. */
  const amt = Math.max(0, Math.round((gross - prior) * 100) / 100);
  /** What the customer owes in money on an invoice once its TDS is taken off. */
  const tdsFor = (id: number) => tdsMap[id]?.amount ?? 0;
  const dueFor = (o: InvoiceOption) => (tdsMap[o.id]?.base === "part" || tdsMap[o.id]?.base === "full" || tdsMap[o.id]?.partial ? Number(tdsMap[o.id]?.received ?? 0) : netDue(o.balance_amount, tdsFor(o.id)));
  // Preview the allocation so Finance sees where the money goes: typed amounts
  // first, the rest oldest first — the server's `plan_mapping`.
  const preview = useMemo(() => {
    const ids = branchOptions.filter((x) => selected.has(x.id)).map((x) => x.id);
    const due: Record<number, number> = {};
    for (const o of branchOptions) if (selected.has(o.id)) due[o.id] = netDue(o.balance_amount, tdsMap[o.id]?.amount ?? 0);
    const plan = mapPlan(amt, ids, due, typed);
    return { rows: ids.map((id) => ({ id, take: plan.take[id] ?? 0 })).filter((r) => r.take > 0), left: Math.max(0, plan.left), over: plan.over };
  }, [amt, branchOptions, selected, tdsMap, typed]);
  const takeFor = (id: number) => preview.rows.find((r) => r.id === id)?.take ?? 0;
  const allocated = Math.max(0, amt - preview.left);
  const ticked = options.filter((o) => selected.has(o.id));
  /** The amount to receive from the customer for the ticked invoices (balance − TDS). */
  const selectedBalance = ticked.reduce((t, o) => t + dueFor(o), 0);
  const tdsTotal = ticked.reduce((t, o) => t + tdsFor(o.id), 0);
  const toggle = (o: InvoiceOption) => {
    if (selected.has(o.id)) {
      setSelected((s) => { const n = new Set(s); n.delete(o.id); return n; });
      setTdsMap((m) => { const n = { ...m }; delete n[o.id]; return n; });
      setTyped((m) => { const n = { ...m }; delete n[o.id]; return n; });
      return;
    }
    // Ticking asks first. 17 Dec 2026: an invoice with TDS already on record asks
    // too — Paid in full or Partially Paid (cash only).
    setTdsAsk(o);
  };
  const answerTds = (o: InvoiceOption, choice: TdsChoice | null) => {
    const wasReceived = locksCash(tdsMap[o.id]);
    setTdsMap((m) => ({ ...m, [o.id]: choice }));
    // "Amount received" (30 Nov 2026): that amount is the cash on this invoice.
    if (locksCash(choice) && choice!.received != null) {
      setTyped((m) => ({ ...m, [o.id]: choice!.received!.toFixed(2) }));
    } else if (wasReceived) {
      setTyped((m) => { const n = { ...m }; delete n[o.id]; return n; });
    }
    setSelected((s) => new Set(s).add(o.id));
    setTdsAsk(null);
  };
  const missing = !customerId ? "Pick the customer" : needsBranch && !branchKey ? "Pick the branch that paid" : !receivedDate ? "Pick the received date" : !(gross > 0) ? "Enter the amount received" : prior >= gross ? "The earlier-year part must be less than the amount received" : preview.over ? preview.over : "";

  const submit = async () => {
    setError("");
    if (missing) { setError(missing); return; }
    setBusy(true);
    try {
      const res = await crmPost("/api/customer-receipts", {
        customer_id: Number(customerId), received_date: receivedDate, amount: gross, currency,
        prior_period_amount: prior > 0 ? prior : null,
        prior_period_note: prior > 0 ? (priorNote.trim() || null) : null,
        branch_id: branchKey && branchKey !== "none" ? Number(branchKey) : null,
        payment_mode: mode || null, reference_number: reference.trim() || null,
        notes: notes.trim() || null,
        items: branchOptions.filter((o) => selected.has(o.id)).map((o) => ({
          invoice_id: o.id, amount: typed[o.id] != null && typed[o.id] !== "" ? Number(typed[o.id]) : null })),
        proof_url: proof?.url || null, proof_name: proof?.name || null,
        tds: [...selected].filter((id) => sendsTds(tdsMap[id])).map((id) => ({ invoice_id: id, ...tdsPayload(tdsMap[id]!) })),
      });
      onSaved(res.message || "Received amount recorded");
    } catch (e: any) {
      setError(e?.message || "Failed to save");
      setBusy(false);
    }
  };

  const customerName = preset
    ? `${preset.customerName || customers.find((c) => c.value === customerId)?.label || "Customer"}${preset.branchName ? ` · ${preset.branchName}` : ""}`
    : customers.find((c) => c.value === customerId)?.label;
  return (
    <Modal title="Add received amount" onClose={onClose} wide dirty={!!(amount || reference || notes || selected.size || proof)}
      hero={<DialogHero tone="emerald" icon={Wallet} eyebrow="Customer received amount" title="Record money received"
        subtitle={customerName ? <>From <b>{customerName}</b> — settle their invoices, the rest stays on account.</> : "A bank credit from a customer, settled against their invoices."}
        flow={{ steps: ["Money received", "Invoices settled", "Balance on account"], current: selected.size ? 1 : 0 }} />}
      footer={<DialogActions tone="emerald" icon={Wallet} label={amt > 0 ? `Save ${inr(amt)}` : "Save received amount"}
        busy={busy} disabled={!!missing} onCancel={onClose} onConfirm={() => void submit()}
        hint={missing ? <span className="text-warning">{missing}</span> : "Ctrl + Enter to save"} />}
    >
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="space-y-4">
          <DialogSection n={1} title="Proof of payment" tone="emerald" optional done={!!proof}
            hint="Attach the bank screenshot, remittance advice or UTR PDF. Paste a screenshot with Ctrl + V. It is kept with the receipt and on every invoice it settles.">
            <ProofPicker proof={proof} busy={proofBusy} onPick={(f) => void uploadProof(f)}
              onClear={() => setProof(null)} />
          </DialogSection>
          <DialogSection n={2} title="The money" tone="emerald" done={!!customerId && amt > 0 && !!receivedDate}>
            <div className="grid gap-3 sm:grid-cols-2">
              {preset ? (
                <div className="flex items-center gap-2 rounded-control border border-subtle bg-surface-2 px-3 py-2 text-sm sm:col-span-2">
                  <MapPin size={14} className="text-emerald-600" aria-hidden />
                  <span className="text-secondary">Recording for</span>
                  <b className="text-primary">{preset.customerName || "this customer"}{preset.branchName ? ` · ${preset.branchName}` : ""}</b>
                </div>
              ) : (
                <>
                  <label className="block sm:col-span-2">
                    <span className="mb-1 block text-xs font-semibold text-secondary">Customer *</span>
                    <select className={inputCls} value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                      <option value="">— pick customer —</option>
                      {pickList.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
                    </select>
                  </label>
                  <label className="-mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted sm:col-span-2">
                    <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
                    Include inactive customers (money still owed by a customer made inactive)
                  </label>
                </>
              )}
              <label className="block">
                <span className="mb-1 flex items-center justify-between gap-2 text-xs font-semibold text-secondary">
                  <span>Amount received ({currency === "USD" ? "$" : "₹"}) *</span>
                  <span className="inline-flex overflow-hidden rounded-full border border-subtle" role="radiogroup" aria-label="Currency">
                    {(["INR", "USD"] as const).map((c) => (
                      <button key={c} type="button" role="radio" aria-checked={currency === c}
                        className={`px-2 py-0.5 text-[11px] font-bold ${currency === c ? "bg-brand-600 text-white" : "text-secondary hover:bg-surface-2"}`}
                        onClick={() => setCurrency(c)}>{c === "USD" ? "$ USD" : "₹ INR"}</button>
                    ))}
                  </span>
                </span>
                <input type="number" min={0} step="0.01" className={`${inputCls} text-lg font-bold tabular-nums`} value={amount}
                  placeholder="0.00" onChange={(e) => setAmount(e.target.value)} />
                {selectedBalance > 0 && (
                  <button type="button" className="mt-1 text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                    onClick={() => setAmount(String(Math.round((selectedBalance + prior) * 100) / 100))}>
                    {tdsTotal > 0 ? "Use the amount to receive (after TDS)" : "Use the ticked balance"} · {inr(selectedBalance)}
                  </button>
                )}
              </label>
              <div className="sm:col-span-2 rounded-card border border-dashed border-subtle bg-surface-2 p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={priorOn} onChange={(e) => setPriorOn(e.target.checked)} />
                  <span>
                    <span className="font-semibold text-primary">Part of this amount pays an earlier financial year</span>
                    <span className="block text-[11px] text-muted">
                      e.g. invoices before 1 Apr {new Date().getMonth() + 1 >= 4 ? new Date().getFullYear() : new Date().getFullYear() - 1} that are not in Orbit.
                      That part is set aside — only the current-year part is mapped or kept on account.
                    </span>
                  </span>
                </label>
                {priorOn && (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Earlier-year part (₹)</span>
                      <input type="number" min={0} step="0.01" className={`${inputCls} tabular-nums`} value={priorAmount}
                        placeholder="0.00" onChange={(e) => setPriorAmount(e.target.value)} />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-secondary">Which invoices? (optional)</span>
                      <input className={inputCls} value={priorNote} maxLength={1000} placeholder="FY 2025-26 · Feb & Mar invoices"
                        onChange={(e) => setPriorNote(e.target.value)} />
                    </label>
                    <p className="text-xs text-secondary sm:col-span-2">
                      Counted here: <b className="tabular-nums text-primary">{inr(amt)}</b> of {inr(gross)}
                      {prior >= gross && gross > 0 ? <span className="ml-1 font-semibold text-danger">— must be less than the amount received</span> : null}
                    </p>
                  </div>
                )}
              </div>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-secondary">Received on *</span>
                <input type="date" className={inputCls} value={receivedDate} max={isoDay(0)} onChange={(e) => setReceivedDate(e.target.value)} />
                <span className="mt-1 flex gap-1.5">
                  {[["Today", 0], ["Yesterday", 1]].map(([label, back]) => (
                    <button key={label} type="button" className={pillCls(receivedDate === isoDay(Number(back)))}
                      onClick={() => setReceivedDate(isoDay(Number(back)))}>{label}</button>
                  ))}
                </span>
              </label>
              <div className="sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-secondary">Payment mode</span>
                <div className="flex flex-wrap gap-1.5">
                  {PAYMENT_MODES.map((m) => (
                    <button key={m} type="button" className={pillCls(mode === m)} onClick={() => setMode(m)}>{m}</button>
                  ))}
                </div>
              </div>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-secondary">Reference number</span>
                <input className={`${inputCls} font-mono`} value={reference} placeholder="UTR / cheque no. / transaction id"
                  onChange={(e) => setReference(e.target.value)} />
              </label>
            </div>
          </DialogSection>

          {branchStep && (
            <DialogSection n={3} title="Branch that paid" tone="emerald" done={!!branchKey}
              hint="One payment belongs to one branch — only that branch's employee invoices are offered.">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Branch that paid">
                {branches.map((b) => (
                  <button key={b.id} type="button" role="radio" aria-checked={branchKey === String(b.id)}
                    onClick={() => { setBranchKey(String(b.id)); setSelected(new Set()); setInvMonth(""); }}
                    className={`rounded-card border px-3 py-2 text-left text-sm transition-colors ${branchKey === String(b.id)
                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-subtle bg-surface-1 hover:border-emerald-300"}`}>
                    <span className="flex items-center gap-1 font-semibold text-primary"><MapPin size={13} aria-hidden /> {b.name}</span>
                    <span className="block text-[11px] text-muted">{b.invoices} open · {inr(b.balance)}</span>
                  </button>
                ))}
                {noBranch && (
                  <button type="button" role="radio" aria-checked={branchKey === "none"}
                    onClick={() => { setBranchKey("none"); setSelected(new Set()); setInvMonth(""); }}
                    className={`rounded-card border px-3 py-2 text-left text-sm transition-colors ${branchKey === "none"
                      ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-subtle bg-surface-1 hover:border-emerald-300"}`}>
                    <span className="font-semibold text-primary">No branch on record</span>
                    <span className="block text-[11px] text-muted">{noBranch.invoices} open · {inr(noBranch.balance)}</span>
                  </button>
                )}
              </div>
            </DialogSection>
          )}

          <DialogSection n={branchStep ? 4 : 3} title="Invoices it settles" tone="emerald" done={selected.size > 0} optional
            hint="Ticking an invoice asks whether the customer deducted TDS. Settled oldest first; an invoice still waiting for the customer's approval or its IRN cannot take money yet."
            action={options.length > 0 ? (
              <div className="flex gap-2 text-xs font-semibold">
                <button type="button" className="text-emerald-700 hover:underline dark:text-emerald-300"
                  onClick={() => setSelected((s) => { const n = new Set(s); visibleOptions.forEach((o) => { n.add(o.id); }); return n; })}>
                  Select all open{invQuery ? " shown" : ""}
                </button>
                {selected.size > 0 && (
                  <button type="button" className="text-muted hover:underline" onClick={() => setSelected(new Set())}>Clear</button>
                )}
              </div>
            ) : undefined}>
            {!customerId ? (
              <p className="text-xs text-muted">Pick the customer to see their open invoices.</p>
            ) : optLoading ? (
              <p className="text-xs text-muted">Loading invoices…</p>
            ) : needsBranch && !branchKey ? (
              <p className="text-xs text-muted">Pick the branch that paid to see its invoices.</p>
            ) : branchOptions.length === 0 ? (
              <p className="text-xs text-muted">No open invoices here — the amount will be held on account.</p>
            ) : (
              <>
                <div className="mb-2 flex flex-wrap gap-2">
                  <input className={`${inputCls} !w-auto min-w-[14rem] flex-1 text-sm`} value={invQuery}
                    placeholder="Search invoice no., employee, project or month…"
                    onChange={(e) => setInvQuery(e.target.value)} aria-label="Search invoices" />
                  {monthChoices.length > 1 && (
                    <select className={`${inputCls} !w-40 text-sm`} value={invMonth} onChange={(e) => setInvMonth(e.target.value)}
                      aria-label="Invoice month">
                      <option value="">All months</option>
                      {monthChoices.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </select>
                  )}
                </div>
                <ul className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {visibleOptions.length === 0 && <li className="px-1 py-2 text-xs text-muted">No invoice matches “{invQuery}”.</li>}
                  {orderByLikelyMatch(visibleOptions, amt).map((o) => {
                    const on = selected.has(o.id);
                    const locked = false; // 20 Nov 2026: every issued tax invoice takes money
                    const take = takeFor(o.id);
                    return (
                      <li key={o.id}>
                        <button type="button" onClick={() => toggle(o)} disabled={locked}
                          title={locked ? o.payment_block || "" : undefined}
                          className={`flex w-full items-center gap-3 rounded-control border px-3 py-2 text-left transition-colors ${locked
                            ? "cursor-not-allowed border-subtle bg-surface-2 opacity-70"
                            : on ? "border-emerald-400 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/30"
                              : "border-subtle bg-surface-1 hover:border-emerald-300"}`}>
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-emerald-600 bg-emerald-600 text-white" : "border-subtle bg-surface-1"}`} aria-hidden>
                            {locked ? <Lock size={11} className="text-muted" /> : on ? <Check size={13} /> : null}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-primary">
                              {o.invoice_number} <span className="text-xs font-normal text-muted">· {fmtDate(o.invoice_date)}</span>
                              {o.month_label && (
                                <span className="ml-1.5 rounded-full bg-teal-50 px-1.5 py-px text-[11px] font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200"
                                  title="The month this invoice bills">{o.month_label}</span>
                              )}
                            </span>
                            <span className="block truncate text-xs text-secondary">
                              {[o.employee_name, o.project_name, o.branch_name].filter(Boolean).join(" · ") || "—"}
                            </span>
                            <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              <span>Invoice {inr(o.grand_total)}</span>
                              {o.paid_amount > 0 && <span>· paid {inr(o.paid_amount)}</span>}
                              {isPartlyPaid(o) && (
                                <span className="rounded-full bg-orange-50 px-1.5 font-semibold text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
                                  Partly paid · {inr(o.balance_amount)} still due</span>
                              )}
                              {isLikelyMatch(o, amt) && (
                                <span className="rounded-full bg-emerald-100 px-1.5 font-semibold text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200"
                                  title="This invoice's balance equals the amount received">Likely match</span>
                              )}
                              {!o.branch_id && branchKey && branchKey !== "none" && <span>· no branch on record</span>}
                              {o.due_date && (() => {
                                const late = daysLate(o.due_date);
                                return late > 0
                                  ? <span className={`inline-flex items-center gap-0.5 rounded-full px-1.5 font-semibold ${late > 60 ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200"}`}>
                                      <Clock size={10} aria-hidden /> {late} d late (due {fmtDate(o.due_date)})</span>
                                  : <span>· due {fmtDate(o.due_date)}</span>;
                              })()}
                            </span>
                            {blockNote(o.payment_block) && <span className="block text-[11px] text-amber-700 dark:text-amber-300">{blockNote(o.payment_block)}</span>}
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-xs text-muted tabular-nums">Balance {inr(o.balance_amount)}</span>
                            <span className={`block text-sm font-bold tabular-nums ${on && take > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-muted"}`}>
                              {on ? (take > 0 ? `− ${inr(take)}` : "nothing left") : ""}
                            </span>
                          </span>
                        </button>
                        {on && (
                          <div className="ml-8 mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                            <label className="inline-flex items-center gap-1 font-semibold text-secondary">
                              Amount on this invoice ₹
                              <input type="number" min={0} step="0.01" inputMode="decimal"
                                className="h-7 w-28 rounded-control border border-subtle bg-surface-1 px-2 text-right text-xs tabular-nums text-primary"
                                value={typed[o.id] ?? ""} placeholder={String(take || 0)}
                                aria-label={`Amount on ${o.invoice_number}`}
                                readOnly={locksCash(tdsMap[o.id])}
                                title={locksCash(tdsMap[o.id])
                                  ? "Set by the TDS step (amount received / partially paid) — press Change to edit it"
                                  : "Less than the balance? Type what goes on this invoice — the rest stays due (settle it later if it will not come)"}
                                onChange={(e) => setTyped((m) => ({ ...m, [o.id]: e.target.value }))} />
                            </label>
                            {o.tds && <TdsChip tds={o.tds} />}
                            {o.tds && !tdsMap[o.id] ? (
                              <button type="button" className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:underline" onClick={() => setTdsAsk(o)}>
                                <Pencil size={11} aria-hidden /> Paid in full or part?
                              </button>
                            ) : tdsMap[o.id] ? (
                              <>
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 ring-1 ring-inset ring-amber-300 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-800">
                                  <Percent size={11} aria-hidden /> {tdsChipText(tdsMap[o.id]!)}
                                </span>
                                <span className="font-semibold text-emerald-700 dark:text-emerald-300">To receive {inr(dueFor(o))}</span>
                                <button type="button" className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:underline" onClick={() => setTdsAsk(o)}>
                                  <Pencil size={11} aria-hidden /> Change
                                </button>
                              </>
                            ) : (
                              <button type="button" className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-amber-300" onClick={() => setTdsAsk(o)}>
                                <Percent size={11} aria-hidden /> {o.id in tdsMap ? "No TDS — add TDS" : "TDS deducted? Add it"}
                              </button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {openOptions.length < branchOptions.length && (
                  <p className="mt-1.5 text-[11px] text-muted">
                    {branchOptions.length - openOptions.length} invoice(s) locked until the customer approves them and Finance adds the IRN.
                  </p>
                )}
              </>
            )}
          </DialogSection>

          <DialogSection n={branchStep ? 5 : 4} title="Notes" tone="emerald" optional done={!!notes.trim()}>
            <textarea className={`${inputCls} !h-auto min-h-[64px]`} value={notes} onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Part payment for August — balance promised next week" aria-label="Notes" />
          </DialogSection>
          {error && <DialogFailure message={error} />}
        </div>

        <aside className="h-max space-y-3 rounded-card border border-subtle bg-surface-1 p-4 shadow-raised lg:sticky lg:top-0">
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Where the money goes</div>
          <div>
            <div className="text-xs text-muted">Received</div>
            <div className="text-2xl font-extrabold tabular-nums text-primary">{inr(amt)}</div>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500"
              style={{ width: `${amt > 0 ? Math.min(100, Math.round((allocated / amt) * 100)) : 0}%` }} />
          </div>
          <dl className="space-y-1 text-sm [&>div]:gap-3">
            {tdsTotal > 0 && (
              <div className="flex justify-between" title="Withheld by the customer — settles the invoices, followed as pending from client">
                <dt className="text-muted">TDS withheld (pending from client)</dt>
                <dd className="font-semibold tabular-nums text-amber-700 dark:text-amber-300">{inr(tdsTotal)}</dd>
              </div>
            )}
            {selected.size > 0 && (
              <div className="flex justify-between"><dt className="text-muted">To receive from customer</dt><dd className="font-semibold tabular-nums text-primary">{inr(selectedBalance)}</dd></div>
            )}
            <div className="flex justify-between"><dt className="text-muted">Settles {preview.rows.length} invoice(s)</dt><dd className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{inr(allocated)}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">On account</dt><dd className="font-semibold tabular-nums text-primary">{inr(preview.left)}</dd></div>
            {selectedBalance > amt && amt > 0 && (
              <div className="flex justify-between"><dt className="text-muted">Still due on ticked</dt><dd className="font-semibold tabular-nums text-warning">{inr(selectedBalance - amt)}</dd></div>
            )}
          </dl>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">Proof</span>
            {proof ? <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300"><Check size={13} aria-hidden /> attached</span>
              : <span className="text-amber-700 dark:text-amber-300">not attached</span>}
          </div>
          <p className="text-[11px] text-muted">Oldest invoice first, up to each balance less its TDS. Deleting the receipt later puts every amount back, TDS included.</p>
        </aside>
      </div>
      {tdsAsk && (
        <TdsDeductionModal
          invoice={tdsAsk}
          initial={tdsMap[tdsAsk.id]}
          defaultRate={defaultRate}
          sections={sections}
          customerName={preset?.customerName || customerName}
          customerId={customerId ? Number(customerId) : null}
          available={amt > 0 ? Math.max(0, Math.round((amt - preview.rows.filter((r) => r.id !== tdsAsk.id)
            .reduce((t, r) => t + r.take, 0)) * 100) / 100) : undefined}
          onClose={() => setTdsAsk(null)}
          onSave={(choice) => answerTds(tdsAsk, choice)} />
      )}
    </Modal>
  );
}

/** Drop zone / picker for the proof; shows the uploaded file (an image previewed). */
function ProofPicker({ proof, busy, onPick, onClear }: {
  proof: { url: string; name: string; preview?: string } | null;
  busy: number;
  onPick: (f: File) => void;
  onClear: () => void;
}) {
  const [over, setOver] = useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  if (proof) {
    const href = fileViewHref(proof.url, proof.name);
    return (
      <div className="flex items-center gap-3 rounded-control border border-emerald-300 bg-emerald-50 p-2.5 dark:border-emerald-800 dark:bg-emerald-950/30">
        {proof.preview
          ? <img src={proof.preview} alt="Proof of payment" className="h-16 w-24 rounded border border-subtle object-cover" />
          : <span className="grid h-16 w-16 place-items-center rounded bg-surface-1 text-emerald-700"><FileImage size={24} aria-hidden /></span>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-primary">{proof.name}</div>
          <div className="text-[11px] text-emerald-700 dark:text-emerald-300">Uploaded — saved with the receipt</div>
          {href && <a href={href} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-sky-600 hover:underline">Open</a>}
        </div>
        <button type="button" className="rounded p-1 text-muted hover:bg-surface-2 hover:text-rose-600" onClick={onClear} aria-label="Remove proof">
          <X size={15} aria-hidden />
        </button>
      </div>
    );
  }
  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onPick(f); }}
      className={`flex flex-wrap items-center gap-3 rounded-control border-2 border-dashed px-4 py-3 transition-colors ${over
        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-subtle bg-surface-2"}`}>
      <Upload size={20} className="text-emerald-600" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-semibold text-primary">{busy ? `Uploading… ${busy}%` : "Drop the screenshot or file here"}</div>
        <div className="text-[11px] text-muted">PNG / JPG screenshot, PDF, Excel or Word · up to 15 MB · or paste a screenshot (Ctrl + V)</div>
      </div>
      <button type="button" className="rounded-control border border-emerald-400 bg-surface-1 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
        disabled={!!busy} onClick={() => inputRef.current?.click()}>
        Choose file
      </button>
      <input ref={inputRef} type="file" className="hidden" accept="image/*,.pdf,.xls,.xlsx,.csv,.doc,.docx,.txt"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onPick(f); e.target.value = ""; }} />
    </div>
  );
}


/** The "Received Amount" sidebar page — every branch, grouped Customer ▸ Branch. */
export function ReceivedAmountsPage() {
  return <CustomerReceiptsPage standalone />;
}
