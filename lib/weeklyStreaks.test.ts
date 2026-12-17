import { describe, expect, it } from "vitest";
import { currentWeeklyStreak, bestWeeklyStreak } from "@/lib/weeklyStreaks";

describe("currentWeeklyStreak", () => {
  it("counts the current week immediately once it hits target, without waiting for the week to end", () => {
    // 2026-12-16 is a Wednesday in the week of 2026-12-13; two days already logged.
    expect(currentWeeklyStreak(["2026-12-14", "2026-12-15"], "2026-12-16", 2)).toBe(1);
  });

  it("treats an in-progress short week as grace, not a break", () => {
    // Current week (2026-12-13) has only 2 of 3 needed; prior week (2026-12-06) has 3.
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-16", 3)).toBe(1);
  });

  it("breaks on a past, fully-elapsed short week with no freeze available", () => {
    // Today is 2026-12-20 (a new week); the prior week (2026-12-13) only has 2 of 3.
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-20", 3)).toBe(0);
  });

  it("a freeze bridges one short week", () => {
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-20", 3, 1)).toBe(1);
  });
});

describe("bestWeeklyStreak", () => {
  it("finds the longest run of weeks hitting target across a gap", () => {
    const done = [
      "2026-11-16", "2026-11-17", // week of 2026-11-15, hit (2)
      "2026-11-23", "2026-11-24", // week of 2026-11-22, hit (2)
      "2026-11-30", // week of 2026-11-29, short (1)
      "2026-12-07", "2026-12-08", // week of 2026-12-06, hit (2)
      "2026-12-14", "2026-12-15", // week of 2026-12-13, hit (2)
      "2026-12-21", "2026-12-22", // week of 2026-12-20, hit (2)
    ];
    expect(bestWeeklyStreak(done, 2)).toBe(3);
  });

  it("returns 0 for no data", () => {
    expect(bestWeeklyStreak([], 2)).toBe(0);
  });
});
