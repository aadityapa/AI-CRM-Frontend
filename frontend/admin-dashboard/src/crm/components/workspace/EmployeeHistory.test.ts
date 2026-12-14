import { describe, expect, it } from "vitest";

import { draftProblem, EMPTY_DRAFT, referralProblem, spanText } from "./EmployeeHistory";
import { filterRoles, jdIsPlaceholder, roleCities, type Role } from "./EmployeePortal";

const role = (over: Partial<Role>): Role => ({
  id: 1, title: "Embedded SW Engineer", jd: "x".repeat(80), skills: [], posted: null,
  fit: { score: null, band: "unknown", matched: [], missing: [] }, applied: null, ...over,
});

describe("open positions — the facts an employee sees (27 Nov 2026)", () => {
  it("knows a JD that says nothing yet", () => {
    expect(jdIsPlaceholder("Imported from Zoho position 270193000000752225")).toBe(true);
    expect(jdIsPlaceholder("Manual Test Engineer (Tuner & Ethernet)", "Manual Test Engineer (Tuner & Ethernet)")).toBe(true);
    expect(jdIsPlaceholder("")).toBe(true);
    expect(jdIsPlaceholder("We are seeking an experienced AUTOSAR engineer to own the BSW integration.")).toBe(false);
  });
  it("lists the cities of the open roles, biggest first, and filters by one", () => {
    const roles = [role({ id: 1, cities: ["Chennai", "Pune"] }), role({ id: 2, cities: ["Pune"] }), role({ id: 3, cities: [] })];
    expect(roleCities(roles)).toEqual([{ city: "Pune", n: 2 }, { city: "Chennai", n: 1 }]);
    expect(filterRoles(roles, "", "all", "chennai").map((r) => r.id)).toEqual([1]);
    expect(filterRoles(roles, "pune", "all").map((r) => r.id)).toEqual([]);         // the search reads the location field
    expect(filterRoles([role({ id: 9, location: "Pune · Maharashtra" })], "pune", "all").map((r) => r.id)).toEqual([9]);
  });
});

describe("my history entries", () => {
  it("says what stops a save, in words", () => {
    expect(draftProblem(EMPTY_DRAFT, "2026-11-27")).toBe("Give it a title (the project or company name).");
    expect(draftProblem({ ...EMPTY_DRAFT, title: "HMI" }, "2026-11-27")).toBe("When did it start?");
    expect(draftProblem({ ...EMPTY_DRAFT, title: "HMI", start_date: "2027-01-01" }, "2026-11-27")).toBe("The start date cannot be in the future.");
    expect(draftProblem({ ...EMPTY_DRAFT, title: "HMI", start_date: "2024-01-01", end_date: "2023-01-01" }, "2026-11-27")).toBe("The end date is before the start date.");
    expect(draftProblem({ ...EMPTY_DRAFT, title: "HMI", start_date: "2024-01-01", is_current: true }, "2026-11-27")).toBeNull();
    expect(draftProblem({ ...EMPTY_DRAFT, kind: "certification", title: "AUTOSAR" }, "2026-11-27")).toBeNull();
  });
  it("prints the span", () => {
    expect(spanText("2022-01-01", "2023-06-30", false)).toBe("Jan 2022 – Jun 2023 · 1 yr 6 mos");
    expect(spanText("2022-01-01", null, true)).toMatch(/^Jan 2022 – Present/);
    expect(spanText("2021-04-01", "2025-12-31", false)).toBe("Apr 2021 – Dec 2025 · 4 yrs 9 mos");
    expect(spanText("2026-01-01", "2026-12-11", false)).toBe("Jan 2026 – Dec 2026 · 11 mos");
    expect(spanText(null, null, false)).toBe("");
  });
});

describe("refer a friend", () => {
  it("needs a name, an email, and a resume when a position is picked", () => {
    expect(referralProblem("R", "r@x.com", null, false)).toBe("Your friend's full name.");
    expect(referralProblem("Ravi", "nope", null, false)).toBe("A valid email for your friend.");
    expect(referralProblem("Ravi", "r@x.com", 12, false)).toBe("Attach their resume to refer them to a position.");
    expect(referralProblem("Ravi", "r@x.com", 12, true)).toBeNull();
    expect(referralProblem("Ravi", "r@x.com", null, false)).toBeNull();
  });
});
