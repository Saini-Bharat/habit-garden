# Walkable Garden W3b, The Garden Shed Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a walkable garden shed that opens full habit management (add, edit, archive, reorder, AI quick-add) in a modal panel, reusing every existing habit-management component and server action unchanged.

**Architecture:** A new static Three.js structure (`ShedStructure`) and a new panel (`ShedPanel`) that composes the already-existing `QuickAdd`/`HabitForm`/`HabitAdminRow` client components and the already-existing `actions/habits.ts` server actions, exactly as `app/habits/page.tsx` already does. `Garden3D.tsx` gains a `habits` prop and a third click-to-open sentinel alongside the house and notice board. `actions/habits.ts` gains one `revalidatePath("/garden")` line per action so edits made from inside the shed update the 3D garden immediately.

**Tech Stack:** Next.js 16 App Router, TypeScript, React Three Fiber (`@react-three/fiber`), Mongoose. No new dependencies.

## Global Constraints

- No em-dashes anywhere: commit messages, code comments, UI copy. Use commas, semicolons, parens, or split sentences.
- No AI/Claude/Anthropic branding anywhere (code, comments, commit messages, trailers).
- No new npm dependencies.
- TypeScript strict; every task must leave `npx tsc --noEmit` either fully clean or showing exactly the one deliberate checkpoint error named in that task (never any other error).
- `npm test` must show 114/114 passing after every task (no test file changes are expected in this plan).
- Privacy invariant: nothing in this plan may be reachable from `app/visit/[token]/page.tsx` or anything it imports.
- Reuse existing components/actions verbatim; this plan introduces zero new habit-management logic.

---

### Task R1: The shed structure

**Files:**
- Create: `components/ShedStructure.tsx`

**Interfaces:**
- Consumes: nothing (prop-less, like `GardenHouse` and `NoticeBoardStructure`).
- Produces: `ShedStructure()`, a React component with no props, for Task R4 to render inside `Garden3D.tsx`.

- [ ] **Step 1: Write the component**

```tsx
"use client";

const WALL_COLOR = "#9bb87d";
const ROOF_COLOR = "#6b5a3e";
const DOOR_COLOR = "#6b5a3e";
const WINDOW_COLOR = "#d7c9ac";
const WINDOW_TRIM_COLOR = "#2a2620";

const BODY_WIDTH = 1.1;
const BODY_DEPTH = 1.0;
const BODY_HEIGHT = 0.65;
const ROOF_HEIGHT = 0.08;

export function ShedStructure() {
  return (
    <group>
      <mesh position={[0, BODY_HEIGHT / 2, 0]}>
        <boxGeometry args={[BODY_WIDTH, BODY_HEIGHT, BODY_DEPTH]} />
        <meshStandardMaterial color={WALL_COLOR} />
      </mesh>
      <mesh position={[0, BODY_HEIGHT + ROOF_HEIGHT / 2, 0]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[BODY_WIDTH * 1.08, ROOF_HEIGHT, BODY_DEPTH * 1.15]} />
        <meshStandardMaterial color={ROOF_COLOR} />
      </mesh>
      <mesh position={[-0.1, BODY_HEIGHT * 0.3, BODY_DEPTH / 2 + 0.01]}>
        <boxGeometry args={[0.24, BODY_HEIGHT * 0.6, 0.02]} />
        <meshStandardMaterial color={DOOR_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.01]}>
        <boxGeometry args={[0.2, 0.2, 0.02]} />
        <meshStandardMaterial color={WINDOW_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.016]}>
        <boxGeometry args={[0.2, 0.015, 0.01]} />
        <meshStandardMaterial color={WINDOW_TRIM_COLOR} />
      </mesh>
      <mesh position={[0.32, BODY_HEIGHT * 0.58, BODY_DEPTH / 2 + 0.016]}>
        <boxGeometry args={[0.015, 0.2, 0.01]} />
        <meshStandardMaterial color={WINDOW_TRIM_COLOR} />
      </mesh>
    </group>
  );
}
```

This deliberately differs from `GardenHouse` (pyramid roof, two side windows, a chimney-like trim box) by using a single flat, slightly tilted roof box (a lean-to, not a pyramid), one window with a plus-shaped trim cross instead of two plain windows, and no chimney, matching the approved mockup.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no new errors (this file has no prop-less consumer yet, so it is only checked for its own internal type correctness).

Run: `npm test`
Expected: 114/114 passing, unchanged (this file has no test, consistent with `GardenHouse`/`NoticeBoardStructure`).

- [ ] **Step 3: Commit**

```bash
git add components/ShedStructure.tsx
git commit -m "feat: add the garden shed structure"
```

---

### Task R2: The shed's content panel

**Files:**
- Create: `components/ShedPanel.tsx`

**Interfaces:**
- Consumes: `Habit` type from `lib/habits.ts`; `QuickAdd` (`components/QuickAdd.tsx`, no props); `HabitForm` (`components/HabitForm.tsx`, props `{ action, initial?, submitLabel }`); `HabitAdminRow` (`components/HabitAdminRow.tsx`, props `{ habit, updateAction, archiveAction, upAction?, downAction? }`); `createHabitAction`, `updateHabitAction`, `archiveHabitAction`, `reorderHabitsAction` from `actions/habits.ts` (all unmodified by this task; their `revalidatePath("/garden")` addition happens in Task R3, which does not change their call signatures, so this task is unaffected by that order).
- Produces: `ShedPanel({ habits }: { habits: Habit[] })`, a React component for Task R4 to render inside `GardenPanel` in `Garden3D.tsx`.

- [ ] **Step 1: Write the component**

```tsx
"use client";

import { createHabitAction, updateHabitAction, archiveHabitAction, reorderHabitsAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import { HabitAdminRow } from "@/components/HabitAdminRow";
import { QuickAdd } from "@/components/QuickAdd";
import type { Habit } from "@/lib/habits";

export function ShedPanel({ habits }: { habits: Habit[] }) {
  const ids = habits.map((h) => h._id);

  function swapped(i: number, j: number): string[] {
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  }

  return (
    <div className="space-y-6">
      <QuickAdd />
      <section className="hg-card p-4">
        <h3 className="hg-display mb-3 text-2xl">Add a habit</h3>
        <HabitForm action={createHabitAction} submitLabel="Add" />
      </section>
      <ul className="space-y-2">
        {habits.map((h, i) => (
          <HabitAdminRow
            key={h._id}
            habit={h}
            updateAction={updateHabitAction.bind(null, h._id)}
            archiveAction={archiveHabitAction.bind(null, h._id, !h.archived)}
            upAction={i > 0 ? reorderHabitsAction.bind(null, swapped(i, i - 1)) : undefined}
            downAction={i < habits.length - 1 ? reorderHabitsAction.bind(null, swapped(i, i + 1)) : undefined}
          />
        ))}
      </ul>
    </div>
  );
}
```

This is the exact same add/edit/archive/reorder wiring `app/habits/page.tsx` already uses (same `swapped` helper, same bind arguments, same conditional `upAction`/`downAction`), just inside a client component instead of a server component. Server actions remain callable (and bindable) the same way when imported into a client component; `components/QuickAdd.tsx` already does this today by importing and directly using `createHabitAction`.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no new errors.

Run: `npm test`
Expected: 114/114 passing, unchanged (no dedicated test for this file, consistent with `NoticeBoardPanel`'s precedent).

- [ ] **Step 3: Commit**

```bash
git add components/ShedPanel.tsx
git commit -m "feat: add the garden shed's content panel"
```

---

### Task R3: Thread habits data through, and keep the garden in sync

**Files:**
- Modify: `app/garden/page.tsx`
- Modify: `components/Garden3DLoader.tsx`
- Modify: `actions/habits.ts`

**Interfaces:**
- Consumes: `listHabits(userId, opts?: { includeArchived?: boolean })` from `lib/habits.ts` (already supports `includeArchived`); `Habit` type from `lib/habits.ts`.
- Produces: `Garden3DLoader` now also accepts and forwards `habits: Habit[]`. `Garden3D` does NOT yet accept this prop (that's Task R4); this task deliberately leaves exactly one new `tsc` error, the same checkpoint technique already used between W3a's Q3 and Q4.

- [ ] **Step 1: Widen the habits fetch and pass it through, in `app/garden/page.tsx`**

Change the existing habits fetch from:

```tsx
  const habits = await listHabits(userId);
```

to:

```tsx
  const habits = await listHabits(userId, { includeArchived: true });
```

This is the only change needed to also see archived habits in the shed: `habits` already feeds `toGardenPlants(stats, habits, todayLogs)` for type/goal lookups, and `toGardenPlants` only ever looks up habit ids present in `stats` (which never includes archived habits, since `habitStats` calls the default, non-archived `listHabits(userId)` internally). Adding archived habits to this list only adds unused entries to that lookup map; it changes nothing about `toGardenPlants`'s existing output.

Then add the new prop to the existing `<Garden3DLoader>` call:

```tsx
        <Garden3DLoader
          plants={toGardenPlants(stats, habits, todayLogs)}
          today={today}
          stats={stats}
          overall={overall}
          review={review}
          habits={habits}
          fallback={<PlantGarden stats={stats} />}
        />
```

- [ ] **Step 2: Accept and forward `habits` in `components/Garden3DLoader.tsx`**

Replace the full file with:

```tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import type { Habit } from "@/lib/habits";

const Garden3D = dynamic(() => import("@/components/Garden3D").then((m) => m.Garden3D), { ssr: false });

export function Garden3DLoader({
  plants,
  today,
  stats,
  overall,
  review,
  habits,
  fallback,
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: { habits: number; totalCompleted: number; bestOverall: number };
  review: YearlyReview;
  habits: Habit[];
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? (
    <Garden3D plants={plants} today={today} stats={stats} overall={overall} review={review} habits={habits} />
  ) : (
    <>{fallback}</>
  );
}
```

- [ ] **Step 3: Add `revalidatePath("/garden")` to all four habit actions, in `actions/habits.ts`**

In each of `createHabitAction`, `updateHabitAction`, `archiveHabitAction`, and `reorderHabitsAction`, add one line immediately after the existing `revalidatePath("/habits");` line, so each function's revalidation block becomes:

```ts
  revalidatePath("/");
  revalidatePath("/habits");
  revalidatePath("/garden");
```

(Four occurrences total, one per action, each gaining the identical new third line.) This mirrors the exact fix already made for `setLogAction` in `actions/logs.ts` during W2b, for the same reason: without it, a habit added, edited, archived, or reordered from inside the shed panel would leave the 3D garden's plant grid stale until a manual refresh.

- [ ] **Step 4: Verify the deliberate single checkpoint error**

Run: `npx tsc --noEmit`
Expected: exactly ONE error, at the `<Garden3D .../>` call site inside `components/Garden3DLoader.tsx` (an excess-property or missing-prop error, because `Garden3D` does not yet declare a `habits` prop). No other error anywhere else in the project.

Run: `npm test`
Expected: 114/114 passing, unchanged.

- [ ] **Step 5: Commit**

```bash
git add app/garden/page.tsx components/Garden3DLoader.tsx actions/habits.ts
git commit -m "feat: thread habits data to the 3D scene and revalidate the garden on habit edits"
```

---

### Task R4: The shed in the scene

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `ShedStructure` (Task R1, no props), `ShedPanel` (Task R2, `{ habits: Habit[] }`), `GardenPanel` (existing, `{ title, onClose, children }`), `Habit` type from `lib/habits.ts`, the `habits` prop now passed in by `Garden3DLoader` (Task R3).
- Produces: `Garden3D` now accepts and renders the shed; this resolves the one `tsc` error left open by Task R3.

- [ ] **Step 1: Replace the full file**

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
import { NoticeBoardStructure } from "@/components/NoticeBoardStructure";
import { ShedStructure } from "@/components/ShedStructure";
import { GardenPanel } from "@/components/GardenPanel";
import { NoticeBoardPanel } from "@/components/NoticeBoardPanel";
import { ShedPanel } from "@/components/ShedPanel";
import { setLogAction } from "@/actions/logs";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import type { Habit } from "@/lib/habits";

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
const NOTICE_BOARD_SELECTION_ID = "notice-board";
const NOTICE_BOARD_ANGLE = 2;
const NOTICE_BOARD_COLLISION_RADIUS = 0.5;
const SHED_SELECTION_ID = "shed";
const SHED_ANGLE = 3.25;
const SHED_COLLISION_RADIUS = 0.75;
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
type OverallStats = { habits: number; totalCompleted: number; bestOverall: number };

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

export function Garden3D({
  plants,
  today,
  stats,
  overall,
  review,
  habits,
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: OverallStats;
  review: YearlyReview;
  habits: Habit[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.habitId === selectedId) ?? null;
  const houseSelected = selectedId === HOUSE_SELECTION_ID;
  const noticeBoardSelected = selectedId === NOTICE_BOARD_SELECTION_ID;
  const shedSelected = selectedId === SHED_SELECTION_ID;
  const longestStreakPlant =
    plants.length > 0 ? plants.reduce((best, p) => (p.current > best.current ? p : best), plants[0]) : null;
  const groundRadius = Math.max(4, plants.length * 0.9);
  const sceneRadius = groundRadius + BACKDROP_MARGIN;
  const housePosition: [number, number, number] = [0, 0, -(sceneRadius - 0.8)];
  const noticeBoardPosition: [number, number, number] = [
    Math.cos(NOTICE_BOARD_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(NOTICE_BOARD_ANGLE) * (sceneRadius - 0.6),
  ];
  const shedPosition: [number, number, number] = [
    Math.cos(SHED_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(SHED_ANGLE) * (sceneRadius - 0.6),
  ];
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
    { x: noticeBoardPosition[0], z: noticeBoardPosition[2], radius: NOTICE_BOARD_COLLISION_RADIUS },
    { x: shedPosition[0], z: shedPosition[2], radius: SHED_COLLISION_RADIUS },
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
        <group
          position={noticeBoardPosition}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(NOTICE_BOARD_SELECTION_ID);
          }}
        >
          <NoticeBoardStructure />
        </group>
        <group
          position={shedPosition}
          scale={[1.3, 1.3, 1.3]}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(SHED_SELECTION_ID);
          }}
        >
          <ShedStructure />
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
      {noticeBoardSelected ? (
        <GardenPanel title="Stats and yearly review" onClose={() => setSelectedId(null)}>
          <NoticeBoardPanel stats={stats} overall={overall} review={review} today={today} />
        </GardenPanel>
      ) : shedSelected ? (
        <GardenPanel title="Manage your habits" onClose={() => setSelectedId(null)}>
          <ShedPanel habits={habits} />
        </GardenPanel>
      ) : houseSelected ? (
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

This adds, relative to the current file: the `habits: Habit[]` prop and its import; the `ShedStructure`/`ShedPanel` imports; the `SHED_SELECTION_ID`/`SHED_ANGLE`/`SHED_COLLISION_RADIUS` constants; the `shedSelected` derived boolean; the `shedPosition` calculation (same `sceneRadius`-derived pattern as the notice board); the shed's obstacle entry; the shed's `<group>` with its click handler (scaled `1.3` like the house, since `ShedStructure`, like `GardenHouse`, is modeled at roughly human-adjacent scale rather than the notice board's already-tall post-and-board scale); and one new branch in the overlay conditional. The pre-existing house and per-plant branches are otherwise untouched, only re-chained.

`SHED_ANGLE = 3.25` places the shed in the middle of the existing gap between the decorative trees at angles `2.6` and `3.9`, roughly `0.65` radians from each, comfortably clear of the house (whose fixed position corresponds to a polar angle of roughly `4.712`, over `1.4` radians away) and the notice board (`NOTICE_BOARD_ANGLE = 2`, over `1.2` radians away). This keeps the shed's collision circle from overlapping any neighboring structure's even in the smallest gardens, where `sceneRadius` is clamped to its floor.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: 0 errors (the one error left open by Task R3 is now resolved).

Run: `npm test`
Expected: 114/114 passing.

Run: `npm run build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add the garden shed to the walkable garden"
```
