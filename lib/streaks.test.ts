import { describe, expect, it } from "vitest";
import { currentStreak, bestStreak, isDue } from "@/lib/streaks";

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

// Dec 2026 weekdays: 14 Mon,16 Wed,18 Fri,21 Mon,23 Wed,25 Fri (schedule [1,3,5])
describe("schedule + freeze", () => {
  it("isDue respects the schedule, empty = daily", () => {
    expect(isDue("2026-12-15", [1, 3, 5])).toBe(false); // Tue
    expect(isDue("2026-12-16", [1, 3, 5])).toBe(true); // Wed
    expect(isDue("2026-12-15", [])).toBe(true);
  });
  it("current streak counts only scheduled days", () => {
    const done = ["2026-12-25", "2026-12-23", "2026-12-21", "2026-12-18"];
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 0)).toBe(4);
  });
  it("a freeze bridges one missed scheduled day", () => {
    const done = ["2026-12-25", "2026-12-21", "2026-12-18"]; // missed 12-23 (Wed)
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 1)).toBe(3);
  });
  it("breaks once freezes are exhausted", () => {
    const done = ["2026-12-25"]; // missed 23 and 21
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 1)).toBe(1);
  });
  it("best streak over a schedule ignores non-due days and freezes", () => {
    const done = ["2026-12-14", "2026-12-16", "2026-12-18", "2026-12-23"]; // skip 21
    expect(bestStreak(done, [1, 3, 5])).toBe(3);
  });
  it("omitting args reproduces daily behavior", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15")).toBe(3);
    expect(bestStreak(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"])).toBe(3);
  });
});

describe("freeze refill", () => {
  // Daily schedule. Completed: 20,19,18 / missed 17 / completed 16,15,14 / missed 13 / completed 12.
  const done = [
    "2026-12-20", "2026-12-19", "2026-12-18",
    "2026-12-16", "2026-12-15", "2026-12-14",
    "2026-12-12",
  ];

  it("without refill, a second miss breaks the streak once the single freeze is spent", () => {
    expect(currentStreak(done, "2026-12-20", [0, 1, 2, 3, 4, 5, 6], 1)).toBe(6);
  });

  it("with refill, the freeze regenerates after enough successful days and bridges the second miss", () => {
    expect(currentStreak(done, "2026-12-20", [0, 1, 2, 3, 4, 5, 6], 1, 3)).toBe(7);
  });
});
