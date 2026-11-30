import { describe, expect, it } from "vitest";

import { isRouteMissing } from "./api";

describe("a route the server does not have (30 Nov 2026)", () => {
  it("is the bare FastAPI 404 only — never a record the server could not find", () => {
    expect(isRouteMissing({ detail: "Not Found" }, 404)).toBe(true);
    expect(isRouteMissing({ detail: "Employee not found" }, 404)).toBe(false);
    expect(isRouteMissing({ success: false, detail: "Not Found" }, 404)).toBe(false);
    expect(isRouteMissing({ detail: "Not Found" }, 403)).toBe(false);
    expect(isRouteMissing("Not Found", 404)).toBe(false);
  });
});
