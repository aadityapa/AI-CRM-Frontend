import { describe, expect, it } from "vitest";
import {
  agoText, courseSummaries, dueText, flagsOf, learnersCsv, sortLearners, type LearnerRow,
} from "./learnerModel";
import { moduleFill } from "./LearnerCards";

const NOW = new Date("2026-12-10T12:00:00");

function row(p: Partial<LearnerRow> & { name: string }): LearnerRow {
  return {
    employee_id: Math.floor(Math.random() * 1e6), employee_code: null, designation: null, state: "in_progress",
    percent: 40, active: 1, completed: 0, overdue: false, courses: [],
    tests: { taken: 0, passed: 0, not_passed: 0, average: null, best: null, recent: [] },
    last_activity: "2026-12-09T10:00:00", ...p,
  };
}

const mod = (position: number, status: string, files_done: number, files_total: number) => ({
  module_id: position, position, title: `Module ${position}`, status, label: null, minutes: null, due_date: null,
  overdue: false, done_at: null, opened_at: null, files_done, files_total, final_test: false, final_required: false,
  final_waiting: false, attempts: 0, last_score: null, best_score: null, passed: null, current_file: null,
  last_activity: null, files: [],
});

describe("training overview model", () => {
  it("names how long ago and how far to the due date", () => {
    expect(agoText("2026-12-10T08:00:00", NOW)).toBe("today");
    expect(agoText("2026-12-09T08:00:00", NOW)).toBe("yesterday");
    expect(agoText("2026-12-01T08:00:00", NOW)).toBe("9 days ago");
    expect(dueText("2026-12-14", NOW)).toBe("Due in 4 days");
    expect(dueText("2026-12-07", NOW)).toBe("3 days late");
  });

  it("flags waiting, low scores and idle people", () => {
    const r = row({ name: "A", last_activity: "2026-11-20T10:00:00",
      tests: { taken: 2, passed: 0, not_passed: 2, average: 40, best: 45, recent: [] },
      courses: [{ id: 1, course_id: 1, title: "Android", status: "Active", percent: 30, done: 1, total: 3,
        files_done: 2, files_total: 9, due_date: null, overdue: false, average_score: 40, current_module: "M2",
        current_step: "DAY2.mp4", waiting_test: true, completed_at: null }] });
    expect(flagsOf(r, NOW)).toEqual(["waiting", "low_score", "idle"]);
    expect(flagsOf(row({ name: "B" }), NOW)).toEqual([]);
  });

  it("sorts, sums up courses module by module, and exports", () => {
    const course = (status: string, mods: ReturnType<typeof mod>[], percent: number) => ({
      id: Math.random(), course_id: 7, title: "Android", status, percent, done: 0, total: mods.length, files_done: 0,
      files_total: 0, due_date: null, overdue: false, average_score: null, current_module: null, current_step: null,
      waiting_test: false, completed_at: null, modules: mods as never,
    });
    const a = row({ name: "Asha", percent: 80, courses: [course("Active", [mod(1, "done", 3, 3), mod(2, "open", 1, 4)], 80)] });
    const b = row({ name: "Bala", percent: 10, courses: [course("Active", [mod(1, "open", 0, 3), mod(2, "locked", 0, 4)], 10)] });
    expect(sortLearners([a, b], "progress_low", NOW).map((x) => x.name)).toEqual(["Bala", "Asha"]);
    const [s] = courseSummaries([a, b]);
    expect(s.people).toBe(2);
    expect(s.modules[0]).toMatchObject({ done: 1, here: 1, ahead: 0, here_names: ["Bala"] });
    expect(s.modules[1]).toMatchObject({ done: 0, here: 1, ahead: 1 });
    expect(learnersCsv([a]).split("\n")[1]).toContain("Asha");
    expect(moduleFill(mod(2, "open", 1, 4) as never)).toBeCloseTo(0.25);
  });
});
