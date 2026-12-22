# Walkable Garden W2b: In-World Logging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the owner log a habit by walking up to its plant and clicking a real 3D control, with no change to click-to-select, the house, or any species/geometry file.

**Architecture:** Two new presentational 3D components (a checkbox toggle, a quantity stepper) built from primitives plus drei's already-installed `Billboard`/`Text`. `SwayingPlant` (inside `components/Garden3D.tsx`) splits into a static outer group (position, click-to-select) wrapping an unchanged swaying inner group and a new proximity-gated `Billboard`. The avatar's position is lifted to a ref shared with every plant. `SwayingPlant` calls the existing `setLogAction` directly; one line is added to that action so the garden page actually reflects the change.

**Tech Stack:** Same as the existing 3D garden; `Billboard` and `Text` (both already part of the installed `@react-three/drei`) confirmed working together via a build spike before this plan was written. No new dependencies.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/PlantGarden.tsx`, `lib/gardenPlants.ts`, or `app/visit/[token]/page.tsx`.
- Click-to-select on plants and the house, and the house's own stats card, must keep working exactly as before.
- The billboarded controls must never be nested inside the plant's swaying group; they must sit in a sibling that is unaffected by that group's `rotation.z` sway animation.
- None of `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`, or the rendering changes to `components/Garden3D.tsx` have a dedicated unit test (WebGL has no meaningful headless test here). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the proximity math, the restructured `SwayingPlant`, and the `setLogAction` call sites for correctness.

---

### Task O1: The checkbox toggle button

**Files:**
- Create: `components/HabitToggleButton.tsx`

**Interfaces:**
- Produces: `export function HabitToggleButton({ done, onToggle }: { done: boolean; onToggle: () => void }): JSX.Element`. Purely presentational; knows nothing about `setLogAction`, habit ids, or dates. Consumed by `components/Garden3D.tsx` (Task O4).

- [ ] **Step 1: Implement**

Create `components/HabitToggleButton.tsx`:

```tsx
"use client";

const DONE_COLOR = "#4f6e39";
const PENDING_COLOR = "#d7c9ac";
const CHECK_COLOR = "#fbf6ec";

export function HabitToggleButton({ done, onToggle }: { done: boolean; onToggle: () => void }) {
  return (
    <group
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <mesh>
        <circleGeometry args={[0.18, 20]} />
        <meshStandardMaterial color={done ? DONE_COLOR : PENDING_COLOR} />
      </mesh>
      {done ? (
        <group position={[0, 0, 0.01]}>
          <mesh position={[-0.04, 0.01, 0]} rotation={[0, 0, 0.9]}>
            <boxGeometry args={[0.03, 0.12, 0.01]} />
            <meshStandardMaterial color={CHECK_COLOR} />
          </mesh>
          <mesh position={[0.03, 0.04, 0]} rotation={[0, 0, -0.6]}>
            <boxGeometry args={[0.03, 0.2, 0.01]} />
            <meshStandardMaterial color={CHECK_COLOR} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
```

A colored disc (green when done, pale tan when not), with a checkmark built from two crossed thin boxes shown only when done, matching the same hand-built-icon approach as every other glyph in this app.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (not yet imported anywhere, so this only checks it type-checks in isolation).

Run: `npm test`
Expected: PASS, all files (no dedicated test for this component; see Global Constraints).

- [ ] **Step 3: Commit**

```bash
git add components/HabitToggleButton.tsx
git commit -m "feat: add the habit toggle button for in-world logging"
```

---

### Task O2: The quantity stepper

**Files:**
- Create: `components/HabitStepperButtons.tsx`

**Interfaces:**
- Produces: `export function HabitStepperButtons({ value, goal, unit, onChange }: { value: number; goal?: number; unit?: string; onChange: (next: number) => void }): JSX.Element`. Purely presentational. Consumed by `components/Garden3D.tsx` (Task O4).

- [ ] **Step 1: Implement**

Create `components/HabitStepperButtons.tsx`:

```tsx
"use client";

import { Text } from "@react-three/drei";

const BUTTON_COLOR = "#8a6fa8";
const TEXT_COLOR = "#2a2620";
const ICON_COLOR = "#fbf6ec";

export function HabitStepperButtons({
  value,
  goal,
  unit,
  onChange,
}: {
  value: number;
  goal?: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <group>
      <group
        position={[-0.3, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onChange(Math.max(0, value - 1));
        }}
      >
        <mesh>
          <circleGeometry args={[0.14, 16]} />
          <meshStandardMaterial color={BUTTON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.01]}>
          <boxGeometry args={[0.14, 0.025, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
      </group>
      <Text position={[0, 0, 0.01]} fontSize={0.14} color={TEXT_COLOR} anchorX="center" anchorY="middle">
        {goal ? `${value}/${goal}` : `${value}`}
        {unit ? ` ${unit}` : ""}
      </Text>
      <group
        position={[0.3, 0, 0]}
        onClick={(event) => {
          event.stopPropagation();
          onChange(value + 1);
        }}
      >
        <mesh>
          <circleGeometry args={[0.14, 16]} />
          <meshStandardMaterial color={BUTTON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.011]}>
          <boxGeometry args={[0.14, 0.025, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
        <mesh position={[0, 0, 0.011]}>
          <boxGeometry args={[0.025, 0.14, 0.01]} />
          <meshStandardMaterial color={ICON_COLOR} />
        </mesh>
      </group>
    </group>
  );
}
```

A minus disc, a live number (`value/goal unit` when the habit has a goal, otherwise just `value unit`) rendered with drei's `Text`, and a plus disc. The minus button clamps at zero, mirroring `components/QuantityStepper.tsx`'s existing behavior on the "Today" page.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 3: Commit**

```bash
git add components/HabitStepperButtons.tsx
git commit -m "feat: add the quantity stepper for in-world logging"
```

---

### Task O3: Revalidate the garden page, thread today's date

**Files:**
- Modify: `actions/logs.ts`
- Modify: `components/Garden3DLoader.tsx`
- Modify: `app/garden/page.tsx`

**Interfaces:**
- Produces: `Garden3DLoader` gaining a required `today: string` prop, passed through to `Garden3D`. `setLogAction` additionally revalidating `/garden`.

- [ ] **Step 1: Add the missing revalidation**

In `actions/logs.ts`, find this exact block:

```ts
  revalidatePath("/");
  revalidatePath("/stats");
}
```

Replace it with:

```ts
  revalidatePath("/");
  revalidatePath("/stats");
  revalidatePath("/garden");
}
```

- [ ] **Step 2: Thread `today` through the loader**

Replace the full contents of `components/Garden3DLoader.tsx` with:

```tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { GardenPlant } from "@/lib/gardenPlants";

const Garden3D = dynamic(() => import("@/components/Garden3D").then((m) => m.Garden3D), { ssr: false });

export function Garden3DLoader({
  plants,
  today,
  fallback,
}: {
  plants: GardenPlant[];
  today: string;
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? <Garden3D plants={plants} today={today} /> : <>{fallback}</>;
}
```

- [ ] **Step 3: Pass `today` from the page**

In `app/garden/page.tsx`, find this exact line:

```tsx
        <Garden3DLoader plants={toGardenPlants(stats, habits, todayLogs)} fallback={<PlantGarden stats={stats} />} />
```

Replace it with:

```tsx
        <Garden3DLoader plants={toGardenPlants(stats, habits, todayLogs)} today={today} fallback={<PlantGarden stats={stats} />} />
```

No other line in `app/garden/page.tsx` changes.

- [ ] **Step 4: Verify**

Run: `npm test && npx tsc --noEmit`
Expected: `npm test` passes every file. `tsc` will report an error at this point: `Garden3D` does not yet accept a `today` prop (that lands in Task O4). This is expected; do not attempt to fix it in this task. If `tsc` reports anything else, investigate before proceeding.

- [ ] **Step 5: Commit**

```bash
git add actions/logs.ts components/Garden3DLoader.tsx app/garden/page.tsx
git commit -m "feat: revalidate the garden page and thread today's date to the 3D scene"
```

---

### Task O4: Proximity, the restructured SwayingPlant, and wiring the buttons

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `HabitToggleButton` (Task O1), `HabitStepperButtons` (Task O2), `setLogAction` (`actions/logs.ts`, already existing, now also revalidating `/garden` per Task O3), `Billboard` (`@react-three/drei`).
- Produces: `Garden3D({ plants, today }: { plants: GardenPlant[]; today: string }): JSX.Element`. This is the last task in this plan; it resolves the `tsc` error left open at the end of Task O3.

- [ ] **Step 1: Replace the file**

Replace the full contents of `components/Garden3D.tsx` with:

```tsx
"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, N8AO } from "@react-three/postprocessing";
import type { Group, Mesh, Object3D } from "three";
import { Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { RefObject } from "react";
import { PlantMesh } from "@/components/PlantMesh";
import { TreeMesh } from "@/components/plants/Tree";
import { GardenHouse } from "@/components/GardenHouse";
import { GardenAvatar } from "@/components/GardenAvatar";
import { MobileJoystick } from "@/components/MobileJoystick";
import { HabitToggleButton } from "@/components/HabitToggleButton";
import { HabitStepperButtons } from "@/components/HabitStepperButtons";
import { setLogAction } from "@/actions/logs";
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
const AVATAR_SPEED = 2.5;
const AVATAR_RADIUS = 0.25;
const PLANT_COLLISION_RADIUS = 0.4;
const TREE_COLLISION_RADIUS = 0.55;
const HOUSE_COLLISION_RADIUS = 0.9;
const INTERACTION_RADIUS = 1;

type Obstacle = { x: number; z: number; radius: number };
type JoystickInput = { x: number; z: number };
type AvatarPosition = { x: number; z: number };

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
  avatarPosition,
  today,
}: {
  plant: GardenPlant;
  position: [number, number, number];
  phase: number;
  selected: boolean;
  onSelect: () => void;
  avatarPosition: RefObject<AvatarPosition>;
  today: string;
}) {
  const swayRef = useRef<Group>(null);
  const [inRange, setInRange] = useState(false);
  const [pending, startTransition] = useTransition();
  const dormant = plant.stage === "seed" || plant.stage === "wilted";
  const amplitude = dormant ? DORMANT_SWAY_AMPLITUDE : SWAY_AMPLITUDE;

  useFrame((state) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(state.clock.elapsedTime * SWAY_SPEED + phase) * amplitude;
    }
    const distance = Math.hypot(avatarPosition.current.x - position[0], avatarPosition.current.z - position[2]);
    const nowInRange = distance < INTERACTION_RADIUS;
    if (nowInRange !== inRange) setInRange(nowInRange);
  });

  useEffect(() => {
    if (!swayRef.current) return;
    swayRef.current.traverse((object: Object3D) => {
      if ((object as Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, []);

  function logToday(value: boolean | number) {
    if (pending) return;
    startTransition(() => {
      void setLogAction({ habitId: plant.habitId, date: today, type: plant.type, value, goal: plant.goal });
    });
  }

  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
    >
      <group ref={swayRef}>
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
      {inRange ? (
        <Billboard position={[0, 1.6, 0]}>
          {plant.type === "checkbox" ? (
            <HabitToggleButton done={!!plant.todayValue} onToggle={() => logToday(!plant.todayValue)} />
          ) : (
            <HabitStepperButtons
              value={typeof plant.todayValue === "number" ? plant.todayValue : 0}
              goal={plant.goal}
              unit={plant.unit}
              onChange={(next) => logToday(next)}
            />
          )}
        </Billboard>
      ) : null}
    </group>
  );
}

function WalkingAvatar({
  spawn,
  obstacles,
  boundaryRadius,
  joystick,
  controlsRef,
  avatarPosition,
}: {
  spawn: [number, number, number];
  obstacles: Obstacle[];
  boundaryRadius: number;
  joystick: RefObject<JoystickInput>;
  controlsRef: RefObject<OrbitControlsImpl | null>;
  avatarPosition: RefObject<AvatarPosition>;
}) {
  const ref = useRef<Group>(null);
  const pressed = useRef<Set<string>>(new Set());
  const { camera } = useThree();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => pressed.current.add(event.key.toLowerCase());
    const onKeyUp = (event: KeyboardEvent) => pressed.current.delete(event.key.toLowerCase());
    const onBlur = () => pressed.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  useEffect(() => {
    if (!ref.current) return;
    ref.current.traverse((object: Object3D) => {
      if ((object as Mesh).isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
      }
    });
  }, []);

  // Intentionally mount-only: spawn/controlsRef are deliberately omitted so
  // this never re-runs on a later render and overwrites the per-frame
  // follow target set inside useFrame below.
  useEffect(() => {
    if (!controlsRef.current) return;
    controlsRef.current.target.set(spawn[0], 0.5, spawn[2]);
    controlsRef.current.update();
  }, []);

  useFrame((_, delta) => {
    if (!ref.current) return;
    const move = new Vector3();
    if (pressed.current.has("w") || pressed.current.has("arrowup")) move.z -= 1;
    if (pressed.current.has("s") || pressed.current.has("arrowdown")) move.z += 1;
    if (pressed.current.has("a") || pressed.current.has("arrowleft")) move.x -= 1;
    if (pressed.current.has("d") || pressed.current.has("arrowright")) move.x += 1;
    move.x += joystick.current.x;
    move.z += joystick.current.z;
    if (move.lengthSq() === 0) return;
    move.normalize().multiplyScalar(AVATAR_SPEED * delta);

    const nextX = ref.current.position.x + move.x;
    const nextZ = ref.current.position.z + move.z;
    const withinBounds = Math.hypot(nextX, nextZ) <= boundaryRadius;
    const blocked = obstacles.some((o) => Math.hypot(nextX - o.x, nextZ - o.z) < o.radius + AVATAR_RADIUS);
    if (!withinBounds || blocked) return;

    ref.current.position.x = nextX;
    ref.current.position.z = nextZ;
    ref.current.rotation.y = Math.atan2(move.x, move.z);
    avatarPosition.current.x = nextX;
    avatarPosition.current.z = nextZ;

    camera.position.x += move.x;
    camera.position.z += move.z;
    if (controlsRef.current) {
      controlsRef.current.target.set(ref.current.position.x, 0.5, ref.current.position.z);
      controlsRef.current.update();
    }
  });

  return (
    <group ref={ref} position={spawn}>
      <GardenAvatar />
    </group>
  );
}

export function Garden3D({ plants, today }: { plants: GardenPlant[]; today: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.habitId === selectedId) ?? null;
  const houseSelected = selectedId === HOUSE_SELECTION_ID;
  const longestStreakPlant =
    plants.length > 0 ? plants.reduce((best, p) => (p.current > best.current ? p : best), plants[0]) : null;
  const groundRadius = Math.max(4, plants.length * 0.9);
  const sceneRadius = groundRadius + BACKDROP_MARGIN;
  const housePosition: [number, number, number] = [0, 0, -(sceneRadius - 0.8)];
  const avatarSpawn: [number, number, number] = [sceneRadius * 0.3, 0, sceneRadius * 0.3];
  const plantPositions = plants.map((_, index) => positionFor(index, plants.length));
  const decorativeTreePositions: [number, number, number][] = DECORATIVE_TREE_ANGLES.map((angle) => [
    Math.cos(angle) * (sceneRadius - 0.6),
    0,
    Math.sin(angle) * (sceneRadius - 0.6),
  ]);
  const obstacles: Obstacle[] = [
    ...plantPositions.map(([x, , z]) => ({ x, z, radius: PLANT_COLLISION_RADIUS })),
    ...decorativeTreePositions.map(([x, , z]) => ({ x, z, radius: TREE_COLLISION_RADIUS })),
    { x: housePosition[0], z: housePosition[2], radius: HOUSE_COLLISION_RADIUS },
  ];
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const joystick = useRef<JoystickInput>({ x: 0, z: 0 });
  const avatarPosition = useRef<AvatarPosition>({ x: avatarSpawn[0], z: avatarSpawn[2] });

  return (
    <div style={{ position: "relative", height: 420, borderRadius: 16, overflow: "hidden" }}>
      <Canvas shadows camera={{ position: [avatarSpawn[0], 4.5, avatarSpawn[2] + 6], fov: 45 }}>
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
        {decorativeTreePositions.map((position, i) => (
          <group key={`decorative-tree-${i}`} position={position} scale={[1.3, 1.3, 1.3]}>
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
            position={plantPositions[index]}
            phase={index * 0.7}
            selected={plant.habitId === selectedId}
            onSelect={() => setSelectedId(plant.habitId)}
            avatarPosition={avatarPosition}
            today={today}
          />
        ))}
        <WalkingAvatar
          spawn={avatarSpawn}
          obstacles={obstacles}
          boundaryRadius={sceneRadius - 0.3}
          joystick={joystick}
          controlsRef={controlsRef}
          avatarPosition={avatarPosition}
        />
        <OrbitControls
          ref={controlsRef}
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
      <MobileJoystick inputRef={joystick} />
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

Notes on this diff relative to the pre-existing file: `WalkingAvatar` gains one new prop (`avatarPosition`) and writes the avatar's `x`/`z` into it right alongside the existing `ref.current.position` update, using the exact same `nextX`/`nextZ` values, so the shared position is never a frame stale relative to the avatar's own rendered position. `SwayingPlant`'s outer `<group>` keeps the exact `position`/`onClick` it always had; what moved is that `PlantMesh`/`Sparkles` now live inside a nested `swayRef`-bound group (previously the outer group itself carried both the ref and the position), and a new `Billboard` sibling, gated by the new `inRange` state, is added alongside it, so the billboard's "face the camera" rotation is never composed with the plant's own sway rotation. `Garden3D`'s own top-level JSX (lighting, ground, grass, decorative trees, the house, `OrbitControls`, `EffectComposer`, the two detail-card overlays) is otherwise unchanged; only the `SwayingPlant` call site gains two new props (`avatarPosition`, `today`) and `WalkingAvatar`'s call site gains one (`avatarPosition`).

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green, including the `tsc` error Task O3 deliberately left open. `/garden` still appears among the generated routes.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: let the owner log habits by walking up to plants"
```

---

## Self-Review Notes

- Spec coverage: Task O1 covers spec section 4's checkbox control. Task O2 covers section 4's quantity control. Task O3 covers section 5 (the one existing-code fix) and the `today` plumbing. Task O4 covers section 2 (the `SwayingPlant` restructuring), section 3 (proximity), and the rest of section 4 (wiring both controls to `setLogAction`).
- No placeholders: every step has complete, runnable code.
- Type consistency: `HabitToggleButton`'s `{ done, onToggle }` and `HabitStepperButtons`'s `{ value, goal, unit, onChange }` (Tasks O1-O2) match exactly how Task O4's `SwayingPlant` calls each one. `Garden3DLoader`'s new `today: string` prop (Task O3) matches `Garden3D`'s new `{ plants, today }` signature (Task O4); the deliberate, documented `tsc` error between Task O3 and Task O4 is the concrete proof these two tasks' interfaces agree, not an assumption.
- The privacy constraint from the original 3D garden spec still holds by construction: no file in this plan imports `HabitStat`; `SwayingPlant`'s calls to `setLogAction` use only fields already present on `GardenPlant` (extended in W2a specifically for this purpose).
- Out-of-scope items from the spec (resolving overlapping interaction zones, house interactions beyond its existing click-for-stats behavior, walkable garden visits) have no corresponding task, confirming they were not accidentally included.
