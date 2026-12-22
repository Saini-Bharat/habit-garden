import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "./badges";
import { plantStage, type PlantStage } from "./plantStage";
import type { HabitStat } from "./stats";
import type { Habit, HabitType } from "./habits";
import type { LogEntry } from "./logs";

export type PlantSpecies = "shrub" | "tree" | "succulent" | "fern" | "grass" | "vine" | "herb";

const SPECIES: readonly PlantSpecies[] = ["shrub", "tree", "succulent", "fern", "grass", "vine", "herb"];

const GROWTH_FLOOR = 0.08;

export type GardenPlant = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  stage: PlantStage;
  species: PlantSpecies;
  growth: number;
  current: number;
  unit: "day" | "week";
  type: HabitType;
  goal?: number;
  todayValue: boolean | number | null;
};

function hashHabitId(habitId: string): number {
  let hash = 0;
  for (let i = 0; i < habitId.length; i++) {
    hash = (hash * 31 + habitId.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function speciesForHabit(habitId: string): PlantSpecies {
  return SPECIES[hashHabitId(habitId) % SPECIES.length];
}

function growthFraction(current: number, topThreshold: number): number {
  return Math.min(1, Math.max(GROWTH_FLOOR, current / topThreshold));
}

export function toGardenPlants(stats: HabitStat[], habits: Habit[] = [], todayLogs: LogEntry[] = []): GardenPlant[] {
  const habitById = new Map(habits.map((h) => [h._id, h]));
  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));
  return stats.map((s) => {
    const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
    const habit = habitById.get(s.habitId);
    return {
      habitId: s.habitId,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      stage: plantStage(s.current, s.best, thresholds),
      species: speciesForHabit(s.habitId),
      growth: growthFraction(s.current, thresholds[2]),
      current: s.current,
      unit: s.targetType === "weekly" ? "week" : "day",
      type: habit?.type ?? "checkbox",
      goal: habit?.goal,
      todayValue: valueByHabit.get(s.habitId) ?? null,
    };
  });
}
