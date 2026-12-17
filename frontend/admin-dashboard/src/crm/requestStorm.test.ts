import { describe, expect, it } from "vitest";
import { STORM_LIMIT, STORM_WINDOW_MS, isRequestStorm } from "./api";

describe("isRequestStorm", () => {
  it("lets ordinary traffic through and stops a loop of the same URL", () => {
    const log = new Map<string, number[]>();
    for (let i = 0; i < STORM_LIMIT; i++) expect(isRequestStorm("/api/x", 1000 + i, log)).toBe(false);
    expect(isRequestStorm("/api/x", 1000 + STORM_LIMIT, log)).toBe(true);
    expect(isRequestStorm("/api/y", 1000, log)).toBe(false);
  });
  it("forgets requests older than the window", () => {
    const log = new Map<string, number[]>();
    for (let i = 0; i < STORM_LIMIT; i++) isRequestStorm("/api/x", i, log);
    expect(isRequestStorm("/api/x", STORM_WINDOW_MS + STORM_LIMIT, log)).toBe(false);
  });
});
