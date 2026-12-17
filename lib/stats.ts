import { listHabits } from "./habits";
import { getCompletedKeys } from "./logs";
import { currentStreak, bestStreak } from "./streaks";

export type HabitStat = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  schedule: number[];
  totalCompleted: number;
  current: number;
  best: number;
  completedKeys: string[];
};

export function overallStats(stats: HabitStat[]): {
  habits: number;
  totalCompleted: number;
  bestOverall: number;
} {
  return {
    habits: stats.length,
    totalCompleted: stats.reduce((sum, s) => sum + s.totalCompleted, 0),
    bestOverall: stats.reduce((max, s) => Math.max(max, s.best), 0),
  };
}

export async function habitStats(userId: string, todayKey: string): Promise<HabitStat[]> {
  const habits = await listHabits(userId);
  return Promise.all(
    habits.map(async (h) => {
      const keys = await getCompletedKeys(userId, h._id);
      return {
        habitId: h._id,
        name: h.name,
        emoji: h.emoji,
        color: h.color,
        schedule: h.schedule,
        totalCompleted: keys.length,
        current: currentStreak(keys, todayKey, h.schedule, h.freezesAllowed),
        best: bestStreak(keys, h.schedule),
        completedKeys: keys,
      };
    })
  );
}
