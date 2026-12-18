import { describe, expect, it } from "vitest";

import { flowOf, presetRange, isIdle, notesFor, rate, sortRows, sumRows, tint, type ProductivityRow } from "./RecruiterProductivity";

const row = (name: string, p: Partial<ProductivityRow> = {}): ProductivityRow => ({
  user_id: name.length, name, username: `${name}@karnex.in`, is_ta: true, candidates_added: 0, applied: 0, opening_emails: 0,
  sent_for_screening: 0, rmg_shortlisted: 0, interviews_scheduled: 0, submitted_to_sales: 0, to_customer: 0, selected: 0,
  joined: 0, rejected: 0, days_active: 0, per_day_avg: 0, ...p,
});

describe("recruiter productivity — the two views share these (18 Dec 2026)", () => {
  const suhel = row("Suhel", { applied: 243, sent_for_screening: 12, rmg_shortlisted: 6, rejected: 194, days_active: 11 });
  const gargee = row("Gargee J", { applied: 238, sent_for_screening: 53, rmg_shortlisted: 40, joined: 2, rejected: 55, days_active: 12 });
  const test = row("Test TA");

  it("knows who has no work, and works out rates", () => {
    expect(isIdle(test)).toBe(true);
    expect(isIdle(suhel)).toBe(false);
    expect(rate(40, 53)).toBe(75);
    expect(rate(1, 0)).toBeNull();
  });

  it("sums the team and re-derives the pace from the total", () => {
    const t = sumRows([suhel, gargee], 14);
    expect(t.applied).toBe(481);
    expect(t.per_day_avg).toBe(34.36);
    const flow = flowOf(t, (k) => k);
    expect(flow[0]).toMatchObject({ key: "applied", value: 481, width: 100, ofApplied: 100 });
    expect(flow[1].ofApplied).toBe(14);
  });

  it("sorts by a figure high to low, by name A to Z", () => {
    expect(sortRows([suhel, gargee], "rmg_shortlisted", "desc")[0].name).toBe("Gargee J");
    expect(sortRows([suhel, gargee], "name", "asc")[0].name).toBe("Gargee J");
  });

  it("writes the points worth a look", () => {
    const notes = notesFor([suhel, gargee], [test]).map((n) => n.text).join(" | ");
    expect(notes).toMatch(/Suhel applied the most/);
    expect(notes).toMatch(/Gargee J has the best RMG shortlist rate: 40 of 53 sent \(75%\)/);
    expect(notes).toMatch(/Suhel applied 243 but sent only 12 to RMG/);
    expect(notes).toMatch(/Suhel: 194 rejected \/ withdrawn against 243 applied \(80%\)/);
    expect(notes).toMatch(/No work recorded for Test TA/);
  });
});

describe("period presets", () => {
  it("Today and Yesterday are one-day windows (yesterday crosses the month)", () => {
    expect(presetRange("today", new Date(2026, 11, 18))).toEqual({ from: "2026-12-18", to: "2026-12-18" });
    expect(presetRange("yesterday", new Date(2026, 11, 1))).toEqual({ from: "2026-11-30", to: "2026-11-30" });
  });
});

describe("tint", () => {
  it("turns a hex colour into an rgba with the alpha clamped", () => {
    expect(tint("#0ea5e9", 0.3)).toBe("rgba(14,165,233,0.3)");
    expect(tint("#fff", 2)).toBe("rgba(255,255,255,1)");
  });
});
