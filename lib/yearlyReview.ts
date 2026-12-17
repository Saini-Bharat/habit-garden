import type { HabitStat } from "./stats";
import { habitBestStreak } from "./habitStreaks";

export type YearlyHabitReview = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  totalThisYear: number;
  bestStreakThisYear: number;
  unit: "day" | "week";
  best: number;
};

export type YearlyReview = {
  year: number;
  totalDaysThisYear: number;
  longestStreak: { value: number; unit: "day" | "week"; habitName: string } | null;
  topHabit: { habitId: string; name: string; emoji?: string; totalThisYear: number } | null;
  habits: YearlyHabitReview[];
};

export function buildYearlyReview(stats: HabitStat[], year: number): YearlyReview {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;

  const habits: YearlyHabitReview[] = stats.map((s) => {
    const keysThisYear = s.completedKeys.filter((k) => k >= start && k <= end);
    const unit: "day" | "week" = s.targetType === "weekly" ? "week" : "day";
    const bestStreakThisYear = habitBestStreak(
      { targetType: s.targetType, weeklyTarget: s.weeklyTarget, schedule: s.schedule },
      keysThisYear
    );
    return {
      habitId: s.habitId,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      totalThisYear: keysThisYear.length,
      bestStreakThisYear,
      unit,
      best: s.best,
    };
  });

  const totalDaysThisYear = habits.reduce((sum, h) => sum + h.totalThisYear, 0);

  let longestStreak: YearlyReview["longestStreak"] = null;
  let longestEquivalent = -1;
  for (const h of habits) {
    const equivalent = h.unit === "week" ? h.bestStreakThisYear * 7 : h.bestStreakThisYear;
    if (h.bestStreakThisYear > 0 && equivalent > longestEquivalent) {
      longestEquivalent = equivalent;
      longestStreak = { value: h.bestStreakThisYear, unit: h.unit, habitName: h.name };
    }
  }

  let topHabit: YearlyReview["topHabit"] = null;
  let topTotal = -1;
  for (const h of habits) {
    if (h.totalThisYear > topTotal) {
      topTotal = h.totalThisYear;
      topHabit = { habitId: h.habitId, name: h.name, emoji: h.emoji, totalThisYear: h.totalThisYear };
    }
  }
  if (topHabit && topHabit.totalThisYear === 0) topHabit = null;

  return { year, totalDaysThisYear, longestStreak, topHabit, habits };
}
