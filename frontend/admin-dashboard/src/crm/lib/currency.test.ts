import { describe, expect, it } from "vitest";
import { autoShares, fmtMoney, isZeroRated, rateProblem, sameShares, sharesProblem, splitEqually, toInr } from "./currency";
import { amountInWordsINR, formatINR, setSheetCurrency } from "../components/invoice/utils";

describe("rupees and dollars", () => {
  it("formats each currency in its own grouping", () => {
    expect(fmtMoney(339820, "INR")).toBe("₹3,39,820.00");
    expect(fmtMoney(40000.5, "USD")).toBe("$40,000.50");
    expect(toInr(100, "USD", 84.5)).toBe(8450);
    expect(toInr(100, "USD", null)).toBeNull();
    expect(toInr(100, "INR", null)).toBe(100);
  });

  it("asks the rate only on a dollar invoice", () => {
    expect(rateProblem("INR", "")).toBeNull();
    expect(rateProblem("USD", "")).toMatch(/exchange rate/);
    expect(rateProblem("USD", "0")).toMatch(/more than 0/);
    expect(rateProblem("USD", "84.25")).toBeNull();
    expect(isZeroRated("0")).toBe(true);
    expect(isZeroRated("")).toBe(false);
    expect(isZeroRated(18)).toBe(false);
  });

  it("divides one PO between employees the server's way", () => {
    expect(splitEqually(40000, 2)).toEqual(["20000.00", "20000.00"]);
    expect(splitEqually(100, 3)).toEqual(["33.33", "33.33", "33.34"]);
    expect(sharesProblem([{ employee_id: "1", amount: "25000" }, { employee_id: "2", amount: "20000" }], 40000))
      .toMatch(/more than the PO value/);
    expect(sharesProblem([{ employee_id: "1", amount: "1" }, { employee_id: "1", amount: "1" }], 40000)).toMatch(/twice/);
    expect(sharesProblem([{ employee_id: "1", amount: "20000" }, { employee_id: "", amount: "" }], 40000)).toBeNull();
  });

  it("fills the shares by itself from the PO value and the people picked", () => {
    const two = autoShares([{ employee_id: "7", amount: "" }, { employee_id: "9", amount: "" }], 92928);
    expect(two.map((r) => r.amount)).toEqual(["46464.00", "46464.00"]);
    const onePicked = autoShares([{ employee_id: "7", amount: "" }, { employee_id: "", amount: "" }], 1000);
    expect(onePicked.map((r) => r.amount)).toEqual(["1000.00", ""]);
    const none = autoShares([{ employee_id: "", amount: "" }, { employee_id: "", amount: "" }], 100);
    expect(none.map((r) => r.amount)).toEqual(["50.00", "50.00"]);
    expect(sameShares(two, autoShares(two, 92928))).toBe(true);
  });

  it("prints a dollar invoice sheet in USD and words", () => {
    setSheetCurrency("USD");
    expect(formatINR(40000)).toBe("USD 40,000.00");
    expect(amountInWordsINR(40000.5)).toBe("US Dollars Forty Thousand and Cents Fifty Only");
    setSheetCurrency("INR");
    expect(formatINR(100000)).toBe("INR 1,00,000.00");
  });
});
