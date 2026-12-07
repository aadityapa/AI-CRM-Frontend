import React from "react";
import { UserRound } from "lucide-react";
import type { PartyDetails } from "./types";
import { displayOrDash } from "./utils";
import styles from "./taxInvoice.module.css";

const filled = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s && s !== "—" && s !== "-" ? s : "";
};

/** PURE — the GSTIN / PAN / State lines a party prints (5 Dec 2026). A customer
 *  outside India (VinFast) has none of them, so a blank line is left out instead
 *  of printing "GSTIN: — · PAN: —" and "State: —". */
export function partyTaxLines(party: PartyDetails): { ids: string; state: string } {
  const gstin = filled(party.gstin);
  const pan = filled(party.pan);
  const ids = [gstin && `GSTIN: ${gstin}`, pan && `PAN: ${pan}`].filter(Boolean).join(" · ");
  const st = filled(party.state);
  const state = st ? `State: ${st}${party.state_code ? ` (${party.state_code})` : ""}` : "";
  return { ids, state };
}

function PartyBody({ party }: { party: PartyDetails }) {
  const { ids, state } = partyTaxLines(party);
  return (
    <div className={styles.cardBody}>
      <div className={styles.value} style={{ marginBottom: 4 }}>
        {displayOrDash(party.legal_name || party.name)}
      </div>
      {party.branch_name ? (
        <div className={styles.bodyText} style={{ marginBottom: 2 }}>
          {party.branch_name}
        </div>
      ) : null}
      <div className={styles.bodyText}>{displayOrDash(party.address)}</div>
      {ids ? (
        <div className={styles.bodyText} style={{ marginTop: 4 }}>{ids}</div>
      ) : null}
      {state ? <div className={styles.bodyText}>{state}</div> : null}
    </div>
  );
}

export function BuyerCard({ party }: { party: PartyDetails }) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <UserRound size={14} aria-hidden />
        Buyer Details
      </div>
      <PartyBody party={party} />
    </section>
  );
}

export function ShippingCard({ party }: { party: PartyDetails }) {
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <UserRound size={14} aria-hidden />
        Shipping Details
      </div>
      <PartyBody party={party} />
    </section>
  );
}
