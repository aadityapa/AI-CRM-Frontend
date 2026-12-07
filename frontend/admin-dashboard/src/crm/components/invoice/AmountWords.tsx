import React from "react";
import { amountInWordsINR } from "./utils";
import styles from "./taxInvoice.module.css";

export function AmountWords({
  grandTotal,
  taxAmount,
  currency,
  lutLine,
  zeroRated = false,
}: {
  grandTotal: number;
  taxAmount: number;
  currency?: string | null;
  /** GST 0 % — "Supply meant for export of services under LUT …". */
  lutLine?: string | null;
  /** Export under LUT: no tax, so no "Tax Amount (In Words)" line. */
  zeroRated?: boolean;
}) {
  return (
    <section className={styles.wordsBox}>
      <div className={styles.rupeeIcon} aria-hidden>
        {String(currency || "INR").toUpperCase()}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div className={styles.wordsLabel}>Amount Chargeable (In Words)</div>
        <div className={styles.wordsValue}>{amountInWordsINR(grandTotal)}</div>
        {zeroRated ? null : (
          <>
            <div className={styles.wordsLabel} style={{ marginTop: 6 }}>
              Tax Amount (In Words)
            </div>
            <div className={styles.wordsValue}>{amountInWordsINR(taxAmount)}</div>
          </>
        )}
        {lutLine ? (
          <div className={styles.wordsValue} style={{ marginTop: 6, fontStyle: "normal", fontWeight: 700 }}>{lutLine}</div>
        ) : null}
      </div>
    </section>
  );
}
