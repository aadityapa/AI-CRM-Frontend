import { describe, expect, it } from "vitest";

import {
  billingModelLabel, draftsProblem, gstPreview, milestoneInvoiceProblem, milestoneProblem, newDraft, splitContract,
  type PoOption,
} from "./milestones";

const po: PoOption = {
  id: 1, po_number: "4100344570", status: "Active", total_value: 1200000, balance: 632123,
  start_date: null, end_date: null, expired: false, tax_slab: 18, linked: true,
};

describe("SOW milestones", () => {
  it("names the billing model and refuses a milestone without text or amount", () => {
    expect(billingModelLabel("SOW")).toBe("SOW");
    expect(billingModelLabel(null)).toBe("T&M");
    expect(milestoneProblem({ description: "", amount: "10" })).toMatch(/what the milestone/);
    expect(milestoneProblem({ description: "Go-live", amount: "0" })).toMatch(/more than/);
    expect(milestoneProblem({ description: "Go-live", amount: "632123" })).toBeNull();
    expect(draftsProblem([newDraft(), newDraft({ description: "Design", amount: "" })])).toMatch(/^Milestone 2/);
    expect(draftsProblem([newDraft()])).toBeNull();
  });

  it("splits a contract value equally or by %, the last part taking the paise", () => {
    const eq = splitContract(1000000, "3")!;
    expect(eq.map((r) => r.amount)).toEqual(["333333.33", "333333.33", "333333.34"]);
    const pct = splitContract(1200000, "30, 40, 30")!;
    expect(pct.map((r) => r.amount)).toEqual(["360000.00", "480000.00", "360000.00"]);
    expect(splitContract(1000, "30, 40")).toBeNull();
  });

  it("previews GST and refuses an invoice the PO cannot pay", () => {
    expect(gstPreview(632123, 18, false)).toEqual({ gst: 113782.14, grand: 745905.14 });
    expect(gstPreview(632123, 18, true).grand).toBe(745905);
    const ok = { number: "INV-2026-015", numberTaken: false, date: "2026-11-30", po, amount: 632123 };
    expect(milestoneInvoiceProblem(ok)).toBeNull();
    expect(milestoneInvoiceProblem({ ...ok, po: null })).toMatch(/purchase order/);
    expect(milestoneInvoiceProblem({ ...ok, amount: 700000 })).toMatch(/left/);
    expect(milestoneInvoiceProblem({ ...ok, number: " " })).toMatch(/invoice number/);
  });
});
