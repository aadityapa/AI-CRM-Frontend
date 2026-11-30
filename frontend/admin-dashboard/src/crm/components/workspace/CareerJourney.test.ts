import { describe, expect, it } from "vitest";

import { buildJourney, experienceYears, groupByYear, historyStrength, skillCounts } from "./CareerJourney";
import { standingOf, type TimelineItem } from "../bench/BenchParts";
import type { CareerEntry } from "./EmployeeHistory";

const entry = (o: Partial<CareerEntry>): CareerEntry => ({
  id: 1, employee_id: 9, kind: "project", kind_label: "Project", title: "Harman_Project", organisation: "Harman",
  role: "Embedded Developer", location: "Pune", start_date: "2021-04-01", end_date: "2025-12-31", is_current: false,
  description: null, skills: ["Embedded", "C", "Autosar"], added_by_name: "Avinash", updated_by_name: null,
  created_at: null, updated_at: null, ...o,
});

describe("career journey (28 Nov 2026)", () => {
  it("merges the server timeline with the person's other entries, newest first", () => {
    const timeline: TimelineItem[] = [
      { kind: "bench", start: "2026-01-01", end: null, days: 332 },
      { kind: "own_project", start: "2021-04-01", end: "2025-12-31", days: 1736, entry_id: 1, project: "Harman_Project", customer: "Harman" },
    ];
    const entries = [entry({}), entry({ id: 2, kind: "education", kind_label: "Education", title: "B.E.", start_date: "2014-06-01", end_date: "2018-05-31", skills: [] })];
    const j = buildJourney(timeline, entries);
    expect(j.map((i) => i.kind)).toEqual(["bench", "project", "education"]);
    expect(j[1].entry?.id).toBe(1);               // editable from the journey
    expect(groupByYear(j).map((g) => g.year)).toEqual(["Now", "2025", "2018"]);
  });

  it("scores the profile and names the next thing to add", () => {
    expect(historyStrength([]).percent).toBe(0);
    const s = historyStrength([entry({})]);
    expect(s.percent).toBe(40);                   // project + skills, no description
    expect(s.checks.find((c) => !c.done)?.label).toBe("Describe what you did on Harman_Project");
    expect(skillCounts([entry({}), entry({ id: 3, skills: ["c", "CANoe"] })])[0]).toEqual({ name: "C", count: 2 });
    expect(experienceYears([entry({})], "2021-04-19", "2026-04-01")).toBe(5);
  });

  it("reads a self-recorded running project as on a project, else the bench", () => {
    const base = { status: "Bench" as const, current: [], bench_days: null, bench_since: null, last_project: null };
    expect(standingOf({ ...base, own_current: [{ entry_id: 1, project: "Bosch ADAS", customer: "Bosch", since: "2026-01-05", until: null }] }).kind).toBe("own");
    const b = standingOf({ ...base, bench_days: 332, bench_since: "2026-01-01", own_last_project: { entry_id: 1, project: "Harman_Project", customer: null, ended: "2025-12-31" } });
    expect(b.kind).toBe("bench"); expect(b.value).toBe("11 months"); expect(b.sub).toContain("last on Harman_Project");
  });
});
