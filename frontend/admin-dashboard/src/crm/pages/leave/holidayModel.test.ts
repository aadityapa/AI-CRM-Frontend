import { describe, expect, it } from "vitest";
import { awayText, draftProblem, filterHolidays, groupByMonth, monthWeeks, nextHoliday, EMPTY_FILTER, type Holiday } from "./holidayModel";

const h = (id: number, date: string, name: string, extra: Partial<Holiday> = {}): Holiday => ({
  id, date, year: 2027, name, kind: "National", optional: false, locations: [], note: null, weekday: "", past: false,
  days_away: 10, long_weekend: false, mine: true, ...extra,
});

describe("holiday calendar", () => {
  it("groups by month in date order and finds the next one", () => {
    const list = [h(2, "2027-03-22", "Holi", { optional: true }), h(1, "2027-01-26", "Republic Day", { past: true }),
      h(3, "2027-03-22", "Gudi Padwa")];
    expect(groupByMonth(list).map((g) => [g.label, g.items.length])).toEqual([["January", 1], ["March", 2]]);
    expect(nextHoliday(list)?.name).toBe("Gudi Padwa");            // mandatory before optional on the same day
  });
  it("filters by kind, optional, office and search", () => {
    const list = [h(1, "2027-01-26", "Republic Day"), h(2, "2027-05-01", "Maharashtra Day", { kind: "Regional", locations: ["Pune"] }),
      h(3, "2027-03-22", "Holi", { optional: true, kind: "Festival" })];
    expect(filterHolidays(list, { ...EMPTY_FILTER, kind: "optional" }).map((x) => x.id)).toEqual([3]);
    expect(filterHolidays(list, { ...EMPTY_FILTER, kind: "Festival" })).toEqual([]);
    expect(filterHolidays(list, { ...EMPTY_FILTER, office: "Bangalore" }).map((x) => x.id)).toEqual([1, 3]);
    expect(filterHolidays(list, { ...EMPTY_FILTER, q: "maha" }).map((x) => x.id)).toEqual([2]);
  });
  it("words, weeks and the draft rule", () => {
    expect([awayText(-1), awayText(0), awayText(1), awayText(5), awayText(21)]).toEqual(["Passed", "Today", "Tomorrow", "in 5 days", "in 3 weeks"]);
    const feb = monthWeeks(2027, 1);                                  // 1 Feb 2027 is a Monday
    expect(feb[0][0]).toBe(1);
    expect(feb.flat().filter(Boolean).length).toBe(28);
    expect(draftProblem({ date: "2027-05-01", name: "Maharashtra Day", kind: "Regional", optional: false, locations: [], note: "" }))
      .toMatch(/offices/);
  });
});
