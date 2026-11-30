import { describe, expect, it } from "vitest";

import { changeCount, DOWNLOADS, fileProblem, type BulkResult } from "./EmployeeBulkUpload";

const file = (name: string, size = 1000) => ({ name, size }) as File;

describe("employee bulk upload (30 Nov 2026)", () => {
  it("accepts only an .xlsx up to 10 MB", () => {
    expect(fileProblem(null)).toMatch(/Choose/);
    expect(fileProblem(file("employees.csv"))).toMatch(/xlsx/);
    expect(fileProblem(file("employees.XLSX"))).toBeNull();
    expect(fileProblem(file("big.xlsx", 11 * 1024 * 1024))).toMatch(/10 MB/);
  });

  it("offers the missing-details sheet first and counts what a save changes", () => {
    expect(DOWNLOADS[0].url).toContain("missing_only=true");
    const r = { updated: [{ row: 3, label: "A", fields: ["PAN"] }], created: [{ row: 4, label: "B", fields: [] }] } as unknown as BulkResult;
    expect(changeCount(r)).toBe(2);
    expect(changeCount(null)).toBe(0);
  });
});
