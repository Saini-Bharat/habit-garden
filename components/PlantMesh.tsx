"use client";

import type { PlantSpecies } from "@/lib/gardenPlants";
import type { PlantStage } from "@/lib/plantStage";
import { ShrubMesh } from "@/components/plants/Shrub";
import { TreeMesh } from "@/components/plants/Tree";
import { SucculentMesh } from "@/components/plants/Succulent";
import { FernMesh } from "@/components/plants/Fern";
import { GrassMesh } from "@/components/plants/Grass";
import { VineMesh } from "@/components/plants/Vine";
import { HerbMesh } from "@/components/plants/Herb";

export function PlantMesh({
  stage,
  species,
  growth,
  color,
}: {
  stage: PlantStage;
  species: PlantSpecies;
  growth: number;
  color: string;
}) {
  switch (species) {
    case "tree":
      return <TreeMesh stage={stage} growth={growth} color={color} />;
    case "succulent":
      return <SucculentMesh stage={stage} growth={growth} color={color} />;
    case "fern":
      return <FernMesh stage={stage} growth={growth} color={color} />;
    case "grass":
      return <GrassMesh stage={stage} growth={growth} color={color} />;
    case "vine":
      return <VineMesh stage={stage} growth={growth} color={color} />;
    case "herb":
      return <HerbMesh stage={stage} growth={growth} color={color} />;
    case "shrub":
    default:
      return <ShrubMesh stage={stage} growth={growth} color={color} />;
  }
}
