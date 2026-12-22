import { describe, expect, it } from "vitest";
import { toGardenPlants } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { Habit } from "@/lib/habits";
import type { LogEntry } from "@/lib/logs";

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

function habit(overrides: Partial<Habit>): Habit {
  return {
    _id: "h",
    userId: "u",
    name: "Habit",
    type: "checkbox",
    order: 0,
    archived: false,
    schedule: [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: 0,
    targetType: "schedule",
    ...overrides,
  };
}

function log(overrides: Partial<LogEntry>): LogEntry {
  return {
    _id: "l",
    habitId: "h",
    date: "2026-12-23",
    value: true,
    completed: true,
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
      "goal",
      "growth",
      "habitId",
      "name",
      "species",
      "stage",
      "todayValue",
      "type",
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

  it("joins type and goal from the matching habit by habitId", () => {
    const [plant] = toGardenPlants([stat({ habitId: "j" })], [habit({ _id: "j", type: "quantity", goal: 20 })], []);
    expect(plant.type).toBe("quantity");
    expect(plant.goal).toBe(20);
  });

  it("joins todayValue from the matching log entry by habitId", () => {
    const [plant] = toGardenPlants([stat({ habitId: "k" })], [habit({ _id: "k" })], [log({ habitId: "k", value: true })]);
    expect(plant.todayValue).toBe(true);
  });

  it("sets todayValue to null when no log exists for today", () => {
    const [plant] = toGardenPlants([stat({ habitId: "l" })], [habit({ _id: "l" })], []);
    expect(plant.todayValue).toBeNull();
  });

  it("defaults to a checkbox type, no goal, and a null todayValue when habits/logs are omitted", () => {
    const [plant] = toGardenPlants([stat({ habitId: "m" })]);
    expect(plant.type).toBe("checkbox");
    expect(plant.goal).toBeUndefined();
    expect(plant.todayValue).toBeNull();
  });
});
