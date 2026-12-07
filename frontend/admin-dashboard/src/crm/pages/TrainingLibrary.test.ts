import { describe, expect, it } from "vitest";
import { groupBySource, moduleTestWords } from "./TrainingLibrary";

describe("module test (6 Dec 2026)", () => {
  it("groups the module-test questions by the file they come from", () => {
    const q = (src: string) => ({ q: "x?", options: ["a", "b"], correct: 0, src });
    expect(groupBySource([q("DAY1.mp4"), q("DAY1.mp4"), q("DAY2.mp4")])).toEqual([
      { name: "DAY1.mp4", count: 2 }, { name: "DAY2.mp4", count: 1 }]);
    expect(groupBySource([{ q: "x?", options: ["a", "b"], correct: 0 }])).toEqual([]);
  });

  it("says when a multi-file module still needs its module test", () => {
    const base = { file_count: 3, file_tests_approved: 3, tests_to_approve: 0, module_test_required: true };
    expect(moduleTestWords({ ...base, assessment: null }).text).toMatch(/module test to write/);
    expect(moduleTestWords({ ...base, assessment: { id: 1, status: "draft", questions: 15, pass_mark: 60, drafted_by: "ai", approved_by_name: null } }).text)
      .toMatch(/module test to approve/);
    expect(moduleTestWords({ ...base, assessment: { id: 1, status: "approved", questions: 15, pass_mark: 60, drafted_by: "ai", approved_by_name: "R" } }).text)
      .toMatch(/\+ module test/);
  });
});
