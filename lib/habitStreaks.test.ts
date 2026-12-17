import { describe, expect, it } from "vitest";
import { habitIsDue, habitStreakUnit, habitCurrentStreak, habitBestStreak } from "@/lib/habitStreaks";

describe("habitIsDue", () => {
  it("defers to the weekday schedule for a scheduled habit", () => {
    expect(habitIsDue({ targetType: "schedule", schedule: [1, 3, 5] }, "2026-12-15")).toBe(false); // Tue
    expect(habitIsDue({ targetType: "schedule", schedule: [1, 3, 5] }, "2026-12-16")).toBe(true); // Wed
  });

  it("is always true for a weekly-target habit", () => {
    expect(habitIsDue({ targetType: "weekly", schedule: [] }, "2026-12-15")).toBe(true);
  });
});

describe("habitStreakUnit", () => {
  it("is day for schedule habits and week for weekly habits", () => {
    expect(habitStreakUnit({ targetType: "schedule" })).toBe("day");
    expect(habitStreakUnit({ targetType: "weekly" })).toBe("week");
  });
});

describe("habitCurrentStreak and habitBestStreak", () => {
  it("routes a scheduled habit to the daily streak functions", () => {
    const done = ["2026-12-13", "2026-12-14", "2026-12-15"];
    const habit = { targetType: "schedule" as const, schedule: [0, 1, 2, 3, 4, 5, 6], freezesAllowed: 0, weeklyTarget: undefined };
    expect(habitCurrentStreak(habit, done, "2026-12-15")).toBe(3);
    expect(habitBestStreak(habit, done)).toBe(3);
  });

  it("routes a weekly habit to the weekly streak functions, defaulting a missing weeklyTarget to 3", () => {
    const done = ["2026-12-14", "2026-12-15", "2026-12-16"]; // 3 days in the week of 2026-12-13
    const habit = { targetType: "weekly" as const, schedule: [], freezesAllowed: 0, weeklyTarget: undefined };
    expect(habitCurrentStreak(habit, done, "2026-12-17")).toBe(1);
    expect(habitBestStreak(habit, done)).toBe(1);
  });
});
