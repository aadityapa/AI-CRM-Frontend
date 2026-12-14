import { describe, expect, it } from "vitest";
import { applyCheck, canCancel, daysByMonth, isAbsence, leaveLabel, type LeaveCard } from "./leaveModel";
import { policyProblem, TRAINEE_TEMPLATE } from "./LeaveDeskHr";
import { checkinProblem } from "../../components/workspace/ReadinessMentor";

const card = (over: Partial<LeaveCard> = {}): LeaveCard => ({
  leave_type_id: 1, name: "Leave", unlimited: false, is_paid: true, allow_half_day: true, credit_frequency: "monthly",
  credit_amount: 1, max_per_month: 1, year_end: "lapse", carry_max: null, accrued: 3, carried: 0, taken: 0, pending: 0,
  available: 3, this_month: 0, ...over,
} as LeaveCard);

describe("company leave (11 Dec 2026)", () => {
  it("counts working days by month, a half day as 0.5", () => {
    // Fri 30 Jan 2026 → Tue 3 Feb 2026: Fri + Mon + Tue (weekend skipped)
    expect(daysByMonth("2026-01-30", "2026-02-03", "Multi_Day")).toEqual({ "2026-01": 1, "2026-02": 2 });
    expect(daysByMonth("2026-02-03", null, "Half_Day")).toEqual({ "2026-02": 0.5 });
    expect(daysByMonth("2026-02-07", null, "Full_Day")).toEqual({}); // a Saturday
  });

  it("keeps a trainee to 1 Leave a month, Unapproved Absence to no limit", () => {
    expect(applyCheck(card(), { "2026-02": 2 }, "2026-02").problem).toMatch(/limited to 1 day a month/);
    expect(applyCheck(card({ this_month: 1 }), { "2026-02": 1 }, "2026-02").problem).toMatch(/already/);
    expect(applyCheck(card(), { "2026-02": 1 }, "2026-02")).toEqual({ problem: null, after: 2 });
    const extra = card({ name: "Unapproved Absence", unlimited: true, max_per_month: null, available: null });
    expect(applyCheck(extra, { "2026-02": 5 }, "2026-02").problem).toBeNull();
  });

  it("lets the employee withdraw a pending request but not a past one", () => {
    expect(canCancel({ status: "Pending", from_date: "2026-01-01" }, "2026-02-01")).toBe(true);
    expect(canCancel({ status: "Approved", from_date: "2026-01-01" }, "2026-02-01")).toBe(false);
  });

  it("checks a policy the way the server does", () => {
    expect(policyProblem(TRAINEE_TEMPLATE())).toBeNull();
    expect(policyProblem({ ...TRAINEE_TEMPLATE(), name: " " })).toMatch(/Name/);
    expect(policyProblem({ ...TRAINEE_TEMPLATE(), targets: [] })).toMatch(/who the policy/);
  });

  it("needs a rating and a line for a mentor check-in", () => {
    expect(checkinProblem(0, "good week", "")).toMatch(/rating/);
    expect(checkinProblem(4, "ok", "")).toMatch(/line/);
    expect(checkinProblem(4, "Finished the CAN module", "")).toBeNull();
  });

  it("shows the old Additional Leaves name as Unapproved Absence", () => {
    expect(leaveLabel("Additional Leaves")).toBe("Unapproved Absence");
    expect(leaveLabel("Leave")).toBe("Leave");
    expect(isAbsence("unapproved absence")).toBe(true);
    expect(isAbsence("Sick Leave")).toBe(false);
  });
});
