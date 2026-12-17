import { describe, expect, it } from "vitest";
import { buildCoachSummary, normalizeParsedHabit } from "@/lib/coach";
import type { HabitStat } from "@/lib/stats";

const habits = [
  { _id: "h1", userId: "u1", name: "German", type: "checkbox" as const, order: 0, archived: false, schedule: [0,1,2,3,4,5,6], freezesAllowed: 2, targetType: "schedule" as const },
  { _id: "h2", userId: "u1", name: "Flute", type: "quantity" as const, unit: "min", goal: 20, order: 1, archived: false, schedule: [1,3,5], freezesAllowed: 2, targetType: "schedule" as const },
];
const stats: HabitStat[] = [
  { habitId: "h1", name: "German", schedule: [0,1,2,3,4,5,6], targetType: "schedule", totalCompleted: 10, current: 3, best: 7, completedKeys: [] },
  { habitId: "h2", name: "Flute", schedule: [1,3,5], targetType: "schedule", totalCompleted: 4, current: 1, best: 2, completedKeys: [] },
];

describe("buildCoachSummary", () => {
  it("includes each habit name and its streak", () => {
    const s = buildCoachSummary(habits, stats, "2026-12-17");
    expect(s).toContain("German");
    expect(s).toContain("Flute");
    expect(s).toContain("3"); // current streak
    expect(s).toContain("2026-12-17");
  });
});

describe("normalizeParsedHabit", () => {
  it("accepts a valid object and clamps schedule to 0..6", () => {
    const r = normalizeParsedHabit('{"name":"Yoga","type":"quantity","unit":"min","goal":15,"schedule":[1,3,9,-1]}');
    expect(r).toEqual({ name: "Yoga", type: "quantity", unit: "min", goal: 15, schedule: [1, 3] });
  });
  it("defaults an empty/missing schedule to all seven days", () => {
    expect(normalizeParsedHabit('{"name":"Read","type":"checkbox"}')?.schedule).toEqual([0,1,2,3,4,5,6]);
  });
  it("coerces an invalid type to checkbox and drops a non-numeric goal", () => {
    const r = normalizeParsedHabit('{"name":"Walk","type":"bogus","goal":"lots","schedule":[2]}');
    expect(r).toEqual({ name: "Walk", type: "checkbox", schedule: [2] });
  });
  it("returns null for malformed JSON or a missing name", () => {
    expect(normalizeParsedHabit("not json")).toBeNull();
    expect(normalizeParsedHabit('{"type":"checkbox","schedule":[1]}')).toBeNull();
  });
});
