import React from "react";
import type { GSTBreakup } from "./types";
import { formatINR } from "./utils";
import styles from "./taxInvoice.module.css";

function pctLabel(name: string, pct?: number | null): string {
  if (pct == null || !Number.isFinite(pct)) return name;
  return `${name} (${Number(pct).toLocaleString("en-IN", { maximumFractionDigits: 2 })}%)`;
}

const CURRENCY_NAMES: Record<string, string> = { USD: "US Dollar (USD)", INR: "Indian Rupee (INR)" };

/** What a zero-rated (GST 0 %, export under LUT) sheet prints in place of the
 *  GST summary (5 Dec 2026). Reported: a VinFast Proforma printed CGST / SGST /
 *  IGST (0%) and "Total GST USD 0.00" twice, for a customer GST does not apply
 *  to. PURE — the rows of the "Export of services" panel. */
export function exportRows(opts: {
  currency?: string | null;
  lutNumber?: string | null;
  exchangeRate?: number | null;
  grandTotalInr?: number | null;
  /** The rupee copy of a dollar invoice: what it was converted from. */
  convertedFrom?: { currency: string; rate: number; grand_total: number } | null;
}): { label: string; value: string }[] {
  const code = String(opts.currency || "INR").toUpperCase();
  const rows = [
    { label: "Tax treatment", value: "Zero-rated — no GST charged" },
    { label: "Place of supply", value: "Outside India" },
  ];
  if (opts.lutNumber) rows.push({ label: "LUT No.", value: opts.lutNumber });
  if (opts.convertedFrom) {
    const cf = opts.convertedFrom;
    const rate = Number(cf.rate).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    rows.push({ label: "Billing currency", value: CURRENCY_NAMES[cf.currency] || cf.currency });
    rows.push({
      label: `Invoice value in ${cf.currency}`,
      value: `${cf.currency} ${Number(cf.grand_total).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    });
    rows.push({ label: "Exchange rate", value: `₹${rate} per 1 ${cf.currency}` });
    rows.push({ label: "Shown in", value: "Indian Rupee (INR) — for our books" });
    return rows;
  }
  rows.push({ label: "Billing currency", value: CURRENCY_NAMES[code] || code });
  if (code !== "INR" && opts.exchangeRate) {
    const rate = Number(opts.exchangeRate).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    rows.push({ label: "Exchange rate", value: `₹${rate} per 1 ${code}` });
    if (opts.grandTotalInr != null) {
      rows.push({
        label: "Value in INR",
        value: `₹${Number(opts.grandTotalInr).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      });
    }
  }
  return rows;
}

export function ExportSummary({
  currency, lutNumber, lutNote, exchangeRate, grandTotalInr, convertedFrom,
}: {
  convertedFrom?: { currency: string; rate: number; grand_total: number } | null;
  currency?: string | null;
  lutNumber?: string | null;
  lutNote?: string | null;
  exchangeRate?: number | null;
  grandTotalInr?: number | null;
}) {
  const rows = exportRows({ currency, lutNumber, exchangeRate, grandTotalInr, convertedFrom });
  return (
    <aside className={`${styles.gstSummary} ${styles.exportSummary}`}>
      <div className={styles.gstSummaryTitle}>Export of Services</div>
      {rows.map((r) => (
        <div key={r.label} className={styles.gstLine}>
          <span>{r.label}</span>
          <span className={styles.value}>{r.value}</span>
        </div>
      ))}
      {lutNote ? <div className={styles.exportNote}>{lutNote}</div> : null}
    </aside>
  );
}

export function GSTSummary({ gst }: { gst: GSTBreakup }) {
  return (
    <aside className={styles.gstSummary}>
      <div className={styles.gstSummaryTitle}>GST Summary</div>
      <div className={styles.gstLine}>
        <span>{pctLabel("CGST", gst.cgst_percent)}</span>
        <span className={styles.value}>{formatINR(gst.cgst)}</span>
      </div>
      <div className={styles.gstLine}>
        <span>{pctLabel("SGST", gst.sgst_percent)}</span>
        <span className={styles.value}>{formatINR(gst.sgst)}</span>
      </div>
      <div className={styles.gstLine}>
        <span>{pctLabel("IGST", gst.igst_percent)}</span>
        <span className={styles.value}>{formatINR(gst.igst)}</span>
      </div>
      <div className={styles.gstLine} style={{ borderTop: "1px solid #D9E2EC", marginTop: 4, paddingTop: 4 }}>
        <span className={styles.value}>Total GST</span>
        <span className={styles.value}>{formatINR(gst.total_gst)}</span>
      </div>
    </aside>
  );
}

export function TotalsPanel({ gst, zeroRated = false }: { gst: GSTBreakup; zeroRated?: boolean }) {
  return (
    <aside className={styles.totalsBox}>
      <div className={styles.totalsInner}>
        <div className={styles.totalLine}>
          <span>Sub Total</span>
          <span className={styles.value}>{formatINR(gst.sub_total)}</span>
        </div>
        {zeroRated ? (
          <div className={styles.totalLine}>
            <span>GST</span>
            <span className={styles.value}>Not applicable (LUT)</span>
          </div>
        ) : (
          <>
            <div className={styles.totalLine}>
              <span>{pctLabel("CGST", gst.cgst_percent)}</span>
              <span className={styles.value}>{formatINR(gst.cgst)}</span>
            </div>
            <div className={styles.totalLine}>
              <span>{pctLabel("SGST", gst.sgst_percent)}</span>
              <span className={styles.value}>{formatINR(gst.sgst)}</span>
            </div>
            <div className={styles.totalLine}>
              <span>{pctLabel("IGST", gst.igst_percent)}</span>
              <span className={styles.value}>{formatINR(gst.igst)}</span>
            </div>
            <div className={styles.totalLine}>
              <span>Total GST</span>
              <span className={styles.value}>{formatINR(gst.total_gst)}</span>
            </div>
          </>
        )}
        {gst.round_off != null && (
          <div className={styles.totalLine}>
            <span>Round Off</span>
            <span className={styles.value}>{formatINR(gst.round_off)}</span>
          </div>
        )}
      </div>
      <div className={styles.grandBar}>
        <span className={styles.grandLabel}>{zeroRated ? "Total Amount Payable" : "Grand Total"}</span>
        <span className={styles.grandValue}>{formatINR(gst.grand_total)}</span>
      </div>
    </aside>
  );
}
