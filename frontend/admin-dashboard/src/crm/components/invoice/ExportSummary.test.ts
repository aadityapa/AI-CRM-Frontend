import { describe, expect, it } from "vitest";
import { exportRows } from "./GSTSummary";

describe("exportRows (zero-rated invoice, 5 Dec 2026)", () => {
  it("names the treatment, the LUT and the currency — no GST figures", () => {
    const rows = exportRows({ currency: "usd", lutNumber: "AD270", exchangeRate: 84.5, grandTotalInr: 1014000 });
    const m = Object.fromEntries(rows.map((r) => [r.label, r.value]));
    expect(m["Tax treatment"]).toMatch(/no GST/);
    expect(m["LUT No."]).toBe("AD270");
    expect(m["Billing currency"]).toBe("US Dollar (USD)");
    expect(m["Exchange rate"]).toBe("₹84.50 per 1 USD");
    expect(m["Value in INR"]).toBe("₹10,14,000.00");
  });

  it("leaves out the LUT and the rate when they are not known", () => {
    const labels = exportRows({ currency: "USD" }).map((r) => r.label);
    expect(labels).not.toContain("LUT No.");
    expect(labels).not.toContain("Exchange rate");
  });
});
