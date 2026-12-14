import { describe, expect, it } from "vitest";
import { boardColumns, heatLevel, heatmapWeeks, longWeekend, monthGrid, radarPoints, scorePath } from "./extras";
import type { Task } from "../../components/bench/BenchParts";

const task = (id: number, status: Task["status"], due: string | null = null) => ({
  id, employee_id: 1, title: `T${id}`, details: null, priority: "Medium", due_date: due, status, progress_note: null,
  assigned_by_name: null, updated_by_name: null, created_at: null, updated_at: null, done_at: null, overdue: false,
}) as Task;

describe("employee extras", () => {
  it("heat levels and the 14-week grid end on today's week", () => {
    expect(heatLevel(null, false)).toBe(0);
    expect(heatLevel(2, true)).toBe(1);
    expect(heatLevel(9, true)).toBe(4);
    const w = heatmapWeeks([{ date: "2026-12-11", hours: 8 }], "2026-12-11", 14);
    expect(w).toHaveLength(14);
    const last = w[13]!;
    expect(last[0]!.date).toBe("2026-12-07"); // Monday
    expect(last[4]!.level).toBe(4);
    expect(last[5]!.future).toBe(true);
  });
  it("board columns leave cancelled tasks out", () => {
    const c = boardColumns([task(1, "Open", "2026-12-20"), task(2, "Open", "2026-12-12"), task(3, "In_Progress"), task(4, "Done"), task(5, "Cancelled")]);
    expect(c.todo.map((t) => t.id)).toEqual([2, 1]);
    expect(c.doing).toHaveLength(1);
    expect(c.done).toHaveLength(1);
  });
  it("month grid starts on Monday and marks holidays", () => {
    const g = monthGrid(2026, 11, "2026-12-11", [{ date: "2026-12-25", name: "Christmas" }], new Set(["2026-12-24"]));
    expect(g[0]!.date).toBe("2026-11-30");
    expect(g.find((c) => c.date === "2026-12-25")!.holiday).toBe("Christmas");
    expect(g.find((c) => c.date === "2026-12-24")!.leave).toBe(true);
  });
  it("a Friday holiday suggests the Thursday", () => {
    const t = longWeekend([{ date: "2026-12-25", name: "Christmas" }], "2026-12-11");
    expect(t?.take).toBe("2026-12-24");
    expect(t?.from).toBe("2026-12-24");
    expect(t?.to).toBe("2026-12-27");
    expect(longWeekend([{ date: "2026-12-23", name: "Wed" }], "2026-12-11")).toBeNull();
  });
  it("radar and area paths", () => {
    const p = radarPoints([100, 50, 0], 100, 100, 50);
    expect(p[0]).toEqual({ x: 100, y: 50 });
    expect(p[2]).toEqual({ x: 100, y: 100 });
    const s = scorePath([0, 100], 100, 100, 0);
    expect(s.line).toBe("M0,100 L100,0");
  });
});
