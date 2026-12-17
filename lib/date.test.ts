import { describe, expect, it } from "vitest";
import { toDayKey, toDayKeyTz, addDays, diffDays, monthGrid, weekday, yearGrid, monthLabelPositions, weekKey } from "@/lib/date";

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

describe("yearGrid", () => {
  it("has 7 rows per column, Sunday-aligned", () => {
    const grid = yearGrid("2026-12-17");
    expect(grid.every((col) => col.length === 7)).toBe(true);
  });

  it("covers exactly the trailing 365 days, oldest first", () => {
    const today = "2026-12-17";
    const start = addDays(today, -364);
    const grid = yearGrid(today);
    const flat = grid.flat();
    const present = flat.filter((k): k is string => k !== null);
    expect(present).toHaveLength(365);
    expect(present[0]).toBe(start);
    expect(present[present.length - 1]).toBe(today);
  });

  it("places each present day in the row matching its weekday", () => {
    const grid = yearGrid("2026-12-17");
    grid.forEach((col) => {
      col.forEach((key, row) => {
        if (key) expect(weekday(key)).toBe(row);
      });
    });
  });

  it("pads a year that starts mid-week with nulls in the first column", () => {
    const grid = yearGrid("2026-01-03"); // a Saturday; 365 days back lands mid-week
    const firstCol = grid[0];
    expect(firstCol.some((k) => k === null)).toBe(true);
  });
});

describe("monthLabelPositions", () => {
  it("labels the first column and advances only when the month changes", () => {
    const grid = yearGrid("2026-12-17");
    const labels = monthLabelPositions(grid);
    expect(labels[0].column).toBe(0);
    for (let i = 1; i < labels.length; i++) {
      expect(labels[i].column).toBeGreaterThan(labels[i - 1].column);
    }
    expect(labels.length).toBeGreaterThanOrEqual(12);
  });

  it("uses the month of the first present day in a column, skipping all-null columns", () => {
    const columns = [
      [null, null, null, null, null, null, null],
      ["2026-01-05", null, null, null, null, null, null],
    ];
    expect(monthLabelPositions(columns)).toEqual([{ column: 1, label: "Jan" }]);
  });
});

describe("weekKey", () => {
  it("returns the Sunday of the day's week", () => {
    expect(weekKey("2026-12-15")).toBe("2026-12-13"); // Tue -> Sunday
    expect(weekKey("2026-12-13")).toBe("2026-12-13"); // Sunday -> itself
    expect(weekKey("2026-12-20")).toBe("2026-12-20"); // Sunday -> itself
  });
  it("crosses a year boundary correctly", () => {
    expect(weekKey("2027-01-01")).toBe("2026-12-27"); // Fri Jan 1 2027 -> prior Sunday
  });
});
