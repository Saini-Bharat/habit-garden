# 3D Garden Phase B: Ambient Effects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add continuous wind sway and click-triggered particle sparkles to the 3D garden scene, with no change to any species geometry or the view model.

**Architecture:** `components/Garden3D.tsx` gains a small internal `SwayingPlant` component (one `useFrame`-driven sway per rendered plant) and a conditionally-rendered `Sparkles` cluster tied to the existing `selectedId` state. No other file changes.

**Tech Stack:** Same as the existing 3D garden (`three`, `@react-three/fiber`, `@react-three/drei`); no new dependencies. `useFrame` and `Sparkles` confirmed present and correctly typed in the installed versions via a build spike before this plan was written.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx`, any file in `components/plants/`, or `lib/gardenPlants.ts`. The sway and sparkle effects live entirely inside `components/Garden3D.tsx`.
- Dormant plants (`seed`/`wilted`) sway at a visibly smaller amplitude than thriving plants (`sprout`/`leaf`/`flower`), not the same amplitude.
- The sparkle cluster's lifetime is tied exactly to `selectedId` (the same state the detail card already uses); no new timers or state.
- `components/Garden3D.tsx` has no dedicated unit test (WebGL does not exist in this project's Vitest/jsdom environment). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the sway and sparkle logic for correctness.

---

### Task B1: Wind sway and click-triggered sparkles

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `PlantMesh` (`components/PlantMesh.tsx`, unchanged signature), `GardenPlant` (`lib/gardenPlants.ts`, unchanged), `useFrame` (`@react-three/fiber`), `Sparkles` (`@react-three/drei`).
- Produces: `Garden3D({ plants }): JSX.Element`, same exported signature as before. This is the only task in this plan; nothing else consumes it.

- [ ] **Step 1: Replace the file**

Replace the full contents of `components/Garden3D.tsx` with:

```tsx
"use client";

import { useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sparkles } from "@react-three/drei";
import type { Group } from "three";
import { PlantMesh } from "@/components/PlantMesh";
import type { GardenPlant } from "@/lib/gardenPlants";

const COLUMNS = 3;
const SPACING = 1.6;
const GROUND_COLOR = "#fbf6ec";
const DEFAULT_COLOR = "#4f6e39";
const SWAY_SPEED = 1.1;
const SWAY_AMPLITUDE = 0.05;
const DORMANT_SWAY_AMPLITUDE = 0.012;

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
  const selected = plants.find((p) => p.habitId === selectedId) ?? null;

  return (
    <div style={{ position: "relative", height: 420, borderRadius: 16, overflow: "hidden" }}>
      <Canvas camera={{ position: [0, 4.5, 6], fov: 45 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[4, 6, 4]} intensity={0.9} />
        <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[Math.max(4, plants.length * 0.9), 48]} />
          <meshStandardMaterial color={GROUND_COLOR} />
        </mesh>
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
        <OrbitControls enablePan={false} minDistance={3} maxDistance={14} maxPolarAngle={Math.PI / 2.1} />
      </Canvas>
      {selected ? (
        <div
          className="hg-card absolute bottom-3 left-3 p-3 text-sm"
          onClick={() => setSelectedId(null)}
          role="button"
          tabIndex={0}
        >
          <p className="font-semibold">{selected.emoji} {selected.name}</p>
          <p className="hg-muted">
            {selected.current > 0
              ? `${selected.current} ${selected.current === 1 ? selected.unit : `${selected.unit}s`} going`
              : "not growing yet"}
          </p>
        </div>
      ) : null}
    </div>
  );
}
```

This is a behavior-preserving extension of the existing file: the grid layout (`positionFor`), lighting, ground plane, `OrbitControls`, click-to-select, and the detail overlay card are all unchanged. The only new behavior is (1) each plant's wrapping group now swaying continuously via `useFrame`, with `phase = index * 0.7` giving each plant a different point in the sine wave so they don't move in unison, and amplitude reduced for dormant plants; and (2) a `Sparkles` cluster rendered inside a plant's group exactly when that plant is `selected`, using the same color logic (`plant.color ?? DEFAULT_COLOR`) already used for its geometry.

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (no test depends on `Garden3D.tsx`, so none should change); `tsc` reports no errors; `next build` compiles and `/garden` still appears among the generated routes.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add wind sway and click-triggered sparkles to the 3D garden"
```

---

## Self-Review Notes

- Spec coverage: this single task covers spec section 2 (wind sway) and section 3 (click-triggered sparkles) in full; section 4's boundary (only `Garden3D.tsx` changes) is satisfied by construction, since this plan has exactly one task touching exactly one file.
- No placeholders: the step has complete, runnable code.
- Type consistency: `SwayingPlant`'s props (`plant`, `position`, `phase`, `selected`, `onSelect`) are all used consistently within the single replacement file; `PlantMesh`'s call signature (`stage`, `species`, `growth`, `color`) is unchanged from the current file, so no cross-file signature drift is possible in a plan this small.
- Out-of-scope items (a "leveled up" particle burst, shadows/lighting/post-processing, the full environment) have no corresponding task, confirming they were not accidentally included.
