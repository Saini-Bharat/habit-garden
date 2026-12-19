import type { PlantStage } from "@/lib/plantStage";

export const DORMANT_COLOR = "#8a8171";

export type SpeciesMeshProps = {
  stage: PlantStage;
  growth: number;
  color: string;
};
