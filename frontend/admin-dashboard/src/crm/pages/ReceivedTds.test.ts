import { describe, expect, it } from "vitest";
import { extraFromText, invoicesOfBranch, plusForBranch, quarterOf, tdsPlan } from "./ReceivedTds";
import { blockNote } from "./receipts/receiptShared";
import { smallBalances } from "../components/invoice/SettleInFull";

describe("Received TDS", () => {
  it("maps typed amounts first, the rest in order from what is left", () => {
    const p = tdsPlan(150, [1, 2], { 1: 100, 2: 100 }, { 1: 100, 2: 1180 }, { 2: "120" });
    expect(p.take).toEqual({ 2: 120, 1: 30 });
    expect(p.left).toBe(0);
    // 17 Dec 2026 (later): typing more than the credit raises it — never refused.
    const r = tdsPlan(50, [1], { 1: 100 }, { 1: 100 }, { 1: "200" });
    expect(r.over).toBe("");
    expect(r.raised).toBe(150);
    expect(r.take).toEqual({ 1: 100 });
    expect(r.plus).toBe(100);
  });
  it("keeps TDS typed above an invoice's TDS as plus (17 Dec 2026)", () => {
    // ₹15,000 typed on an invoice with ₹3,040 pending: 3,040 settles it, 11,960 stays in plus.
    const p = tdsPlan(15000, [1], { 1: 3040 }, { 1: 3040 }, { 1: "15000" });
    expect(p.take).toEqual({ 1: 3040 });
    expect(p.extra).toEqual({ 1: 11960 });
    expect(p.plus).toBe(11960);
    expect(p.left).toBe(11960);
    expect(p.over).toBe("");
    expect(p.raised).toBe(0);
    // The screenshot: 15,000 entered, 17,000 typed, 12,480 pending → 17,000 received, 4,520 in plus.
    const s = tdsPlan(15000, [1], { 1: 12480 }, { 1: 12480 }, { 1: "17000" });
    expect(s.raised).toBe(2000);
    expect(s.plus).toBe(4520);
    expect(s.left).toBe(4520);
    // The plus is spoken for: an untyped invoice does not take it.
    const q = tdsPlan(15000, [1, 2], { 1: 3040, 2: 5000 }, { 1: 3040, 2: 5000 }, { 1: "15000" });
    expect(q.take[2]).toBe(0);
  });
  it("lists a branch's invoices and its TDS in plus", () => {
    const rows = [{ id: 1, branch_id: 7 }, { id: 2, branch_id: 8 }, { id: 3, branch_id: null }];
    expect(invoicesOfBranch(rows, 7).map((r) => r.id)).toEqual([1, 3]);
    expect(invoicesOfBranch(rows, null).length).toBe(3);
    const plus = { total: 500, by_branch: [], entries: [
      { id: 10, received_date: null, amount: 900, plus: 300, branch_id: 7, branch_name: "Pune" },
      { id: 11, received_date: null, amount: 200, plus: 200, branch_id: 8, branch_name: "Bangalore" },
    ] };
    expect(plusForBranch(plus, 7)).toEqual({ rows: [plus.entries[0]], total: 300 });
    expect(plusForBranch(plus, null, 10).total).toBe(200);
  });
  it("names the Indian FY quarter", () => {
    expect(quarterOf("2026-11-20")).toBe("Q3 FY26-27");
    expect(quarterOf("2027-02-01")).toBe("Q4 FY26-27");
    expect(quarterOf("2026-05-01")).toBe("Q1 FY26-27");
  });
  it("keeps the approval note as information and picks small balances", () => {
    expect(blockNote(null)).toBeNull();
    expect(blockNote("Waiting for the customer's approval")).toMatch(/approval pending/);
    expect(smallBalances([{ id: 1, balance_amount: 9.5 }, { id: 2, balance_amount: 23497 }, { id: 3, balance_amount: 0 }], 100)).toEqual([1]);
  });
});

describe("extraFromText (17 Dec 2026: extra TDS recorded against its invoice)", () => {
  it("names the invoice and the extra, and says nothing when none", () => {
    const t = extraFromText([{ invoice_id: 7, invoice_number: "KRSW26-27-5-VTK", extra: 4520 }, { invoice_id: 8, invoice_number: null, extra: 0 }]);
    expect(t).toContain("KRSW26-27-5-VTK");
    expect(t).toMatch(/4,520/);
    expect(t).not.toContain("#8");
    expect(extraFromText(undefined)).toBe("");
  });
});
