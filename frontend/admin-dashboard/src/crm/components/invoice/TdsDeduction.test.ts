import { describe, expect, it } from "vitest";

import {
  HIGH_TDS_PCT, locksCash, partPayment, quickFills, readPayment, receivedSplit, sendsTds, startAmount, tdsBasisText,
  tdsChipText, tdsPayload,
} from "./TdsDeduction";
import { paymentSplitText, sharePct } from "./MoneyParts";

describe("TDS from the amount received", () => {
  const inv = { sub_total: 200424, balance_amount: 236500 };

  it("takes the rest of the open balance as TDS and names the implied %", () => {
    const s = receivedSplit(inv, 216457.6);
    expect(s.amount).toBe(20042.4);
    expect(s.pct).toBe(10);
    expect(s.problem).toBe("");
  });

  it("refuses only nothing typed and the full balance — any other amount is accepted", () => {
    expect(receivedSplit(inv, null).problem).toMatch(/Type the amount/);
    expect(receivedSplit(inv, 236500).problem).toMatch(/No TDS/);
    const big = receivedSplit(inv, 36076.32);
    expect(big.problem).toBe("");
    expect(big.amount).toBe(200423.68);
  });

  it("sends the received amount, not a rate, and words it everywhere", () => {
    const c = { rate: 10, base: "received" as const, amount: 20042.4, baseAmount: 216457.6, received: 216457.6, section: "194J" };
    expect(tdsPayload(c)).toEqual({ tds_rate: null, tds_base: "received", received_amount: 216457.6, section: "194J" });
    expect(tdsPayload({ ...c, base: "taxable" })).toEqual({ tds_rate: 10, tds_base: "taxable", section: "194J" });
    expect(tdsChipText(c)).toMatch(/^Received ₹2,16,457\.60 · TDS ₹20,042\.40 \(10%\)/);
    expect(tdsBasisText({ tds_rate: null, tds_base: "received", base_amount: 216457.6 })).toMatch(/after ₹2,16,457\.60 received/);
  });
});

describe("part payment — the rest comes later (30 Nov 2026)", () => {
  // HARMAN KRSW26-27-14-VS: value before GST 2,00,424, GST 36,076.32, total 2,36,500 (round off −0.32).
  const harman = { id: 14, sub_total: 200424, tax_amount: 36076.32, grand_total: 236500, balance_amount: 236500, paid_amount: 0 };

  it("a payment equal to the GST is the GST — the value before GST stays due", () => {
    const p = partPayment(harman, 36076.32);
    expect(p.problem).toBe("");
    expect(p.how).toBe("gst_first");
    expect([p.gstNow, p.baseNow, p.after]).toEqual([36076.32, 0, 200423.68]);
    expect(p.due).toEqual({ gst: 0, base: 200424 });
    expect(p.next[0]).toEqual({ rate: 10, tds: 20042.4, cash: 180381.28 });
  });

  it("any other amount is split in the invoice's ratio; the whole balance is not a part payment", () => {
    const p = partPayment(harman, 118250);
    expect(p.how).toBe("pro_rata");
    expect(p.gstNow).toBe(18038.16);
    expect(partPayment(harman, 236500).problem).toMatch(/whole open balance/);
    expect(partPayment(harman, null).problem).toMatch(/Type the amount/);
  });

  it("is cash only — no TDS is sent and the cash is locked", () => {
    const c = { rate: 0, base: "part" as const, amount: 0, baseAmount: 0, received: 36076.32 };
    expect(sendsTds(c)).toBe(false);
    expect(locksCash(c)).toBe(true);
    expect(tdsPayload(c)).toBeNull();
    expect(tdsChipText(c)).toMatch(/^Partially paid ₹36,076\.32/);
    expect(sendsTds({ ...c, base: "taxable", rate: 10 })).toBe(true);
    expect(HIGH_TDS_PCT).toBe(20);
  });
});

describe("the simple pop-up reads one amount (1 Dec 2026)", () => {
  // INV-2026-006: value before GST 2,37,681.36, GST 42,782.64, total 2,80,464; ₹40,000 already in.
  const inv = { id: 6, sub_total: 237681.36, tax_amount: 42782.64, grand_total: 280464, balance_amount: 240464,
    paid_amount: 40000, gst_paid: 6101.69, tds_deducted: 0 };

  it("the whole balance is a full payment; a rest equal to 10% TDS is matched", () => {
    expect(readPayment(inv, 240464).kind).toBe("full");
    const t = readPayment(inv, 216695.86);
    expect([t.kind, t.rest, t.tdsMatch]).toEqual(["short", 23768.14, 10]);
  });

  it("any other short amount is money still to come, and the receipt caps what can be typed", () => {
    const p = readPayment(inv, 200000, { available: 200000 });
    expect([p.kind, p.rest, p.tdsMatch, p.problem]).toEqual(["short", 40464, null, ""]);
    expect(readPayment(inv, 240464, { available: 200000 }).problem).toMatch(/only ₹2,00,000\.00 left/);
    expect(readPayment(inv, 250000).problem).toMatch(/more than/);
    expect(readPayment({ ...inv, tds_deducted: 5000 }, 200000).tdsAllowed).toBe(false);
  });

  it("starts with what is left on the receipt and offers one-tap amounts", () => {
    expect(startAmount(inv, undefined, 200000)).toBe(200000);
    expect(startAmount(inv, undefined, undefined)).toBe(240464);
    expect(startAmount(inv, null)).toBe(240464);
    const keys = quickFills(inv, 200000).map((f) => f.key);
    expect(keys).toEqual(["receipt", "balance", "tds10", "tds2", "gst"]);
    const full = { rate: 0, base: "full" as const, amount: 0, baseAmount: 0, received: 240464 };
    expect([sendsTds(full), locksCash(full), tdsPayload(full)]).toEqual([false, true, null]);
    expect(tdsChipText(full)).toMatch(/^Paid in full/);
  });
});

describe("what a payment paid for", () => {
  it("names the split and the received share", () => {
    expect(paymentSplitText({ gst_part: 36076.32, base_part: 0 })).toBe("GST only");
    expect(paymentSplitText({ gst_part: null, base_part: null })).toBeNull();
    expect(paymentSplitText({ gst_part: 18038.16, base_part: 100211.84 })).toBe("GST ₹18,038.16 · before GST ₹1,00,211.84");
    expect(sharePct(0, 200424)).toBe(0);
    expect(sharePct(36076.32, 0)).toBe(100);
  });
});

describe("fromInvoiceTotal (17 Dec 2026)", () => {
  it("works the open amount out from the invoice total, ignoring a stale settlement", async () => {
    const { fromInvoiceTotal } = await import("./TdsDeduction");
    const inv = fromInvoiceTotal({ grand_total: 179360, balance_amount: 176320, paid_amount: 0, tds_deducted: 0, settled_adjustment: 3040 });
    expect(inv.balance_amount).toBe(179360);
    const paid = fromInvoiceTotal({ grand_total: 179360, balance_amount: 100000, paid_amount: 79360, tds_deducted: 0 });
    expect(paid.balance_amount).toBe(100000);
  });
});
