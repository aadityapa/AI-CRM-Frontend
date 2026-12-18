import { describe, expect, it } from "vitest";
import { parseRangeParam, pickOfRange, quickRange, rangeDays, rangeParam, rangeProblem, shiftRange } from "./controlTower";

describe("Date wise — the dashboards' From – To range (18 Dec 2026)", () => {
  it("round-trips through the server's month parameter", () => {
    const r = { from: "2026-06-10", to: "2026-08-20" };
    expect(rangeParam(r)).toBe("2026-06-10:2026-08-20");
    expect(parseRangeParam("2026-06-10:2026-08-20")).toEqual(r);
    expect(parseRangeParam("2026-09")).toBeNull();
    expect(parseRangeParam("2026-08-20:2026-06-10")).toBeNull();
    expect(parseRangeParam(null)).toBeNull();
  });

  it("counts both ends and steps by its own length", () => {
    const r = { from: "2026-12-01", to: "2026-12-10" };
    expect(rangeDays(r)).toBe(10);
    expect(shiftRange(r, -1)).toEqual({ from: "2026-11-21", to: "2026-11-30" });
    expect(shiftRange(r, 1)).toEqual({ from: "2026-12-11", to: "2026-12-20" });
    expect(rangeDays({ from: "2026-12-18", to: "2026-12-18" })).toBe(1);
  });

  it("refuses a backwards or over-long range in words", () => {
    expect(rangeProblem({ from: "2026-12-10", to: "2026-12-01" })).toMatch(/before/);
    expect(rangeProblem({ from: "2020-01-01", to: "2026-12-01" })).toMatch(/three years/);
    expect(rangeProblem({ from: "", to: "2026-12-01" })).toMatch(/both/);
    expect(rangeProblem({ from: "2026-12-01", to: "2026-12-18" })).toBeNull();
  });

  it("quick picks follow the calendar and the Indian financial year", () => {
    const today = "2026-12-18";
    expect(quickRange("today", today)).toEqual({ from: today, to: today });
    expect(quickRange("yesterday", today)).toEqual({ from: "2026-12-17", to: "2026-12-17" });
    expect(quickRange("last7", today)).toEqual({ from: "2026-12-12", to: today });
    expect(quickRange("month", today)).toEqual({ from: "2026-12-01", to: today });
    expect(quickRange("last_month", today)).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(quickRange("quarter", today)).toEqual({ from: "2026-10-01", to: today });      // Q3 = Oct–Dec
    expect(quickRange("fy", today)).toEqual({ from: "2026-04-01", to: today });
    expect(quickRange("quarter", "2027-02-10")).toEqual({ from: "2027-01-01", to: "2027-02-10" });
    expect(quickRange("fy", "2027-02-10")).toEqual({ from: "2026-04-01", to: "2027-02-10" });
    expect(quickRange("last_month", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(pickOfRange({ from: "2026-12-01", to: today }, today)).toBe("month");
    expect(pickOfRange({ from: "2026-12-02", to: today }, today)).toBeNull();
  });
});
