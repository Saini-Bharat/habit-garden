# 3D Garden Phase C: Lighting and Post-Processing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add real shadow mapping, a warm two-light setup, and bloom/vignette/ambient-occlusion post-processing to the 3D garden scene, with no change to any species geometry or the view model.

**Architecture:** `components/Garden3D.tsx` gains: `shadows` on `Canvas`; a warm shadow-casting sun light plus a cool fill light; a `receiveShadow` ground plane; a `useEffect` in `SwayingPlant` that traverses its own subtree once after mount to apply `castShadow`/`receiveShadow` to every plant mesh (so no species file needs editing); and an `EffectComposer` with `N8AO`, `Bloom`, and `Vignette` as the last child inside `Canvas`.

**Tech Stack:** `@react-three/postprocessing@3.2.2` (new dependency, already installed and committed with the spec), plus the existing `three`/`@react-three/fiber`/`@react-three/drei`. Confirmed compatible with this project's installed versions and confirmed working (shadow mapping, the traverse-based shadow-casting technique, and the full `EffectComposer` stack together) via a build spike before this plan was written.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx` or any file in `components/plants/`. Shadow-casting is applied via the traverse technique in `components/Garden3D.tsx`, not by editing any species file's individual `<mesh>` elements.
- No change to `lib/gardenPlants.ts`.
- `components/Garden3D.tsx` has no dedicated unit test (WebGL does not exist in this project's Vitest/jsdom environment). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the lighting setup, the shadow-casting traverse logic, and the `EffectComposer`'s configuration for correctness.

---

### Task C1: Shadows, warm lighting, and post-processing

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `PlantMesh` (`components/PlantMesh.tsx`, unchanged signature), `GardenPlant` (`lib/gardenPlants.ts`, unchanged), `EffectComposer`/`Bloom`/`Vignette`/`N8AO` (`@react-three/postprocessing`).
- Produces: `Garden3D({ plants }): JSX.Element`, same exported signature as before. This is the only task in this plan; nothing else consumes it.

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
  const selected = plants.find((p) => p.habitId === selectedId) ?? null;
  const groundRadius = Math.max(4, plants.length * 0.9);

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
          <circleGeometry args={[groundRadius, 48]} />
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
        <EffectComposer enableNormalPass>
          <N8AO aoRadius={0.5} intensity={1.5} />
          <Bloom luminanceThreshold={0.6} luminanceSmoothing={0.2} intensity={0.5} />
          <Vignette offset={0.3} darkness={0.5} />
        </EffectComposer>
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

This is an additive extension of the existing file: `positionFor`, the sway logic, the click-to-select state, and the detail overlay card are all unchanged. The new behavior is (1) `Canvas` gains `shadows`; (2) the single `directionalLight` becomes a warm, shadow-casting sun with shadow-camera bounds sized to `groundRadius` (the same value already used for the ground's own `circleGeometry` radius, so the shadow frustum always matches the visible ground), plus a second, dimmer, cooler-toned `directionalLight` with no shadow of its own (a fill light only); (3) the ground mesh gains `receiveShadow`; (4) `SwayingPlant` gains a mount-only `useEffect` that traverses its own group and marks every mesh it finds as `castShadow`/`receiveShadow`, so no species file needs to be touched; (5) an `EffectComposer` with `enableNormalPass` (required by `N8AO`) wraps `N8AO`, `Bloom`, and `Vignette`, added as the last child inside `Canvas`.

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (unaffected); `tsc` reports no errors; `next build` compiles and `/garden` still appears among the generated routes.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add shadows, warm lighting, and post-processing to the 3D garden"
```

---

## Self-Review Notes

- Spec coverage: this single task covers spec section 2 (shadows and lighting) and section 3 (post-processing) in full; section 4's boundary (only `Garden3D.tsx` plus the already-committed dependency bump) is satisfied by construction.
- No placeholders: the step has complete, runnable code.
- Type consistency: `SwayingPlant`'s props are unchanged from Phase B except for the added shadow-casting `useEffect`, which introduces no new props; `PlantMesh`'s call signature (`stage`, `species`, `growth`, `color`) is unchanged.
- Out-of-scope items (the full environment, any further post-processing effects, changes to the 2D flat grid) have no corresponding task, confirming they were not accidentally included.
