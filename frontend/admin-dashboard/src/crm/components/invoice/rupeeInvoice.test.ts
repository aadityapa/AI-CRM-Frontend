import { describe, expect, it } from "vitest";
import { canShowRupeeCopy, copyStem, toRupeeInvoice } from "./rupeeInvoice";
import { exportRows } from "./GSTSummary";
import type { InvoiceData } from "./types";

function usd(over: Partial<InvoiceData> = {}): InvoiceData {
  return {
    id: 1, invoice_number: "KRSW26-27-02-VF", sub_total: 8640, tax_amount: 0, grand_total: 8640,
    kind: "Tax", currency: "USD", zero_rated: true, exchange_rate: 91.9857, grand_total_inr: 794756.45,
    rate_label: "Rate/Hour (USD)", qty_label: "Qty (Hours)",
    lines: [{ s_no: 1, description: "Contract Staffing Service", qty: 144, rate: 60, amount: 8640 }],
    seller: {}, buyer: {}, shipping: {}, bank: {},
    gst: { inter_state: true, cgst: 0, sgst: 0, igst: 0, total_gst: 0, sub_total: 8640, grand_total: 8640 },
    ...over,
  } as InvoiceData;
}

describe("rupee copy of a dollar invoice (18 Dec 2026)", () => {
  it("is offered only for a dollar TAX invoice with its rate", () => {
    expect(canShowRupeeCopy(usd())).toBe(true);
    expect(canShowRupeeCopy(usd({ kind: "Proforma" }))).toBe(false);
    expect(canShowRupeeCopy(usd({ exchange_rate: null }))).toBe(false);
    expect(canShowRupeeCopy(usd({ currency: "INR" }))).toBe(false);
  });

  it("turns every amount into rupees at the invoice's rate", () => {
    const r = toRupeeInvoice(usd());
    expect(r.currency).toBe("INR");
    expect(r.gst.grand_total).toBe(794756.45);
    expect(r.gst.sub_total).toBe(794756.45);
    expect(r.lines[0].rate).toBe(5519.14);
    expect(r.lines[0].amount).toBe(794756.45);
    expect(r.lines[0].qty).toBe(144);
    expect(r.rate_label).toBe("Rate/Hour (INR)");
    expect(r.converted_from).toEqual({ currency: "USD", rate: 91.9857, grand_total: 8640 });
  });

  it("keeps the lines adding up to the sub-total", () => {
    const r = toRupeeInvoice(usd({
      lines: [
        { s_no: 1, description: "a", qty: 1, rate: 33.33, amount: 33.33 },
        { s_no: 2, description: "b", qty: 1, rate: 33.33, amount: 33.33 },
        { s_no: 3, description: "c", qty: 1, rate: 33.34, amount: 33.34 },
      ],
      grand_total_inr: null, exchange_rate: 84.555,
      gst: { inter_state: true, cgst: 0, sgst: 0, igst: 0, total_gst: 0, sub_total: 100, grand_total: 100 },
    }));
    const sum = Math.round(r.lines.reduce((s, l) => s + l.amount, 0) * 100) / 100;
    expect(sum).toBe(r.gst.sub_total);
    expect(r.gst.grand_total).toBe(8455.5);
  });

  it("leaves a rupee invoice alone and names the rupee file", () => {
    const inr = usd({ currency: "INR", exchange_rate: null });
    expect(toRupeeInvoice(inr)).toBe(inr);
    expect(copyStem("Manjeet_Singh_KRSW26-27-02-VF", "inr")).toBe("Manjeet_Singh_KRSW26-27-02-VF_INR");
    expect(copyStem("x", "usd")).toBe("x");
  });

  it("says on the rupee copy what it was converted from", () => {
    const m = Object.fromEntries(exportRows({
      currency: "INR", convertedFrom: { currency: "USD", rate: 91.9857, grand_total: 8640 },
    }).map((r) => [r.label, r.value]));
    expect(m["Invoice value in USD"]).toBe("USD 8,640.00");
    expect(m["Exchange rate"]).toBe("₹91.9857 per 1 USD");
  });
});
