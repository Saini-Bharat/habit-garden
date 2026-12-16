import { describe, expect, it } from "vitest";
import { toDayKey, toDayKeyTz, addDays, diffDays, monthGrid, weekday } from "@/lib/date";

describe("date helpers", () => {
  it("formats a day key from local parts", () => {
    expect(toDayKey(new Date(2026, 11, 15))).toBe("2026-12-15");
    expect(toDayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("adds and subtracts days across month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("computes day differences", () => {
    expect(diffDays("2026-12-15", "2026-12-18")).toBe(3);
    expect(diffDays("2026-12-18", "2026-12-15")).toBe(-3);
  });

  it("builds a Sunday-first month grid with padding", () => {
    const grid = monthGrid(2026, 12); // Dec 1 2026 is a Tuesday
    expect(grid[0].slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid[0]).toHaveLength(7);
  });
});

describe("toDayKeyTz", () => {
  it("formats the day-key in the given timezone", () => {
    const instant = new Date("2026-12-15T20:00:00Z"); // 20:00 UTC
    expect(toDayKeyTz(instant, "America/New_York")).toBe("2026-12-15"); // 15:00 EST
    expect(toDayKeyTz(instant, "Asia/Kolkata")).toBe("2026-12-16"); // 01:30 next day
    expect(toDayKeyTz(instant, "UTC")).toBe("2026-12-15");
  });
});

describe("weekday", () => {
  it("returns 0-6 for local dates", () => {
    expect(weekday("2026-12-15")).toBe(2); // Tuesday
    expect(weekday("2026-12-14")).toBe(1); // Monday
    expect(weekday("2026-12-20")).toBe(0); // Sunday
  });
});
