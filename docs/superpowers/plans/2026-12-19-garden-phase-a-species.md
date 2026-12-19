# 3D Garden Phase A: Richer Plants Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single bare-primitive plant look in the 3D garden with 7 distinct plant species (deterministically assigned per habit) and continuous, per-day growth instead of 5 fixed buckets.

**Architecture:** `lib/gardenPlants.ts` gains two derived fields (`species`, `growth`) on `GardenPlant`. `components/PlantMesh.tsx` becomes a thin dispatcher over 7 new per-species components under `components/plants/`, each handling its own seed/wilted/continuous-thriving looks. `components/Garden3D.tsx` passes the two new props through unchanged otherwise.

**Tech Stack:** Same as the existing 3D garden (`three`, `@react-three/fiber`, `@react-three/drei`); no new dependencies.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere.
- The existing `PlantStage` type and its 2D flat-grid consumers (`components/PlantGarden.tsx`, `components/PlantIcon.tsx`, the public `/visit/[token]` page) are not touched by this plan. `growth` and `species` are additive fields consumed only by the 3D components.
- All 7 species' seed/wilted looks use the existing shared `DORMANT_COLOR` (`#8a8171`); only their shapes differ. Thriving looks use the habit's own color (or the existing `DEFAULT_COLOR` fallback already in `Garden3D.tsx`), exactly as today.
- No external 3D model/asset files; every shape stays built from Three.js primitives in code.
- The 7 new species components and the `PlantMesh` dispatcher have no dedicated unit test (WebGL does not exist in this project's Vitest/jsdom environment, consistent with the first 3D garden increment). Verification for those files is `tsc --noEmit` + `npm run build` only; task review must hand-trace each species' three branches for correctness.

---

### Task G1: Species assignment and continuous growth in the view model

**Files:**
- Modify: `lib/gardenPlants.ts`
- Modify: `lib/gardenPlants.test.ts`

**Interfaces:**
- Produces: `export type PlantSpecies = "shrub" | "tree" | "succulent" | "fern" | "grass" | "vine" | "herb"`, and `GardenPlant` gaining `species: PlantSpecies` and `growth: number`, consumed by `components/PlantMesh.tsx` (Task G5) and `components/Garden3D.tsx` (Task G5).

- [ ] **Step 1: Write the failing tests**

Replace the full contents of `lib/gardenPlants.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { toGardenPlants } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";

function stat(overrides: Partial<HabitStat>): HabitStat {
  return {
    habitId: "h",
    name: "Habit",
    schedule: [0, 1, 2, 3, 4, 5, 6],
    targetType: "schedule",
    totalCompleted: 0,
    current: 0,
    best: 0,
    completedKeys: ["2026-01-01"],
    ...overrides,
  };
}

describe("toGardenPlants", () => {
  it("derives a minimal view model per habit, with no completedKeys or raw history", () => {
    const plants = toGardenPlants([
      stat({ habitId: "a", name: "Flute", emoji: "🎻", color: "#336699", current: 10, best: 10 }),
    ]);
    expect(plants[0]).toMatchObject({
      habitId: "a",
      name: "Flute",
      emoji: "🎻",
      color: "#336699",
      stage: "leaf",
      current: 10,
      unit: "day",
    });
  });

  it("selects the weekly threshold set and unit for a weekly-target habit", () => {
    const plants = toGardenPlants([
      stat({ habitId: "b", name: "Gym", targetType: "weekly", current: 4, best: 4 }),
    ]);
    expect(plants[0].stage).toBe("leaf");
    expect(plants[0].unit).toBe("week");
  });

  it("never includes completedKeys or any field beyond the documented view model", () => {
    const [plant] = toGardenPlants([stat({ habitId: "c" })]);
    expect(Object.keys(plant).sort()).toEqual([
      "color",
      "current",
      "emoji",
      "growth",
      "habitId",
      "name",
      "species",
      "stage",
      "unit",
    ]);
  });

  it("assigns the same species to the same habitId every time", () => {
    const first = toGardenPlants([stat({ habitId: "same-habit" })])[0].species;
    const second = toGardenPlants([stat({ habitId: "same-habit" })])[0].species;
    expect(second).toBe(first);
  });

  it("spreads different habitIds across more than one species", () => {
    const ids = ["h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8", "h9", "h10"];
    const species = new Set(ids.map((id) => toGardenPlants([stat({ habitId: id })])[0].species));
    expect(species.size).toBeGreaterThan(1);
  });

  it("floors growth at 0.08 for a brand new daily habit", () => {
    const [plant] = toGardenPlants([stat({ habitId: "d", current: 0, best: 0 })]);
    expect(plant.growth).toBeCloseTo(0.08);
  });

  it("scales growth proportionally to the top daily threshold", () => {
    const [plant] = toGardenPlants([stat({ habitId: "e", current: 50, best: 50 })]);
    expect(plant.growth).toBeCloseTo(0.5);
  });

  it("reaches growth 1 exactly at the top daily threshold and clamps beyond it", () => {
    const atTop = toGardenPlants([stat({ habitId: "f", current: 100, best: 100 })])[0];
    expect(atTop.growth).toBe(1);
    const beyondTop = toGardenPlants([stat({ habitId: "g", current: 150, best: 150 })])[0];
    expect(beyondTop.growth).toBe(1);
  });

  it("scales growth against the weekly top threshold for weekly-target habits", () => {
    const [plant] = toGardenPlants([
      stat({ habitId: "i", targetType: "weekly", current: 26, best: 26 }),
    ]);
    expect(plant.growth).toBeCloseTo(0.5);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/gardenPlants.test.ts`
Expected: FAIL. `species` and `growth` do not exist yet on `GardenPlant`, and the `Object.keys` test will show the old 7-field shape.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/gardenPlants.ts` with:

```ts
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "./badges";
import { plantStage, type PlantStage } from "./plantStage";
import type { HabitStat } from "./stats";

export type PlantSpecies = "shrub" | "tree" | "succulent" | "fern" | "grass" | "vine" | "herb";

const SPECIES: readonly PlantSpecies[] = ["shrub", "tree", "succulent", "fern", "grass", "vine", "herb"];

const GROWTH_FLOOR = 0.08;

export type GardenPlant = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  stage: PlantStage;
  species: PlantSpecies;
  growth: number;
  current: number;
  unit: "day" | "week";
};

function hashHabitId(habitId: string): number {
  let hash = 0;
  for (let i = 0; i < habitId.length; i++) {
    hash = (hash * 31 + habitId.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function speciesForHabit(habitId: string): PlantSpecies {
  return SPECIES[hashHabitId(habitId) % SPECIES.length];
}

function growthFraction(current: number, topThreshold: number): number {
  return Math.min(1, Math.max(GROWTH_FLOOR, current / topThreshold));
}

export function toGardenPlants(stats: HabitStat[]): GardenPlant[] {
  return stats.map((s) => {
    const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
    return {
      habitId: s.habitId,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      stage: plantStage(s.current, s.best, thresholds),
      species: speciesForHabit(s.habitId),
      growth: growthFraction(s.current, thresholds[2]),
      current: s.current,
      unit: s.targetType === "weekly" ? "week" : "day",
    };
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/gardenPlants.test.ts`
Expected: PASS, all 9 tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/gardenPlants.ts lib/gardenPlants.test.ts
git commit -m "feat: add species assignment and continuous growth to the garden plant view model"
```

---

### Task G2: Shrub and Tree species components

**Files:**
- Create: `components/plants/types.ts`
- Create: `components/plants/Shrub.tsx`
- Create: `components/plants/Tree.tsx`

**Interfaces:**
- Consumes: `PlantStage` (`lib/plantStage.ts`, type-only).
- Produces: `export const DORMANT_COLOR` and `export type SpeciesMeshProps = { stage: PlantStage; growth: number; color: string }` (`components/plants/types.ts`), consumed by every species file in this plan and by `components/PlantMesh.tsx` (Task G5). `export function ShrubMesh(props: SpeciesMeshProps)` and `export function TreeMesh(props: SpeciesMeshProps)`, consumed by `components/PlantMesh.tsx` (Task G5).

- [ ] **Step 1: Implement the shared types file**

Create `components/plants/types.ts`:

```ts
import type { PlantStage } from "@/lib/plantStage";

export const DORMANT_COLOR = "#8a8171";

export type SpeciesMeshProps = {
  stage: PlantStage;
  growth: number;
  color: string;
};
```

- [ ] **Step 2: Implement the shrub**

Create `components/plants/Shrub.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const BUD_COLOR = "#c06b2c";
const BUD_POSITIONS: [number, number, number][] = [
  [0.18, 0.08, 0.05],
  [-0.15, 0.12, -0.08],
  [0.05, 0.18, 0.15],
  [-0.1, -0.05, 0.18],
  [0.15, -0.1, -0.12],
  [0, 0.2, -0.18],
];

export function ShrubMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.06, 0]} scale={[1, 0.5, 1]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[0, 0.28, 0]} rotation={[0, 0, 0.6]}>
          <cylinderGeometry args={[0.03, 0.04, 0.55, 8]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.26, 0.46, 0]} rotation={[0, 0, 0.9]} scale={[1, 0.4, 1]}>
          <sphereGeometry args={[0.1, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stemHeight = 0.3 + growth * 0.5;
  const canopyRadius = 0.16 + growth * 0.22;
  const budCount = Math.round(growth * BUD_POSITIONS.length);
  const budSpread = canopyRadius / 0.22;

  return (
    <group>
      <mesh position={[0, stemHeight / 2, 0]}>
        <cylinderGeometry args={[0.035, 0.045, stemHeight, 8]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh position={[0, stemHeight, 0]}>
        <sphereGeometry args={[canopyRadius, 14, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {BUD_POSITIONS.slice(0, budCount).map((pos, i) => (
        <mesh key={i} position={[pos[0] * budSpread, stemHeight + pos[1], pos[2] * budSpread]}>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshStandardMaterial color={BUD_COLOR} />
        </mesh>
      ))}
    </group>
  );
}
```

- [ ] **Step 3: Implement the tree**

Create `components/plants/Tree.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const TRUNK_COLOR = "#6b5a3e";

export function TreeMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.04, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]}>
        <sphereGeometry args={[0.07, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.3, 0]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.03, 0.05, 0.6, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const trunkHeight = 0.35 + growth * 0.55;
  const trunkRadius = 0.04 + growth * 0.03;
  const canopyRadius = 0.2 + growth * 0.26;

  return (
    <group>
      <mesh position={[0, trunkHeight / 2, 0]}>
        <cylinderGeometry args={[trunkRadius * 0.8, trunkRadius, trunkHeight, 8]} />
        <meshStandardMaterial color={TRUNK_COLOR} />
      </mesh>
      <mesh position={[0, trunkHeight + canopyRadius * 0.6, 0]}>
        <sphereGeometry args={[canopyRadius, 14, 10]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {growth > 0.6 ? (
        <mesh position={[canopyRadius * 0.55, trunkHeight + canopyRadius * 0.3, canopyRadius * 0.4]}>
          <sphereGeometry args={[canopyRadius * 0.55, 12, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ) : null}
    </group>
  );
}
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (neither file is imported anywhere yet, so this only checks they type-check in isolation).

Run: `npm test`
Expected: PASS, all files (no dedicated test for these files; see Global Constraints).

- [ ] **Step 5: Commit**

```bash
git add components/plants/types.ts components/plants/Shrub.tsx components/plants/Tree.tsx
git commit -m "feat: add the shrub and tree garden species"
```

---

### Task G3: Succulent and Fern species components

**Files:**
- Create: `components/plants/Succulent.tsx`
- Create: `components/plants/Fern.tsx`

**Interfaces:**
- Consumes: `SpeciesMeshProps`, `DORMANT_COLOR` (`components/plants/types.ts`, Task G2).
- Produces: `export function SucculentMesh(props: SpeciesMeshProps)` and `export function FernMesh(props: SpeciesMeshProps)`, consumed by `components/PlantMesh.tsx` (Task G5).

- [ ] **Step 1: Implement the succulent**

Create `components/plants/Succulent.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const LOBE_LAYOUT: [number, number][] = [
  [0, 0],
  [0.13, -0.08],
  [-0.13, -0.05],
  [0.07, 0.12],
  [-0.1, 0.1],
];
const BASE_LOBE_HEIGHT = 0.2;

export function SucculentMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <group>
        <mesh position={[-0.04, 0.04, 0]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.05, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.05, 0.03, 0.02]} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.04, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.05, 0]} rotation={[0.3, 0, 0.2]} scale={[1, 0.3, 0.8]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const lobeCount = Math.min(LOBE_LAYOUT.length, Math.max(2, Math.round(2 + growth * (LOBE_LAYOUT.length - 2))));
  const lobeHeight = BASE_LOBE_HEIGHT + growth * 0.3;
  const lobeScale = lobeHeight / BASE_LOBE_HEIGHT;

  return (
    <group>
      {LOBE_LAYOUT.slice(0, lobeCount).map(([x, z], i) => (
        <mesh key={i} position={[x, lobeHeight / 2, z]} scale={[1, lobeScale, 1]}>
          <sphereGeometry args={[0.1, 10, 8]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}
```

- [ ] **Step 2: Implement the fern**

Create `components/plants/Fern.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MIN_FRONDS = 3;
const MAX_FRONDS = 7;

export function FernMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.015, 6, 10, Math.PI * 1.5]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    const droopAngles = [0.3, -0.25, 0.1];
    return (
      <group>
        {droopAngles.map((angle, i) => (
          <mesh key={i} position={[0, 0.12, 0]} rotation={[Math.PI / 2 + 0.9, 0, angle + i * 0.8]}>
            <coneGeometry args={[0.03, 0.3, 6]} />
            <meshStandardMaterial color={DORMANT_COLOR} />
          </mesh>
        ))}
      </group>
    );
  }

  const frondCount = Math.max(MIN_FRONDS, Math.round(MIN_FRONDS + growth * (MAX_FRONDS - MIN_FRONDS)));
  const frondLength = 0.25 + growth * 0.4;
  const tilt = 0.5;

  return (
    <group>
      {Array.from({ length: frondCount }, (_, i) => {
        const angle = (i / frondCount) * Math.PI * 2;
        return (
          <mesh key={i} position={[0, frondLength * 0.4, 0]} rotation={[tilt, angle, 0]}>
            <coneGeometry args={[0.03, frondLength, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
        );
      })}
    </group>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 4: Commit**

```bash
git add components/plants/Succulent.tsx components/plants/Fern.tsx
git commit -m "feat: add the succulent and fern garden species"
```

---

### Task G4: Grass and Vine species components

**Files:**
- Create: `components/plants/Grass.tsx`
- Create: `components/plants/Vine.tsx`

**Interfaces:**
- Consumes: `SpeciesMeshProps`, `DORMANT_COLOR` (`components/plants/types.ts`, Task G2).
- Produces: `export function GrassMesh(props: SpeciesMeshProps)` and `export function VineMesh(props: SpeciesMeshProps)`, consumed by `components/PlantMesh.tsx` (Task G5).

- [ ] **Step 1: Implement the grass**

Create `components/plants/Grass.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MIN_STALKS = 2;
const STALK_OFFSETS: [number, number][] = [
  [0, 0],
  [0.08, 0.04],
  [-0.07, -0.05],
  [0.03, -0.09],
  [-0.09, 0.03],
  [0.1, -0.02],
];

export function GrassMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.05, 0]}>
        <coneGeometry args={[0.025, 0.1, 6]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0.9]}>
          <cylinderGeometry args={[0.015, 0.02, 0.3, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.06, 0.08, 0.02]} rotation={[0, 0, 1.1]}>
          <cylinderGeometry args={[0.012, 0.018, 0.22, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stalkCount = Math.min(
    STALK_OFFSETS.length,
    Math.max(MIN_STALKS, Math.round(MIN_STALKS + growth * (STALK_OFFSETS.length - MIN_STALKS))),
  );
  const stalkHeight = 0.3 + growth * 0.6;

  return (
    <group>
      {STALK_OFFSETS.slice(0, stalkCount).map(([x, z], i) => (
        <mesh key={i} position={[x, stalkHeight / 2, z]} rotation={[0, 0, (i % 2 === 0 ? 1 : -1) * 0.06]}>
          <cylinderGeometry args={[0.012, 0.02, stalkHeight, 6]} />
          <meshStandardMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}
```

- [ ] **Step 2: Implement the vine**

Create `components/plants/Vine.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const MAX_SEGMENTS = 6;
const SEGMENT_HEIGHT = 0.14;
const MAX_LEAF_CLUSTERS = 4;

export function VineMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.05, 0.012, 6, 10, Math.PI * 1.8]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  if (stage === "wilted") {
    return (
      <mesh position={[0, 0.1, 0]} rotation={[0, 0, 0.7]}>
        <cylinderGeometry args={[0.015, 0.02, 0.25, 6]} />
        <meshStandardMaterial color={DORMANT_COLOR} />
      </mesh>
    );
  }

  const segmentCount = Math.max(2, Math.round(growth * MAX_SEGMENTS));
  const clusterCount = Math.max(1, Math.round(1 + growth * (MAX_LEAF_CLUSTERS - 1)));
  const clusterIndices = new Set(
    Array.from({ length: clusterCount }, (_, c) =>
      clusterCount > 1 ? Math.round((c * (segmentCount - 1)) / (clusterCount - 1)) : 0,
    ),
  );

  return (
    <group>
      {Array.from({ length: segmentCount }, (_, i) => {
        const y = SEGMENT_HEIGHT * (i + 0.5);
        const lean = (i % 2 === 0 ? 1 : -1) * 0.5;
        const xOffset = (i % 2 === 0 ? 1 : -1) * 0.05;
        return (
          <group key={i}>
            <mesh position={[xOffset, y, 0]} rotation={[0, 0, lean]}>
              <cylinderGeometry args={[0.015, 0.02, SEGMENT_HEIGHT, 6]} />
              <meshStandardMaterial color={color} />
            </mesh>
            {clusterIndices.has(i) ? (
              <mesh position={[xOffset * 1.8, y, 0]}>
                <sphereGeometry args={[0.055, 8, 6]} />
                <meshStandardMaterial color={color} />
              </mesh>
            ) : null}
          </group>
        );
      })}
    </group>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 4: Commit**

```bash
git add components/plants/Grass.tsx components/plants/Vine.tsx
git commit -m "feat: add the grass and vine garden species"
```

---

### Task G5: Herb species, the PlantMesh dispatcher, and wiring into Garden3D

**Files:**
- Create: `components/plants/Herb.tsx`
- Modify: `components/PlantMesh.tsx`
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `SpeciesMeshProps`, `DORMANT_COLOR` (`components/plants/types.ts`, Task G2); `ShrubMesh`, `TreeMesh` (Task G2); `SucculentMesh`, `FernMesh` (Task G3); `GrassMesh`, `VineMesh` (Task G4); `PlantSpecies` (`lib/gardenPlants.ts`, Task G1).
- Produces: `PlantMesh({ stage, species, growth, color }): JSX.Element`, replacing its previous `{ stage, color }` signature. This is the final task; nothing later in this plan consumes it.

- [ ] **Step 1: Implement the herb**

Create `components/plants/Herb.tsx`:

```tsx
"use client";

import type { SpeciesMeshProps } from "./types";
import { DORMANT_COLOR } from "./types";

const TUFT_COLOR = "#8a6fa8";
const MIN_STEMS = 2;
const STEM_OFFSETS: [number, number][] = [
  [0, 0],
  [0.09, -0.03],
  [-0.08, 0.04],
  [0.04, 0.09],
  [-0.05, -0.08],
];

export function HerbMesh({ stage, growth, color }: SpeciesMeshProps) {
  if (stage === "seed") {
    return (
      <group>
        <mesh position={[-0.03, 0.025, 0]} scale={[1, 0.5, 1]}>
          <sphereGeometry args={[0.03, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.03, 0.02, 0.02]} scale={[1, 0.4, 1]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  if (stage === "wilted") {
    return (
      <group>
        <mesh position={[-0.03, 0.14, 0]} rotation={[0, 0, 0.5]}>
          <cylinderGeometry args={[0.01, 0.015, 0.28, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
        <mesh position={[0.04, 0.1, 0.02]} rotation={[0, 0, -0.6]}>
          <cylinderGeometry args={[0.009, 0.013, 0.2, 6]} />
          <meshStandardMaterial color={DORMANT_COLOR} />
        </mesh>
      </group>
    );
  }

  const stemCount = Math.min(STEM_OFFSETS.length, Math.max(MIN_STEMS, Math.round(MIN_STEMS + growth * (STEM_OFFSETS.length - MIN_STEMS))));
  const stemHeight = 0.3 + growth * 0.35;
  const tuftRadius = 0.035 + growth * 0.045;

  return (
    <group>
      {STEM_OFFSETS.slice(0, stemCount).map(([x, z], i) => (
        <group key={i}>
          <mesh position={[x, stemHeight / 2, z]}>
            <cylinderGeometry args={[0.012, 0.016, stemHeight, 6]} />
            <meshStandardMaterial color={color} />
          </mesh>
          <mesh position={[x, stemHeight, z]} scale={[1, 1.8, 1]}>
            <sphereGeometry args={[tuftRadius, 8, 6]} />
            <meshStandardMaterial color={TUFT_COLOR} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
```

- [ ] **Step 2: Replace PlantMesh.tsx with the species dispatcher**

Replace the full contents of `components/PlantMesh.tsx` with:

```tsx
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
```

- [ ] **Step 3: Wire the two new props into Garden3D.tsx**

In `components/Garden3D.tsx`, find this exact line:

```tsx
            <PlantMesh stage={plant.stage} color={plant.color ?? DEFAULT_COLOR} />
```

Replace it with:

```tsx
            <PlantMesh
              stage={plant.stage}
              species={plant.species}
              growth={plant.growth}
              color={plant.color ?? DEFAULT_COLOR}
            />
```

No other line in `components/Garden3D.tsx` changes.

- [ ] **Step 4: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file; `tsc` reports no errors (the `PlantMesh` signature change is now exercised by `Garden3D.tsx`, which is itself exercised by `app/garden/page.tsx`); `next build` compiles with no new warnings beyond what already exists on `main`.

- [ ] **Step 5: Commit**

```bash
git add components/plants/Herb.tsx components/PlantMesh.tsx components/Garden3D.tsx
git commit -m "feat: add the herb species and dispatch all 7 species from PlantMesh"
```

---

## Self-Review Notes

- Spec coverage: Task G1 covers spec sections 2 (growth model) and 3 (species assignment). Tasks G2-G5 cover spec section 4 (per-species behavior) for all 7 species, one or two per task. Task G5's Steps 2-3 cover spec section 5 (file structure: the `PlantMesh` dispatcher and the `Garden3D.tsx` prop pass-through).
- No placeholders: every step has complete, runnable code.
- Type consistency: `SpeciesMeshProps` (`stage`, `growth`, `color`) defined once in Task G2's `types.ts` and used identically by all 7 species files (Tasks G2-G5); `PlantMesh`'s new signature (`stage`, `species`, `growth`, `color`) in Task G5 matches exactly how `Garden3D.tsx` calls it in the same task.
- The privacy constraint from the original 3D garden spec still holds by construction: no file in this plan imports `HabitStat`; every species file only ever receives the already-minimal `SpeciesMeshProps`.
- Out-of-scope items from the spec (wind sway, particles, shadows/post-processing, the full environment, an owner-facing species picker) have no corresponding task in this plan, confirming they were not accidentally included.
