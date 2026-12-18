import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, FileText, Printer } from "lucide-react";
import { authFetch } from "../../../api/client";
import { crmGet } from "../../api";
import { CrmLink, useCrmParams } from "../../routerHooks";
import { ErrorBox, Spinner } from "../ui";
import { AmountWords } from "./AmountWords";
import { BankDetails as BankDetailsBlock } from "./BankDetails";
import { BuyerCard, ShippingCard } from "./BuyerCard";
import { Declaration } from "./Declaration";
import { EInvoiceBand } from "./EInvoiceBand";
import { exportTaxInvoicePdf } from "./exportTaxInvoicePdf";
import { ExportSummary, GSTSummary, TotalsPanel } from "./GSTSummary";
import { InvoiceFooter } from "./InvoiceFooter";
import { InvoiceHeader } from "./InvoiceHeader";
import { InvoiceTable } from "./InvoiceTable";
import type { InvoiceData } from "./types";
import { mapApiInvoiceToData, setSheetCurrency } from "./utils";
import { canShowRupeeCopy, copyStem, toRupeeInvoice, type InvoiceCopy } from "./rupeeInvoice";
import styles from "./taxInvoice.module.css";

/** Download file name stem — the server's name, the same as the Word file:
    `Souhan_C_H_KRSW26-27-158-VS` / `Proforma_<Employee>_PI-2026-003` /
    `EInvoice_<Employee>_<number>`. An older server (no `file_stem`) falls back
    to `TaxInvoice_<number>`. */
export function fileStem(data: InvoiceData, id: string | number, einvoice = false): string {
  const server = einvoice ? data.einvoice_file_stem : data.file_stem;
  if (server) return server;
  const safe = (data.invoice_number || `invoice-${id}`).replace(/[^\w.-]+/g, "_");
  if (einvoice) return `EInvoice_${safe}`;
  return `${data.kind === "Proforma" ? "ProformaInvoice" : "TaxInvoice"}_${safe}`;
}

/** True when the sheet can print as an e-invoice (a tax invoice with its IRN). */
export function canShowEInvoice(data: InvoiceData): boolean {
  return data.kind !== "Proforma" && !!data.einvoice?.irn;
}

/** Presentational A4 tax invoice document (white print surface). With
    `einvoice` the same sheet carries the e-Invoice band under the header. */
export function TaxInvoiceDocument({
  data,
  sheetRef,
  einvoice = false,
}: {
  data: InvoiceData;
  sheetRef?: React.Ref<HTMLDivElement>;
  einvoice?: boolean;
}) {
  const showBand = einvoice && canShowEInvoice(data) && !!data.einvoice;
  // 0173 — amounts on a dollar invoice print in USD (utils.formatINR reads it).
  setSheetCurrency(data.currency);
  return (
    <div className={styles.page} ref={sheetRef} data-invoice-sheet="1">
      <InvoiceHeader data={data} />
      {showBand && data.einvoice ? (
        <EInvoiceBand ids={data.einvoice} share={data.share} />
      ) : null}
      <div className={styles.cardsRow}>
        <BuyerCard party={data.buyer} />
        <ShippingCard party={data.shipping} />
      </div>
      <InvoiceTable lines={data.lines} defaultSac={data.sac_code}
        qtyLabel={data.qty_label} rateLabel={data.rate_label} billing={data.billing} />
      <div className={styles.totalsRow}>
        {data.zero_rated ? (
          <ExportSummary currency={data.currency} lutNumber={data.lut_number}
            lutNote={data.lut_note || data.lut_line} exchangeRate={data.kind === "Proforma" ? null : data.exchange_rate}
            grandTotalInr={data.kind === "Proforma" ? null : data.grand_total_inr}
            convertedFrom={data.converted_from} />
        ) : (
          <GSTSummary gst={data.gst} />
        )}
        <TotalsPanel gst={data.gst} zeroRated={!!data.zero_rated} />
      </div>
      <AmountWords grandTotal={data.gst.grand_total} taxAmount={data.gst.total_gst}
        currency={data.currency} zeroRated={!!data.zero_rated} />
      <div className={styles.bottomRow}>
        <BankDetailsBlock bank={data.bank} />
        <Declaration seller={data.seller} share={data.share} hideQr={showBand} />
      </div>
      <InvoiceFooter seller={data.seller} />
    </div>
  );
}

/** CRM route page: invoices/:id/tax-invoice */
export function InvoicePage() {
  const { id } = useCrmParams();
  const [data, setData] = useState<InvoiceData | null>(null);
  const [error, setError] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [docxBusy, setDocxBusy] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  // e-invoice view (22 Oct 2026): `?einvoice=1` prints the e-Invoice band on
  // the same sheet; the downloads become EInvoice_… files.
  const [wantsEInvoice] = useState(() => new URLSearchParams(window.location.search).get("einvoice") === "1");
  const einvoice = wantsEInvoice && !!data && canShowEInvoice(data);
  // 18 Dec 2026 — a dollar tax invoice has two copies: the USD one that goes to
  // the customer and the rupee one our books count (`?copy=inr` opens it).
  const [copy, setCopy] = useState<InvoiceCopy>(() =>
    new URLSearchParams(window.location.search).get("copy") === "inr" ? "inr" : "usd");
  const hasRupeeCopy = canShowRupeeCopy(data);
  const rupeeView = hasRupeeCopy && copy === "inr";
  const shown = data && rupeeView ? toRupeeInvoice(data) : data;
  const pickCopy = (next: InvoiceCopy) => {
    setCopy(next);
    try {
      const u = new URL(window.location.href);
      if (next === "inr") u.searchParams.set("copy", "inr"); else u.searchParams.delete("copy");
      window.history.replaceState(window.history.state, "", u.toString());
    } catch { /* ignore */ }
  };

  // Word export (11 Sep 2026): server-built .docx with the same sections and
  // figures as this sheet, so Finance can edit wording without touching numbers.
  const onDownloadDocx = async () => {
    if (!data) return;
    setDocxBusy(true);
    try {
      const res = await authFetch(`/api/invoices/${id}/${einvoice ? "einvoice" : "tax-invoice"}.docx`);
      if (!res.ok) throw new Error(`Word export failed (${res.status})`);
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const m = /filename="?([^"]+)"?/i.exec(cd);
      const name = m?.[1] || `${fileStem(data, id, einvoice)}.docx`;
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = name;
      a.click();
      URL.revokeObjectURL(href);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to download Word file");
    } finally {
      setDocxBusy(false);
    }
  };

  const load = () => {
    setError("");
    setData(null);
    crmGet<Record<string, unknown>>(`/api/invoices/${id}`)
      .then((r) => setData(mapApiInvoiceToData((r.data || {}) as Record<string, unknown>)))
      .catch((e) => setError(e?.message || "Failed to load invoice"));
  };

  useEffect(load, [id]);

  const onPrint = () => {
    window.print();
  };

  const onDownloadPdf = async () => {
    if (!sheetRef.current || !data) return;
    setPdfBusy(true);
    try {
      await exportTaxInvoicePdf(sheetRef.current, `${copyStem(fileStem(data, id, einvoice), rupeeView ? "inr" : "usd")}.pdf`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to download PDF";
      setError(msg);
    } finally {
      setPdfBusy(false);
    }
  };

  // One-click "Tax Invoice (PDF)" from the invoice detail page navigates here
  // with ?pdf=1 — auto-download the exact View once rendered, then clear the flag.
  const autoPdfDone = useRef(false);
  useEffect(() => {
    if (autoPdfDone.current || !data) return;
    const wantsPdf = new URLSearchParams(window.location.search).get("pdf") === "1";
    if (!wantsPdf) return;
    autoPdfDone.current = true;
    // Drop the flag from the URL so a refresh / Back does not re-download.
    try {
      const u = new URL(window.location.href);
      u.searchParams.delete("pdf");
      window.history.replaceState(window.history.state, "", u.toString());
    } catch { /* ignore */ }
    // Let the A4 sheet paint (fonts + images) before capturing.
    const t = window.setTimeout(() => { void onDownloadPdf(); }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (error && !data) return <ErrorBox error={error} onRetry={load} />;
  if (!data) return <Spinner label="Loading tax invoice…" />;

  return (
    <div className={styles.shell}>
      <div className={`${styles.toolbar} crm-print-hide`}>
        <CrmLink
          to={`invoices/${id}`}
          className={`${styles.btn} ${styles.btnSecondary}`}
        >
          <ArrowLeft size={15} aria-hidden /> Back to Invoice
        </CrmLink>
        <button type="button" className={`${styles.btn} ${styles.btnSecondary}`} onClick={onPrint}>
          <Printer size={15} aria-hidden /> Print Invoice
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => void onDownloadPdf()}
          disabled={pdfBusy}
        >
          <Download size={15} aria-hidden />
          {pdfBusy ? "Preparing PDF…" : "Download PDF"}
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnSecondary}`}
          onClick={() => void onDownloadDocx()}
          disabled={docxBusy}
        >
          <FileText size={15} aria-hidden />
          {docxBusy ? "Preparing Word…" : rupeeView ? `Download Word (${data.currency} copy)` : "Download Word"}
        </button>
        {hasRupeeCopy ? (
          <div role="group" aria-label="Invoice copy"
            style={{ display: "inline-flex", borderRadius: 8, overflow: "hidden", border: "1px solid #173b7a" }}>
            {(["usd", "inr"] as const).map((k) => {
              const on = copy === k;
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => pickCopy(k)}
                  title={k === "usd"
                    ? "The invoice sent to the customer"
                    : `The same invoice in rupees at ₹${data.exchange_rate} per 1 ${data.currency} — what the Customer Ledger and the Dashboard count`}
                  style={{
                    padding: "7px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer", border: 0,
                    background: on ? "#173b7a" : "#fff", color: on ? "#fff" : "#173b7a",
                  }}>
                  {k === "usd" ? `${data.currency} Invoice` : "Rupees Invoice"}
                </button>
              );
            })}
          </div>
        ) : null}
        {rupeeView ? (
          <span style={{ fontSize: 12, color: "#475569" }}>
            Rupee copy at ₹{data.exchange_rate} per 1 {data.currency} — for our books. Send the {data.currency} invoice to the customer.
          </span>
        ) : null}
        {einvoice ? (
          <span style={{ fontSize: 12, fontWeight: 700, color: "#173b7a" }}>e-Invoice · IRN registered</span>
        ) : wantsEInvoice ? (
          <span style={{ fontSize: 12, color: "#b45309" }}>No IRN on this invoice yet — showing the tax invoice.</span>
        ) : null}
        {error ? <span style={{ color: "#b91c1c", fontSize: 12 }}>{error}</span> : null}
      </div>
      <div className={styles.pageWrap}>
        <TaxInvoiceDocument data={shown || data} sheetRef={sheetRef} einvoice={einvoice} />
      </div>
    </div>
  );
}

export default InvoicePage;
