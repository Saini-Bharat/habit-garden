# 3D Garden Phase D: Full Environment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add sparse grass, decorative trees, and a clickable backdrop house to the 3D garden scene, with no change to the habit-plant grid, its species geometry, or the view model.

**Architecture:** A new, self-contained `components/GardenHouse.tsx` renders a static cottage (box body, pyramidal roof, chimney, door, two windows), built entirely from Three.js primitives on a square footprint so the roof needs no non-uniform scaling to align with the walls. `components/Garden3D.tsx` gains a second radius (`sceneRadius`, larger than the existing `groundRadius`) for the ground's visual extent and backdrop placement, a fixed set of grass-blade and decorative-tree positions derived from it, a wrapped, clickable `GardenHouse`, and a sentinel-based extension of the existing selection state so clicking the house shows a garden-wide stats card instead of a per-plant one.

**Tech Stack:** Same as the existing 3D garden; no new dependencies.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx` or any file in `components/plants/`, including `Tree.tsx`, which is imported and reused exactly as it already exists, not edited.
- No change to `lib/gardenPlants.ts`.
- The existing `groundRadius` (`Math.max(4, plants.length * 0.9)`) keeps driving the shadow-camera bounds unchanged, so shadow quality around the plants is not diluted by the larger backdrop. The new `sceneRadius` is strictly larger and is used only for the ground's visual extent and for placing grass/trees/the house.
- The house's selection sentinel must be a value that can never collide with a real habit id (MongoDB-generated ids are 24 hex characters; the literal string `"house"` cannot match one).
- Neither `components/GardenHouse.tsx` nor the environment additions to `components/Garden3D.tsx` have a dedicated unit test (WebGL does not exist in this project's Vitest/jsdom environment). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the geometry, placement math, and selection logic for correctness.

---

### Task D1: The garden house

**Files:**
- Create: `components/GardenHouse.tsx`

**Interfaces:**
- Produces: `export function GardenHouse(): JSX.Element`, taking no props (it has exactly one static look, unlike the species components, since it is not tied to any habit's data). Consumed by `components/Garden3D.tsx` (Task D2).

- [ ] **Step 1: Implement**

Create `components/GardenHouse.tsx`:

```tsx
"use client";

const WALL_COLOR = "#e8dcc0";
const ROOF_COLOR = "#8a4a2c";
const TRIM_COLOR = "#6b5a3e";
const WINDOW_COLOR = "#9bb87d";

const BODY_SIZE = 1.2;
const BODY_HEIGHT = 0.8;
const ROOF_HEIGHT = 0.6;

export function GardenHouse() {
  return (
    <group>
      <mesh position={[0, BODY_HEIGHT / 2, 0]}>
        <boxGeometry args={[BODY_SIZE, BODY_HEIGHT, BODY_SIZE]} />
        <meshStandardMaterial color={WALL_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT + ROOF_HEIGHT / 2, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[BODY_SIZE * 0.78, ROOF_HEIGHT, 4]} />
        <meshStandardMaterial color={ROOF_COLOR} />
      </mesh>
      <mesh position={[BODY_SIZE * 0.22, BODY_HEIGHT + ROOF_HEIGHT * 0.8, BODY_SIZE * 0.1]}>
        <boxGeometry args={[0.12, 0.35, 0.12]} />
        <meshStandardMaterial color={TRIM_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT * 0.28, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.22, 0.4, 0.02]} />
        <meshStandardMaterial color={TRIM_COLOR} />
      </mesh>
      <mesh position={[-BODY_SIZE * 0.28, BODY_HEIGHT * 0.62, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.16, 0.16, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
      <mesh position={[BODY_SIZE * 0.28, BODY_HEIGHT * 0.62, BODY_SIZE / 2 + 0.01]}>
        <boxGeometry args={[0.16, 0.16, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
    </group>
  );
}
```

The body is deliberately square (`BODY_SIZE` on both the width and depth axes), so the pyramidal roof (a 4-sided cone) can be rotated 45 degrees to align its flat faces with the box's four walls with no non-uniform scaling needed. The roof's base radius (`BODY_SIZE * 0.78`) is slightly larger than fits exactly flush with the walls, giving a small, deliberate eave overhang rather than a roof that stops exactly at the wall edge. The door and both windows sit just proud of the front wall (`BODY_SIZE / 2 + 0.01`) to avoid coplanar z-fighting with the wall face.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (this component is not yet imported anywhere, so this only checks it type-checks in isolation).

Run: `npm test`
Expected: PASS, all files (no dedicated test for this component; see Global Constraints).

- [ ] **Step 3: Commit**

```bash
git add components/GardenHouse.tsx
git commit -m "feat: add the garden house for the 3D garden backdrop"
```

---

### Task D2: Grass, decorative trees, and the clickable house

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `GardenHouse` (Task D1), `TreeMesh` (`components/plants/Tree.tsx`, already-existing, unchanged, reused with `stage="flower"` and `growth={1}`).
- Produces: `Garden3D({ plants }): JSX.Element`, same exported signature as before. This is the last task in this plan.

- [ ] **Step 1: Replace the file**

Replace the full contents of `components/Garden3D.tsx` with:

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, N8AO } from "@react-three/postprocessing";
import type { Group, Mesh, Object3D } from "three";
import { PlantMesh } from "@/components/PlantMesh";
import { TreeMesh } from "@/components/plants/Tree";
import { GardenHouse } from "@/components/GardenHouse";
import type { GardenPlant } from "@/lib/gardenPlants";

const COLUMNS = 3;
const SPACING = 1.6;
const GROUND_COLOR = "#fbf6ec";
const DEFAULT_COLOR = "#4f6e39";
const SWAY_SPEED = 1.1;
const SWAY_AMPLITUDE = 0.05;
const DORMANT_SWAY_AMPLITUDE = 0.012;
const SUN_COLOR = "#fff4e0";
const FILL_COLOR = "#cde3ff";
const BACKDROP_MARGIN = 2.5;
const HOUSE_SELECTION_ID = "house";
const DECORATIVE_TREE_COLOR = "#4f6e39";
const DECORATIVE_TREE_ANGLES = [0.5, 1.3, 2.6, 3.9, 5.5];
const GRASS_BLADE_COLOR = "#6f9152";
const GRASS_BLADE_ANGLES = [0.2, 0.9, 1.6, 2.1, 2.8, 3.4, 4.0, 4.6, 5.2, 5.8];
const GRASS_BLADE_RADIUS_FRACTIONS = [0.3, 0.55, 0.75, 0.4, 0.65, 0.85, 0.35, 0.6, 0.8, 0.45];

function positionFor(index: number, total: number): [number, number, number] {
  const columns = Math.min(COLUMNS, total);
  const rows = Math.ceil(total / columns);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const x = (col - (columns - 1) / 2) * SPACING;
  const z = (row - (rows - 1) / 2) * SPACING;
  return [x, 0, z];
}

function SwayingPlant({
  plant,
  position,
  phase,
  selected,
  onSelect,
}: {
  plant: GardenPlant;
  position: [number, number, number];
  phase: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<Group>(null);
  const dormant = plant.stage === "seed" || plant.stage === "wilted";
  const amplitude = dormant ? DORMANT_SWAY_AMPLITUDE : SWAY_AMPLITUDE;

  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.z = Math.sin(state.clock.elapsedTime * SWAY_SPEED + phase) * amplitude;
    }
  });

  useEffect(() => {
    if (!ref.current) return;
    ref.current.traverse((object: Object3D) => {
      if ((object as Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, []);

  return (
    <group
      ref={ref}
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      <PlantMesh
        stage={plant.stage}
        species={plant.species}
        growth={plant.growth}
        color={plant.color ?? DEFAULT_COLOR}
      />
      {selected ? (
        <Sparkles count={20} scale={0.8} size={2} speed={0.4} color={plant.color ?? DEFAULT_COLOR} />
      ) : null}
    </group>
  );
}

export function Garden3D({ plants }: { plants: GardenPlant[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.habitId === selectedId) ?? null;
  const houseSelected = selectedId === HOUSE_SELECTION_ID;
  const longestStreakPlant =
    plants.length > 0 ? plants.reduce((best, p) => (p.current > best.current ? p : best), plants[0]) : null;
  const groundRadius = Math.max(4, plants.length * 0.9);
  const sceneRadius = groundRadius + BACKDROP_MARGIN;
  const housePosition: [number, number, number] = [0, 0, -(sceneRadius - 0.8)];

  return (
    <div style={{ position: "relative", height: 420, borderRadius: 16, overflow: "hidden" }}>
      <Canvas shadows camera={{ position: [0, 4.5, 6], fov: 45 }}>
        <ambientLight intensity={0.4} />
        <directionalLight
          position={[4, 6, 4]}
          intensity={1.1}
          color={SUN_COLOR}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-groundRadius}
          shadow-camera-right={groundRadius}
          shadow-camera-top={groundRadius}
          shadow-camera-bottom={-groundRadius}
        />
        <directionalLight position={[-4, 3, -3]} intensity={0.3} color={FILL_COLOR} />
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[sceneRadius, 48]} />
          <meshStandardMaterial color={GROUND_COLOR} />
        </mesh>
        {GRASS_BLADE_ANGLES.map((angle, i) => {
          const radius = GRASS_BLADE_RADIUS_FRACTIONS[i] * sceneRadius;
          return (
            <mesh
              key={`grass-blade-${i}`}
              position={[Math.cos(angle) * radius, 0.06, Math.sin(angle) * radius]}
              rotation={[0, angle, 0.15]}
            >
              <coneGeometry args={[0.02, 0.12, 4]} />
              <meshStandardMaterial color={GRASS_BLADE_COLOR} />
            </mesh>
          );
        })}
        {DECORATIVE_TREE_ANGLES.map((angle, i) => (
          <group
            key={`decorative-tree-${i}`}
            position={[Math.cos(angle) * (sceneRadius - 0.6), 0, Math.sin(angle) * (sceneRadius - 0.6)]}
            scale={[1.3, 1.3, 1.3]}
          >
            <TreeMesh stage="flower" growth={1} color={DECORATIVE_TREE_COLOR} />
          </group>
        ))}
        <group
          position={housePosition}
          scale={[1.3, 1.3, 1.3]}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(HOUSE_SELECTION_ID);
          }}
        >
          <GardenHouse />
        </group>
        {plants.map((plant, index) => (
          <SwayingPlant
            key={plant.habitId}
            plant={plant}
            position={positionFor(index, plants.length)}
            phase={index * 0.7}
            selected={plant.habitId === selectedId}
            onSelect={() => setSelectedId(plant.habitId)}
          />
        ))}
        <OrbitControls
          enablePan={false}
          minDistance={3}
          maxDistance={Math.max(14, sceneRadius * 1.8)}
          maxPolarAngle={Math.PI / 2.1}
        />
        <EffectComposer enableNormalPass>
          <N8AO aoRadius={0.5} intensity={1.5} />
          <Bloom luminanceThreshold={0.6} luminanceSmoothing={0.2} intensity={0.5} />
          <Vignette offset={0.3} darkness={0.5} />
        </EffectComposer>
      </Canvas>
      {houseSelected ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">Your garden</p>
          <p className="hg-muted">{plants.length} {plants.length === 1 ? "habit" : "habits"} growing</p>
          {longestStreakPlant && longestStreakPlant.current > 0 ? (
            <p className="hg-muted">
              Longest streak: {longestStreakPlant.name}, {longestStreakPlant.current}{" "}
              {longestStreakPlant.current === 1 ? longestStreakPlant.unit : `${longestStreakPlant.unit}s`}
            </p>
          ) : null}
        </div>
      ) : selectedPlant ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">{selectedPlant.emoji} {selectedPlant.name}</p>
          <p className="hg-muted">
            {selectedPlant.current > 0
              ? `${selectedPlant.current} ${selectedPlant.current === 1 ? selectedPlant.unit : `${selectedPlant.unit}s`} going`
              : "not growing yet"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
```

Notes on this diff relative to the pre-existing file: `groundRadius` keeps its exact original formula and keeps driving the shadow-camera bounds unchanged, so shadow quality around the plants is unaffected by the larger backdrop. `sceneRadius` (`groundRadius + BACKDROP_MARGIN`) is strictly larger and now drives the ground's own `circleGeometry` radius, the grass/tree/house placement, and `OrbitControls`'s `maxDistance`. Grass blades and decorative trees are placed at fixed angles (not randomized per render) scaled by `sceneRadius`, so they scatter proportionally as the garden grows rather than at fixed absolute coordinates. The house sits at a fixed position directly behind the grid (`x = 0`, `z` derived from `sceneRadius`) and is wrapped in its own `<group>` with a click handler, exactly like each plant's wrapping group, using `event.stopPropagation()` the same way. Decorative trees intentionally do not cast or receive shadows (they fall outside the shadow camera's frustum, which is deliberately kept tight around `groundRadius` for shadow quality, per the Global Constraints) and are not wrapped in `SwayingPlant`, so they do not sway; this is a deliberate scope choice, not an oversight. Selection is now three-way: `houseSelected` (the sentinel), `selectedPlant` (a real habit), or neither, and the detail overlay renders the matching card, falling back to nothing when neither is selected, exactly preserving the prior two-way (`selectedPlant` or nothing) behavior as a subset.

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (unaffected); `tsc` reports no errors; `next build` compiles and `/garden` still appears among the generated routes.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add grass, decorative trees, and a clickable house to the 3D garden"
```

---

## Self-Review Notes

- Spec coverage: Task D1 covers spec section 5 (the house's geometry). Task D2 covers spec sections 2 (scene composition/radii), 3 (grass), 4 (decorative trees), and 5's remaining pieces (placement, click handling, the stats card).
- No placeholders: every step has complete, runnable code.
- Type consistency: `GardenHouse()` takes no props and is called with no props in Task D2, matching exactly. `TreeMesh`'s real signature (`{ stage, growth, color }: SpeciesMeshProps`, from the already-existing `components/plants/Tree.tsx`) is matched exactly by the `stage="flower" growth={1} color={DECORATIVE_TREE_COLOR}` call in Task D2.
- The privacy constraint from the original 3D garden spec still holds by construction: no file in this plan imports `HabitStat`; the house's stats card is computed purely from the already-minimal `GardenPlant[]` already passed into `Garden3D`.
- Out-of-scope items from the spec (interactive grass/trees, a walkable house interior, weather/day-night variation, any 2D flat grid change) have no corresponding task, confirming they were not accidentally included.
