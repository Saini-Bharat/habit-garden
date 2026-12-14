import { describe, expect, it } from "vitest";
import { overallStats, type HabitStat } from "@/lib/stats";

describe("overallStats", () => {
  it("aggregates across habits", () => {
    const stats: HabitStat[] = [
      { habitId: "a", name: "A", totalCompleted: 5, current: 2, best: 4 },
      { habitId: "b", name: "B", totalCompleted: 3, current: 0, best: 6 },
    ];
    expect(overallStats(stats)).toEqual({ habits: 2, totalCompleted: 8, bestOverall: 6 });
  });

  it("handles empty input", () => {
    expect(overallStats([])).toEqual({ habits: 0, totalCompleted: 0, bestOverall: 0 });
  });
});
