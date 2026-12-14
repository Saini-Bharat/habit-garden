import { describe, expect, it } from "vitest";
import { currentStreak, bestStreak } from "@/lib/streaks";

describe("streaks", () => {
  it("counts a current streak ending today", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15")).toBe(3);
  });

  it("does not break today's streak when today is not yet logged", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14"], "2026-12-15")).toBe(2);
  });

  it("returns 0 when the last completed day is older than yesterday", () => {
    expect(currentStreak(["2026-12-10"], "2026-12-15")).toBe(0);
  });

  it("ignores duplicate keys", () => {
    expect(currentStreak(["2026-12-15", "2026-12-15", "2026-12-14"], "2026-12-15")).toBe(2);
  });

  it("finds the best streak across gaps", () => {
    expect(bestStreak(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"])).toBe(3);
  });

  it("returns 0 for no data", () => {
    expect(bestStreak([])).toBe(0);
    expect(currentStreak([], "2026-12-15")).toBe(0);
  });
});
