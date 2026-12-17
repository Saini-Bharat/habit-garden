import { describe, expect, it } from "vitest";
import { BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";

describe("earnedBadges", () => {
  it("has three thresholds: 7, 30, 100", () => {
    expect(BADGE_THRESHOLDS).toEqual([7, 30, 100]);
  });

  it("earns nothing below the first threshold", () => {
    expect(earnedBadges(0)).toEqual([]);
    expect(earnedBadges(6)).toEqual([]);
  });

  it("earns exactly the thresholds met", () => {
    expect(earnedBadges(7)).toEqual([7]);
    expect(earnedBadges(29)).toEqual([7]);
    expect(earnedBadges(30)).toEqual([7, 30]);
    expect(earnedBadges(99)).toEqual([7, 30]);
    expect(earnedBadges(100)).toEqual([7, 30, 100]);
  });
});
