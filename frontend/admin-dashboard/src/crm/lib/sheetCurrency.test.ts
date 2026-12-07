import { describe, expect, it } from "vitest";
import { isSheetForeign, setSheetCurrency, sheetMoney } from "./sheetCurrency";
import { partyTaxLines } from "../components/invoice/BuyerCard";
import { toEmployeeOptions } from "./employeeOptions";

describe("money on a dollar timesheet + the buyer's tax lines + working people only", () => {
  it("prints the open sheet's currency", () => {
    setSheetCurrency("USD");
    expect(isSheetForeign()).toBe(true);
    expect(sheetMoney(8400)).toBe("$8,400");
    expect(sheetMoney(42.5)).toBe("$42.50");
    setSheetCurrency(null);
    expect(sheetMoney(240000)).toBe("₹2,40,000");
    expect(sheetMoney(null)).toBe("—");
  });

  it("leaves out GSTIN / PAN / State a foreign customer does not have", () => {
    expect(partyTaxLines({ name: "VinFast", gstin: "", pan: "—", state: "" } as any)).toEqual({ ids: "", state: "" });
    expect(partyTaxLines({ name: "Harman", gstin: "27AAACH1234A1Z5", pan: "", state: "Maharashtra", state_code: "27" } as any))
      .toEqual({ ids: "GSTIN: 27AAACH1234A1Z5", state: "State: Maharashtra (27)" });
  });

  it("offers only working employees for mapping", () => {
    const opts = toEmployeeOptions([
      { id: 1, first_name: "Manjeet", last_name: "Singh", is_active: true },
      { id: 2, first_name: "Left", last_name: "Person", is_active: false },
    ]);
    expect(opts.map((o) => o.id)).toEqual([1]);
  });
});
