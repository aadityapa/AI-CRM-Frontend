import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { courseLine, ModuleViewer, MyLearning, nextWords, startIndex, unanswered, type Assignment } from "./LearningParts";
import { moduleTestWords, questionProblem, testWords } from "../../pages/TrainingLibrary";

vi.mock("../../api", () => ({
  crmGet: vi.fn(async () => ({ data: [ASSIGNMENT], meta: {} })),
  crmPost: vi.fn(async (url: string) => (url.endsWith("/open") ? { data: CAN } : { data: {} })),
  crmDelete: vi.fn(), crmPut: vi.fn(), crmUpload: vi.fn(),
}));

const vid = (key: string, name: string, status: "locked" | "open" | "done") => ({
  key, name, size: 1, mime: "video/mp4", kind: "video", source: "onedrive", status, has_test: true, questions: 5,
  label: status, ...(status !== "locked" ? { url: `/f/${key}` } : {}),
});
const CAN = {
  id: 9, module_id: 9, position: 1, title: "CAN", description: null, minutes: null, status: "open", due_date: null,
  overdue: false, opened_at: null, done_at: null, attempts: 0, best_score: null, last_score: null, passed: null,
  has_test: true, final_test: false, final_ready: false, questions: 0, pass_mark: null, file_count: 3,
  files_total: 3, files_done: 1, label: "1 of 3 files done",
  files: [vid("a", "CAN DAY1.mp4", "done"), vid("b", "CAN DAY2.mp4", "open"), vid("c", "CAN DAY3.mp4", "locked")],
};

const mod = (id: number, status: "locked" | "open" | "done", title: string) => ({
  id, module_id: id, position: id, title, description: null, minutes: null, status, due_date: null, overdue: false,
  opened_at: null, done_at: null, attempts: 0, best_score: null, last_score: null, passed: null, has_test: true,
  questions: 10, pass_mark: 60, file_count: 2, label: status === "locked" ? "Locked" : "Ready to start",
});
const ASSIGNMENT: Assignment = {
  id: 1, course_id: 1, title: "Embedded C", status: "Active", due_date: null, overdue: false, note: null,
  require_pass: false, assigned_by_name: "Riya", assigned_as: "rmg", created_at: null, completed_at: null,
  modules: [mod(1, "open", "Basics"), mod(2, "locked", "Pointers")], done: 0, total: 2, percent: 0,
  average_score: null, current: null,
};

describe("training helpers", () => {
  it("words the progress and counts empty answers", () => {
    expect(courseLine({ done: 1, total: 3, status: "Active" })).toBe("1 of 3 modules done");
    expect(courseLine({ done: 3, total: 3, status: "Completed" })).toBe("All 3 modules done");
    const qs = [{ id: "a", q: "x", options: [] }, { id: "b", q: "y", options: [] }];
    expect(unanswered(qs, { a: 0 })).toBe(1);
  });

  it("checks a question the way the server does", () => {
    expect(questionProblem({ q: "What?", options: ["a", "b"], correct: 0 }, 0)).toBeNull();
    expect(questionProblem({ q: "What?", options: ["a", "a"], correct: 0 }, 1)).toMatch(/same option/);
    expect(questionProblem({ q: "What?", options: ["a", "b", ""], correct: 2 }, 0)).toMatch(/right answer/);
    expect(testWords(null).text).toBe("No test yet");
    expect(testWords({ id: 1, status: "approved", questions: 8, pass_mark: 60, drafted_by: "ai", approved_by_name: "R" }).text).toMatch(/Test ready/);
  });

  it("says what opens next and where the viewer starts", () => {
    expect(courseLine({ done: 0, total: 2, status: "Active", files_done: 1, files_total: 6 })).toBe("0 of 2 modules done · 1 of 6 files");
    expect(nextWords({ course_done: false, next_module: null, next_file: "CAN DAY2.mp4" })).toMatch(/CAN DAY2/);
    expect(nextWords({ course_done: false, next_module: "CAN-TP" })).toMatch(/CAN-TP is open/);
    expect(nextWords({ course_done: false, next_module: null, module_test_waiting: true })).toMatch(/being prepared/);
    const f = (status: "locked" | "open" | "done") => ({ key: status, name: status, size: null, mime: null, kind: "video", source: "x", status });
    expect(startIndex([f("done"), f("open"), f("locked")])).toBe(1);
    expect(startIndex([f("done"), f("done")])).toBe(1);
    expect(moduleTestWords({ file_count: 6, file_tests_approved: 6, assessment: null }).text).toMatch(/6\/6/);
    expect(moduleTestWords({ file_count: 6, file_tests_approved: 1, assessment: null, tests_to_approve: 2 }).text).toMatch(/2 to approve/);
  });

  it("opens a module on the file to do now; later files are locked", async () => {
    render(<ModuleViewer row={CAN as never} course="Embedded C" onClose={() => undefined} onChanged={() => undefined} />);
    await waitFor(() => expect(screen.getByRole("button", { name: /Take the test \(5 questions\)/ })).toBeTruthy());
    expect(screen.getByRole("button", { name: /CAN DAY3/ })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: /CAN DAY2/ }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the employee module 1 open and module 2 locked", async () => {
    render(<MyLearning />);
    await waitFor(() => expect(screen.getByText("Embedded C")).toBeTruthy());
    const buttons = screen.getAllByRole("button", { name: /Start/ });
    expect(buttons[0]).toHaveProperty("disabled", false);
    expect(buttons[1]).toHaveProperty("disabled", true);
    expect(screen.getByText("0 of 2 modules done · given by Riya")).toBeTruthy();
  });
});
