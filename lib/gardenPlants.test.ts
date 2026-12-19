import { describe, expect, it } from "vitest";
import { toGardenPlants } from "@/lib/gardenPlants";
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
    completedKeys: ["2026-01-01"],
    ...overrides,
  };
}

describe("toGardenPlants", () => {
  it("derives a minimal view model per habit, with no completedKeys or raw history", () => {
    const plants = toGardenPlants([
      stat({ habitId: "a", name: "Flute", emoji: "🎻", color: "#336699", current: 10, best: 10 }),
    ]);
    expect(plants).toEqual([
      { habitId: "a", name: "Flute", emoji: "🎻", color: "#336699", stage: "leaf", current: 10, unit: "day" },
    ]);
  });

  it("selects the weekly threshold set and unit for a weekly-target habit", () => {
    const plants = toGardenPlants([
      stat({ habitId: "b", name: "Gym", targetType: "weekly", current: 4, best: 4 }),
    ]);
    expect(plants[0].stage).toBe("leaf");
    expect(plants[0].unit).toBe("week");
  });

  it("never includes completedKeys or any field beyond the documented view model", () => {
    const [plant] = toGardenPlants([stat({ habitId: "c" })]);
    expect(Object.keys(plant).sort()).toEqual(["color", "current", "emoji", "habitId", "name", "stage", "unit"]);
  });
});
