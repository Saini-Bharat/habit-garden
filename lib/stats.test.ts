import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { overallStats, habitStats, type HabitStat } from "@/lib/stats";
import { createHabit } from "@/lib/habits";
import { setLog } from "@/lib/logs";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("overallStats", () => {
  it("aggregates across habits", () => {
    const stats: HabitStat[] = [
      { habitId: "a", name: "A", schedule: [0, 1, 2, 3, 4, 5, 6], targetType: "schedule", totalCompleted: 5, current: 2, best: 4, completedKeys: [] },
      { habitId: "b", name: "B", schedule: [0, 1, 2, 3, 4, 5, 6], targetType: "schedule", totalCompleted: 3, current: 0, best: 6, completedKeys: [] },
    ];
    expect(overallStats(stats)).toEqual({ habits: 2, totalCompleted: 8, bestOverall: 6 });
  });

  it("handles empty input", () => {
    expect(overallStats([])).toEqual({ habits: 0, totalCompleted: 0, bestOverall: 0 });
  });
});

describe("habitStats data layer", () => {
  it("returns color, schedule, and completed keys for a scheduled habit", async () => {
    const habit = await createHabit({
      userId: "u1",
      name: "Flute",
      type: "checkbox",
      color: "#336699",
      schedule: [1, 2, 3, 4, 5],
    });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-15", type: "checkbox", value: true });

    const [stat] = await habitStats("u1", "2026-12-17");
    expect(stat.color).toBe("#336699");
    expect(stat.schedule).toEqual([1, 2, 3, 4, 5]);
    expect(stat.completedKeys).toEqual(["2026-12-14", "2026-12-15"]);
    expect(stat.targetType).toBe("schedule");
  });

  it("computes weekly current/best streak for a weekly-target habit", async () => {
    const habit = await createHabit({
      userId: "u1",
      name: "Gym",
      type: "checkbox",
      targetType: "weekly",
      weeklyTarget: 2,
    });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-15", type: "checkbox", value: true });

    const [stat] = await habitStats("u1", "2026-12-17");
    expect(stat.targetType).toBe("weekly");
    expect(stat.weeklyTarget).toBe(2);
    expect(stat.current).toBe(1);
    expect(stat.best).toBe(1);
  });
});
