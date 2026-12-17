import type { Habit } from "./habits";
import { currentStreak, bestStreak, isDue } from "./streaks";
import { currentWeeklyStreak, bestWeeklyStreak } from "./weeklyStreaks";

const FREEZE_REFILL_DAYS = 30;
const FREEZE_REFILL_WEEKS = 4;

export function habitIsDue(habit: Pick<Habit, "targetType" | "schedule">, dayKey: string): boolean {
  if (habit.targetType === "weekly") return true;
  return isDue(dayKey, habit.schedule);
}

export function habitStreakUnit(habit: Pick<Habit, "targetType">): "day" | "week" {
  return habit.targetType === "weekly" ? "week" : "day";
}

export function habitCurrentStreak(
  habit: Pick<Habit, "targetType" | "weeklyTarget" | "schedule" | "freezesAllowed">,
  completedKeys: string[],
  today: string
): number {
  if (habit.targetType === "weekly") {
    return currentWeeklyStreak(completedKeys, today, habit.weeklyTarget ?? 3, habit.freezesAllowed, FREEZE_REFILL_WEEKS);
  }
  return currentStreak(completedKeys, today, habit.schedule, habit.freezesAllowed, FREEZE_REFILL_DAYS);
}

export function habitBestStreak(
  habit: Pick<Habit, "targetType" | "weeklyTarget" | "schedule">,
  completedKeys: string[]
): number {
  if (habit.targetType === "weekly") {
    return bestWeeklyStreak(completedKeys, habit.weeklyTarget ?? 3);
  }
  return bestStreak(completedKeys, habit.schedule);
}
