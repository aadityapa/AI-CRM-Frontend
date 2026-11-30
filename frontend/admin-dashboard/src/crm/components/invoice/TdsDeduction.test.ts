import { describe, expect, it } from "vitest";

import { receivedSplit, tdsBasisText, tdsChipText, tdsPayload } from "./TdsDeduction";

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
