import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "./badges";
import { plantStage, type PlantStage } from "./plantStage";
import type { HabitStat } from "./stats";

export type GardenPlant = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  stage: PlantStage;
  current: number;
  unit: "day" | "week";
};

export function toGardenPlants(stats: HabitStat[]): GardenPlant[] {
  return stats.map((s) => {
    const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
    return {
      habitId: s.habitId,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      stage: plantStage(s.current, s.best, thresholds),
      current: s.current,
      unit: s.targetType === "weekly" ? "week" : "day",
    };
  });
}
