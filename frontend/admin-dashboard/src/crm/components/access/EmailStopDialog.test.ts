import { describe, expect, it } from "vitest";
import { filterStops, type StopRow } from "./EmailStopDialog";

const rows: StopRow[] = [
  { id: 1, name: "Test TA", email: "test.ta@karnex.in", username: "testta", active: true, stopped: false, looks_test: true },
  { id: 2, name: "Pavan Sanap", email: "pavan@karnex.in", username: "pavan", active: true, stopped: true, looks_test: false },
  { id: 3, name: "Ravi Kumar", email: "ravi@karnex.in", username: "ravi", active: false, stopped: false, looks_test: false },
];

describe("filterStops", () => {
  it("filters by test / stopped / sending", () => {
    expect(filterStops(rows, "test", "").map((r) => r.id)).toEqual([1]);
    expect(filterStops(rows, "stopped", "").map((r) => r.id)).toEqual([2]);
    expect(filterStops(rows, "sending", "").map((r) => r.id)).toEqual([1, 3]);
  });
  it("searches name, email and username with every word", () => {
    expect(filterStops(rows, "all", "ravi karnex").map((r) => r.id)).toEqual([3]);
    expect(filterStops(rows, "all", "nobody")).toEqual([]);
  });
});
