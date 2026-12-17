import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/date";
import { buildYearlyReview } from "@/lib/yearlyReview";
import type { HabitStat } from "@/lib/stats";

function stat(overrides: Partial<HabitStat>): HabitStat {
  return {
    habitId: "h",
    name: "Habit",
    schedule: [0, 1, 2, 3, 4, 5, 6],
    targetType: "schedule",
    totalCompleted: 0,
    current: 0,
    best: 0,
    completedKeys: [],
    ...overrides,
  };
}

describe("buildYearlyReview", () => {
  it("filters completions to the calendar year, Jan 1 and Dec 31 inclusive", () => {
    const stats = [
      stat({
        habitId: "a",
        name: "A",
        best: 5,
        completedKeys: ["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02", "2026-12-31", "2027-01-01"],
      }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.habits[0].totalThisYear).toBe(3);
    expect(review.habits[0].bestStreakThisYear).toBe(2);
  });

  it("picks the longest streak by day-equivalent but displays the native unit and number", () => {
    const dailyDays = Array.from({ length: 50 }, (_, i) => addDays("2026-03-01", i));
    const sunday = "2026-02-01";
    const weeklyDays: string[] = [];
    for (let w = 0; w < 10; w++) {
      weeklyDays.push(addDays(sunday, w * 7));
      weeklyDays.push(addDays(sunday, w * 7 + 1));
    }
    const stats = [
      stat({ habitId: "a", name: "Daily50", best: 50, completedKeys: dailyDays }),
      stat({
        habitId: "b",
        name: "Weekly10",
        best: 10,
        targetType: "weekly",
        weeklyTarget: 2,
        schedule: [],
        completedKeys: weeklyDays,
      }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.totalDaysThisYear).toBe(70);
    expect(review.longestStreak).toEqual({ value: 10, unit: "week", habitName: "Weekly10" });
    expect(review.topHabit).toEqual({ habitId: "a", name: "Daily50", emoji: undefined, totalThisYear: 50 });
  });

  it("returns null longestStreak and topHabit, and zero totals, for no data", () => {
    const review = buildYearlyReview([], 2026);
    expect(review).toEqual({
      year: 2026,
      totalDaysThisYear: 0,
      longestStreak: null,
      topHabit: null,
      habits: [],
    });
  });

  it("breaks a tie for top habit by picking the first one encountered", () => {
    const stats = [
      stat({ habitId: "a", name: "First", best: 2, completedKeys: ["2026-01-01", "2026-01-02"] }),
      stat({ habitId: "b", name: "Second", best: 2, completedKeys: ["2026-02-01", "2026-02-02"] }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.topHabit?.habitId).toBe("a");
  });
});
