import { describe, expect, it } from "vitest";
import { plantStage } from "@/lib/plantStage";

const DAILY = [7, 30, 100] as const;
const WEEKLY = [4, 12, 52] as const;

describe("plantStage", () => {
  it("is a seed when nothing has ever been logged", () => {
    expect(plantStage(0, 0, DAILY)).toBe("seed");
  });

  it("is wilted when the streak broke but there is history", () => {
    expect(plantStage(0, 5, DAILY)).toBe("wilted");
  });

  it("is a sprout below the first threshold", () => {
    expect(plantStage(1, 1, DAILY)).toBe("sprout");
    expect(plantStage(6, 6, DAILY)).toBe("sprout");
  });

  it("is a leaf between the first and second threshold", () => {
    expect(plantStage(7, 7, DAILY)).toBe("leaf");
    expect(plantStage(29, 29, DAILY)).toBe("leaf");
  });

  it("is a flower at or beyond the second threshold", () => {
    expect(plantStage(30, 30, DAILY)).toBe("flower");
    expect(plantStage(500, 500, DAILY)).toBe("flower");
  });

  it("works the same way for weekly thresholds", () => {
    expect(plantStage(0, 0, WEEKLY)).toBe("seed");
    expect(plantStage(3, 3, WEEKLY)).toBe("sprout");
    expect(plantStage(4, 4, WEEKLY)).toBe("leaf");
    expect(plantStage(12, 12, WEEKLY)).toBe("flower");
  });
});
