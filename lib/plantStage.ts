export type PlantStage = "seed" | "wilted" | "sprout" | "leaf" | "flower";

export function plantStage(current: number, best: number, thresholds: readonly number[]): PlantStage {
  if (current === 0) return best > 0 ? "wilted" : "seed";
  if (current < thresholds[0]) return "sprout";
  if (current < thresholds[1]) return "leaf";
  return "flower";
}
