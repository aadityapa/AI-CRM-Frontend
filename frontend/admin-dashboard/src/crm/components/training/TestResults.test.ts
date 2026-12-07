import { describe, expect, it } from "vitest";
import { EMPTY_RESULT_FILTER, filterResults, groupResults, type TestResult } from "./TestResults";

const t = (id: number, over: Partial<TestResult>): TestResult => ({
  id, assignment_id: 1, course: "Comman", module: "CAN", module_position: 1, kind: "file", test_name: "Day 1.mp4",
  file_key: "k1", submitted_at: "2026-12-05T10:00:00Z", started_at: null, attempt: 1, attempts: 1, correct: 4, total: 5,
  score: 80, passed: true, pass_mark: 60, questions: [{ id: "q1", q: "What is CAN-FD?", options: ["a", "b"], picked: 0, correct: 0, ok: true }],
  ...over,
});

describe("test results", () => {
  const rows = [
    t(3, { attempt: 2, attempts: 2, test_name: "Day 1.mp4" }),
    t(2, { attempt: 1, attempts: 2, passed: false, score: 40 }),
    t(1, { module: "CANoe", module_position: 3, kind: "module", test_name: "Module test — all files" }),
  ];
  it("filters by outcome, latest attempt and words in the questions", () => {
    expect(filterResults(rows, { ...EMPTY_RESULT_FILTER, outcome: "failed" }).map((x) => x.id)).toEqual([2]);
    expect(filterResults(rows, { ...EMPTY_RESULT_FILTER, latest: true }).map((x) => x.id)).toEqual([3, 1]);
    expect(filterResults(rows, { ...EMPTY_RESULT_FILTER, q: "can-fd canoe" }).map((x) => x.id)).toEqual([1]);
  });
  it("groups course → module in module order", () => {
    const g = groupResults(rows);
    expect(g).toHaveLength(1);
    expect(g[0].modules.map((m) => m.title)).toEqual(["CAN", "CANoe"]);
    expect(g[0].modules[0].tests.map((x) => x.id)).toEqual([3, 2]);
  });
});
