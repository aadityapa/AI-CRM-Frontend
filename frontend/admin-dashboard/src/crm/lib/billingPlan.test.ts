import { describe, expect, it } from "vitest";

import {
  invoiceProblem, linesTotal, milestoneRows, monthlyRows, parsePercents, planProblem, splitEven,
} from "./billingPlan";

describe("billing plan helpers", () => {
  it("splits a PO into monthly invoices that add up exactly", () => {
    const rows = monthlyRows("2026-04-01", "2027-03-31", 1000000);
    expect(rows).toHaveLength(12);
    expect(rows[0].planned_date).toBe("2026-04-30");
    expect(rows[11].description).toBe("Monthly fee — Mar 2027");
    const sum = rows.reduce((a, r) => a + Number(r.amount), 0);
    expect(Math.round(sum * 100) / 100).toBe(1000000);
    expect(splitEven(100, 3)).toEqual([33.33, 33.33, 33.34]);
  });

  it("makes milestones from percentages that add up to 100", () => {
    expect(parsePercents("30, 40, 30")).toEqual([30, 40, 30]);
    expect(parsePercents("30, 40")).toBeNull();
    const rows = milestoneRows(1200000, [30, 40, 30], "2026-04-01", "2027-03-31");
    expect(rows.map((r) => r.amount)).toEqual(["360000.00", "480000.00", "360000.00"]);
    expect(rows[2].planned_date).toBe("2027-03-31");
  });

  it("refuses a plan above the PO and an invoice with no number", () => {
    const row = (amount: string, locked = false) => ({ key: amount, description: "x", planned_date: "", amount, percent: "", project_id: null, locked });
    expect(planProblem([row("600"), row("500")], 1000)).toMatch(/more than the PO value/);
    expect(planProblem([row("600", true), row("400")], 1000)).toBeNull();
    const lines = [{ key: "a", description: "Fee", qty: "2", rate: "250.5" }];
    expect(linesTotal(lines)).toBe(501);
    const base = { number: "", numberTaken: false, date: "2026-11-30", projectId: 1, lines };
    expect(invoiceProblem(base)).toBe("Type the invoice number");
    expect(invoiceProblem({ ...base, number: "KRNX-1", numberTaken: true })).toMatch(/already present/);
    expect(invoiceProblem({ ...base, number: "KRNX-1", poBalance: 100 })).toMatch(/PO has/);
    expect(invoiceProblem({ ...base, number: "KRNX-1" })).toBeNull();
  });
});
