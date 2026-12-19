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
    expect(plants[0]).toMatchObject({
      habitId: "a",
      name: "Flute",
      emoji: "🎻",
      color: "#336699",
      stage: "leaf",
      current: 10,
      unit: "day",
    });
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
    expect(Object.keys(plant).sort()).toEqual([
      "color",
      "current",
      "emoji",
      "growth",
      "habitId",
      "name",
      "species",
      "stage",
      "unit",
    ]);
  });

  it("assigns the same species to the same habitId every time", () => {
    const first = toGardenPlants([stat({ habitId: "same-habit" })])[0].species;
    const second = toGardenPlants([stat({ habitId: "same-habit" })])[0].species;
    expect(second).toBe(first);
  });

  it("spreads different habitIds across more than one species", () => {
    const ids = ["h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8", "h9", "h10"];
    const species = new Set(ids.map((id) => toGardenPlants([stat({ habitId: id })])[0].species));
    expect(species.size).toBeGreaterThan(1);
  });

  it("floors growth at 0.08 for a brand new daily habit", () => {
    const [plant] = toGardenPlants([stat({ habitId: "d", current: 0, best: 0 })]);
    expect(plant.growth).toBeCloseTo(0.08);
  });

  it("scales growth proportionally to the top daily threshold", () => {
    const [plant] = toGardenPlants([stat({ habitId: "e", current: 50, best: 50 })]);
    expect(plant.growth).toBeCloseTo(0.5);
  });

  it("reaches growth 1 exactly at the top daily threshold and clamps beyond it", () => {
    const atTop = toGardenPlants([stat({ habitId: "f", current: 100, best: 100 })])[0];
    expect(atTop.growth).toBe(1);
    const beyondTop = toGardenPlants([stat({ habitId: "g", current: 150, best: 150 })])[0];
    expect(beyondTop.growth).toBe(1);
  });

  it("scales growth against the weekly top threshold for weekly-target habits", () => {
    const [plant] = toGardenPlants([
      stat({ habitId: "i", targetType: "weekly", current: 26, best: 26 }),
    ]);
    expect(plant.growth).toBeCloseTo(0.5);
  });
});
