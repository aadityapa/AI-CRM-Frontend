import { describe, expect, it } from "vitest";
import { appStep, firstName, karnexLine, scoreBand, topicAverages, topicOf } from "./parts";
import type { InterviewRow } from "../../components/workspace/EmployeePortal";

const iv = (title: string, overall: number | null, extra: Partial<InterviewRow> = {}): InterviewRow => ({
  kind: "platform", id: title + overall, kind_label: "AI interview", title, status: "completed", voided: false,
  when: "2026-12-01", overall, technical: null, communication: null, has_report: true, ...extra,
} as InterviewRow);

describe("employee parts", () => {
  it("bands scores green / amber / red", () => {
    expect(scoreBand(84.7)).toBe("strong");
    expect(scoreBand(60.9)).toBe("good");
    expect(scoreBand(57.5)).toBe("weak");
    expect(scoreBand(null)).toBe("none");
  });

  it("averages by topic and leaves out unscored or voided interviews", () => {
    const rows = [iv("CANTP", 84), iv("CANTP", 80), iv("Linux · Internal", 57.5), iv("AUTOSAR", null),
      iv("UDS", 90, { voided: true })];
    expect(topicOf("Linux · Internal")).toBe("Linux");
    const t = topicAverages(rows);
    expect(t.map((x) => x.topic)).toEqual(["CANTP", "Linux"]);
    expect(t[0]!.avg).toBe(82);
    expect(t[0]!.n).toBe(2);
  });

  it("places an application on the five steps", () => {
    expect(appStep("Sourcing", "in_progress")).toBe(1);
    expect(appStep("Technical Screening", "in_progress")).toBe(2);
    expect(appStep("Technical Interview", "in_progress")).toBe(3);
    expect(appStep("Customer Interviewing", "in_progress")).toBe(4);
    expect(appStep("HR Screening", "in_progress")).toBe(5);
    expect(appStep("Customer Screening", "closed")).toBe(5);
  });

  it("names the trainee start and the full-time date", () => {
    expect(firstName("Bini Viswanath")).toBe("Bini");
    expect(karnexLine({ karnex_start: "2026-01-01", trainee_joined_date: "2026-01-01", date_of_joining: "2026-07-27" }))
      .toMatch(/^with Karnex since Jan 2026 \(trainee\) · full-time from /);
    expect(karnexLine({ karnex_start: null, trainee_joined_date: null, date_of_joining: "2025-03-10" }))
      .toBe("with Karnex since Mar 2025");
  });
});
