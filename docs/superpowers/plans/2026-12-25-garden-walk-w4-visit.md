# Walkable Garden W4, Visitor Walks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an anonymous visitor on `/visit/[token]` walk around the owner's garden in 3D, read-only: movement, camera, the house, and plants, with no habit logging and no notice board, shed, or coach mailbox.

**Architecture:** Extract the owner's avatar-movement and camera-follow logic (`WalkingAvatar`, `positionFor`, and their supporting types), which never touches habit data, into a new shared `components/GardenWalk.tsx`. Build a new, read-only `components/VisitGarden3D.tsx` on top of it that takes a narrower `VisitPlant[]` type (not the full `GardenPlant[]`), deliberately excluding the `todayValue`/`goal`/`type` fields `GardenPlant` carries, and never imports anything that touches `HabitStat`, `Habit`, or a mutating server action. This narrowing is defense in depth: `VisitGarden3DLoader`/`VisitGarden3D` are client components, so whatever shape crosses the server-to-client boundary in `app/visit/[token]/page.tsx` gets serialized into the page's payload regardless of whether it's actually rendered; a narrower prop type makes it a type error, not just a current-behavior coincidence, for a future change to accidentally ship per-day completion data to this page. Wire it into `/visit/[token]` behind the same WebGL-detection/fallback pattern the owner's `/garden` page already uses, with the existing flat grid staying as the fallback.

**Tech Stack:** Next.js 16 App Router, TypeScript, React Three Fiber (`@react-three/fiber`), `@react-three/drei`, `@react-three/postprocessing`. No new dependencies.

## Global Constraints

- No em-dashes anywhere: commit messages, code comments, UI copy. Use commas, semicolons, parens, or split sentences.
- No AI/Claude/Anthropic branding anywhere (code, comments, commit messages, trailers).
- No new npm dependencies.
- TypeScript strict; every task must leave `npx tsc --noEmit` fully clean.
- `npm test` must show 114/114 passing after every task.
- The core privacy requirement of this whole increment: `components/VisitGarden3D.tsx` must never import `HabitStat` (`lib/stats.ts`), `Habit` (`lib/habits.ts`), `setLogAction` (`actions/logs.ts`), or any of `GardenPanel`, `NoticeBoardPanel`, `NoticeBoardStructure`, `ShedPanel`, `ShedStructure`, `CoachPanel`, `CoachMailboxStructure`. Every task touching this file must grep-verify this explicitly, not just visually skim it.
- The `GardenWalk.tsx` extraction (Task 1) must be behavior-preserving for the owner's existing walkable garden: no change to movement, camera-follow, or collision behavior, verified by a careful line-for-line comparison against the pre-extraction code, not just "it compiles."

---

### Task 1: Extract the shared movement code

**Files:**
- Create: `components/GardenWalk.tsx`
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Produces: `positionFor(index: number, total: number): [number, number, number]`, `WalkingAvatar({ spawn, obstacles, boundaryRadius, joystick, controlsRef, avatarPosition })`, and the exported types `Obstacle`, `JoystickInput`, `AvatarPosition`, for Task 2's `VisitGarden3D.tsx` and the refactored `Garden3D.tsx` to both import.
- Consumes (within the new file): `GardenAvatar` (`components/GardenAvatar.tsx`, no props), React Three Fiber's `useFrame`/`useThree`, `three`'s `Vector3`, and `three-stdlib`'s `OrbitControls` type. None of this touches habit data.

- [ ] **Step 1: Write `components/GardenWalk.tsx`**

```tsx
"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group, Mesh, Object3D } from "three";
import { Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { RefObject } from "react";
import { GardenAvatar } from "@/components/GardenAvatar";

const COLUMNS = 3;
const SPACING = 1.6;
const AVATAR_SPEED = 2.5;
const AVATAR_RADIUS = 0.25;

export type Obstacle = { x: number; z: number; radius: number };
export type JoystickInput = { x: number; z: number };
export type AvatarPosition = { x: number; z: number };

export function positionFor(index: number, total: number): [number, number, number] {
  const columns = Math.min(COLUMNS, total);
  const rows = Math.ceil(total / columns);
  const col = index % columns;
  const row = Math.floor(index / columns);
  const x = (col - (columns - 1) / 2) * SPACING;
  const z = (row - (rows - 1) / 2) * SPACING;
  return [x, 0, z];
}

export function WalkingAvatar({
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
```

This is `positionFor` and `WalkingAvatar` moved out of `components/Garden3D.tsx` verbatim, unchanged line for line, along with the four constants only they use (`COLUMNS`, `SPACING`, `AVATAR_SPEED`, `AVATAR_RADIUS`) and the three types only they (and their callers) use (`Obstacle`, `JoystickInput`, `AvatarPosition`).

- [ ] **Step 2: Replace the full contents of `components/Garden3D.tsx`**

```tsx
"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Billboard, OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, N8AO } from "@react-three/postprocessing";
import type { Group, Mesh, Object3D } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { RefObject } from "react";
import { PlantMesh } from "@/components/PlantMesh";
import { TreeMesh } from "@/components/plants/Tree";
import { GardenHouse } from "@/components/GardenHouse";
import { MobileJoystick } from "@/components/MobileJoystick";
import { HabitToggleButton } from "@/components/HabitToggleButton";
import { HabitStepperButtons } from "@/components/HabitStepperButtons";
import { NoticeBoardStructure } from "@/components/NoticeBoardStructure";
import { ShedStructure } from "@/components/ShedStructure";
import { CoachMailboxStructure } from "@/components/CoachMailboxStructure";
import { GardenPanel } from "@/components/GardenPanel";
import { NoticeBoardPanel } from "@/components/NoticeBoardPanel";
import { ShedPanel } from "@/components/ShedPanel";
import { CoachPanel } from "@/components/CoachPanel";
import { WalkingAvatar, positionFor, type Obstacle, type JoystickInput, type AvatarPosition } from "@/components/GardenWalk";
import { setLogAction } from "@/actions/logs";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import type { Habit } from "@/lib/habits";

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
const COACH_SELECTION_ID = "coach";
const COACH_ANGLE = 6.15;
const COACH_COLLISION_RADIUS = 0.45;
const DECORATIVE_TREE_COLOR = "#4f6e39";
const DECORATIVE_TREE_ANGLES = [0.5, 1.3, 2.6, 3.9, 5.5];
const GRASS_BLADE_COLOR = "#6f9152";
const GRASS_BLADE_ANGLES = [0.2, 0.9, 1.6, 2.1, 2.8, 3.4, 4.0, 4.6, 5.2, 5.8];
const GRASS_BLADE_RADIUS_FRACTIONS = [0.3, 0.55, 0.75, 0.4, 0.65, 0.85, 0.35, 0.6, 0.8, 0.45];
const PLANT_COLLISION_RADIUS = 0.4;
const TREE_COLLISION_RADIUS = 0.55;
const HOUSE_COLLISION_RADIUS = 0.9;
const INTERACTION_RADIUS = 1;

type OverallStats = { habits: number; totalCompleted: number; bestOverall: number };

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
  const coachSelected = selectedId === COACH_SELECTION_ID;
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
  const coachPosition: [number, number, number] = [
    Math.cos(COACH_ANGLE) * (sceneRadius - 0.6),
    0,
    Math.sin(COACH_ANGLE) * (sceneRadius - 0.6),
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
    { x: coachPosition[0], z: coachPosition[2], radius: COACH_COLLISION_RADIUS },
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
        <group
          position={coachPosition}
          onClick={(event) => {
            event.stopPropagation();
            setSelectedId(COACH_SELECTION_ID);
          }}
        >
          <CoachMailboxStructure />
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
      ) : coachSelected ? (
        <GardenPanel title="Your coach" onClose={() => setSelectedId(null)}>
          <CoachPanel />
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

Relative to the pre-extraction file, this removes: the `COLUMNS`/`SPACING`/`AVATAR_SPEED`/`AVATAR_RADIUS` constants, the local `Obstacle`/`JoystickInput`/`AvatarPosition` type declarations, the local `positionFor` function, and the local `WalkingAvatar` function (all now imported from `GardenWalk.tsx`); the now-unused `useThree` import from `@react-three/fiber`, the now-unused `Vector3` import from `three`, and the now-unused `GardenAvatar` import (only `WalkingAvatar`, which now lives in `GardenWalk.tsx`, rendered it). `SwayingPlant` and the top-level `Garden3D` component are otherwise untouched, character for character.

- [ ] **Step 3: Verify the extraction is behavior-preserving**

Run: `npx tsc --noEmit`
Expected: 0 errors.

Run: `npm test`
Expected: 114/114 passing.

Run: `npm run build`
Expected: succeeds.

Additionally, do a line-for-line comparison (not just a visual skim) of the moved `positionFor` and `WalkingAvatar` code in `GardenWalk.tsx` against what they were before this task in `Garden3D.tsx` (check `git show HEAD:components/Garden3D.tsx` from before this task's commit, or your own working memory of the pre-edit file), confirming every line, including the mount-only effect's explanatory comment, is identical, not just equivalent.

- [ ] **Step 4: Commit**

```bash
git add components/GardenWalk.tsx components/Garden3D.tsx
git commit -m "refactor: extract the avatar movement and camera-follow logic into a shared module"
```

---

### Task 2: The visitor's read-only 3D garden

**Files:**
- Create: `components/VisitGarden3D.tsx`

**Interfaces:**
- Consumes: `WalkingAvatar`, `positionFor`, `Obstacle`, `JoystickInput`, `AvatarPosition` from `components/GardenWalk.tsx` (Task 1); `PlantMesh` (`components/PlantMesh.tsx`), `TreeMesh` (`components/plants/Tree.tsx`), `GardenHouse` (`components/GardenHouse.tsx`), `MobileJoystick` (`components/MobileJoystick.tsx`), all unmodified; `GardenPlant` type from `lib/gardenPlants.ts`, used only to derive the narrower `VisitPlant` type below (not imported or used as the prop type itself).
- Produces: a new, exported `VisitPlant` type (a `Pick` of `GardenPlant`'s display-only fields, excluding `todayValue`/`goal`/`type`) and `VisitGarden3D({ plants }: { plants: VisitPlant[] })`, for Task 3's `VisitGarden3DLoader.tsx` to import and render.

- [ ] **Step 1: Write the component**

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sparkles } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, N8AO } from "@react-three/postprocessing";
import type { Group, Mesh, Object3D } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { PlantMesh } from "@/components/PlantMesh";
import { TreeMesh } from "@/components/plants/Tree";
import { GardenHouse } from "@/components/GardenHouse";
import { MobileJoystick } from "@/components/MobileJoystick";
import { WalkingAvatar, positionFor, type Obstacle, type JoystickInput, type AvatarPosition } from "@/components/GardenWalk";
import type { GardenPlant } from "@/lib/gardenPlants";

export type VisitPlant = Pick<
  GardenPlant,
  "habitId" | "name" | "emoji" | "color" | "stage" | "species" | "growth" | "current" | "unit"
>;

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
const PLANT_COLLISION_RADIUS = 0.4;
const TREE_COLLISION_RADIUS = 0.55;
const HOUSE_COLLISION_RADIUS = 0.9;

function VisitSwayingPlant({
  plant,
  position,
  phase,
  selected,
  onSelect,
}: {
  plant: VisitPlant;
  position: [number, number, number];
  phase: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const swayRef = useRef<Group>(null);
  const dormant = plant.stage === "seed" || plant.stage === "wilted";
  const amplitude = dormant ? DORMANT_SWAY_AMPLITUDE : SWAY_AMPLITUDE;

  useFrame((state) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(state.clock.elapsedTime * SWAY_SPEED + phase) * amplitude;
    }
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
    </group>
  );
}

export function VisitGarden3D({ plants }: { plants: VisitPlant[] }) {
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
          <VisitSwayingPlant
            key={plant.habitId}
            plant={plant}
            position={plantPositions[index]}
            phase={index * 0.7}
            selected={plant.habitId === selectedId}
            onSelect={() => setSelectedId(plant.habitId)}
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
          <p className="font-semibold">This garden</p>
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

This mirrors the owner's scene (ground, grass, decorative trees, house, swaying plants, avatar, camera, post-processing) using the same visual constants, but: `VisitSwayingPlant` has no proximity detection, no `Billboard`, no logging buttons, and no `setLogAction` import; there is no notice board, shed, or coach mailbox structure anywhere in this file; and the house's card reads "This garden" instead of "Your garden," since the visitor doesn't own it.

`VisitPlant` is a `Pick` of only `GardenPlant`'s display fields, deliberately excluding `todayValue`, `goal`, and `type`. This file never reads those three fields anyway, but the type-level exclusion matters because `VisitGarden3D` is a client component: whatever shape `app/visit/[token]/page.tsx` (Task 4) passes to it crosses the server-to-client boundary and gets serialized into the page's payload, regardless of what this file actually renders. Narrowing the prop type here makes it a compile error, not just a current coincidence, for Task 4 to ever pass a real per-day completion value (or any other `GardenPlant` field not in this list) to this page.

- [ ] **Step 2: Verify, including the privacy check**

Run: `npx tsc --noEmit`
Expected: no new errors.

Run: `npm test`
Expected: 114/114 passing, unchanged (this file has no dedicated test, consistent with `Garden3D.tsx`/`VisitGarden3D.tsx`'s sibling rendering files).

Run this grep and confirm it prints nothing:

```bash
grep -nE "HabitStat|from \"@/lib/habits\"|setLogAction|GardenPanel|NoticeBoardPanel|NoticeBoardStructure|ShedPanel|ShedStructure|CoachPanel|CoachMailboxStructure" components/VisitGarden3D.tsx
```

Expected: no output. This is the explicit, mechanical check for this increment's core privacy requirement, not just a visual read.

- [ ] **Step 3: Commit**

```bash
git add components/VisitGarden3D.tsx
git commit -m "feat: add the visitor's read-only walkable garden"
```

---

### Task 3: The visitor's loader

**Files:**
- Create: `components/VisitGarden3DLoader.tsx`

**Interfaces:**
- Consumes: `VisitGarden3D` and its exported `VisitPlant` type (Task 2, `{ plants: VisitPlant[] }`).
- Produces: `VisitGarden3DLoader({ plants, fallback })`, for Task 4's `app/visit/[token]/page.tsx` to render.

- [ ] **Step 1: Write the component**

```tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { VisitPlant } from "@/components/VisitGarden3D";

const VisitGarden3D = dynamic(() => import("@/components/VisitGarden3D").then((m) => m.VisitGarden3D), { ssr: false });

export function VisitGarden3DLoader({
  plants,
  fallback,
}: {
  plants: VisitPlant[];
  fallback: ReactNode;
}) {
  const [webglSupported, setWebglSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const canvas = document.createElement("canvas");
    const supported = Boolean(canvas.getContext("webgl") || canvas.getContext("webgl2"));
    setWebglSupported(supported);
  }, []);

  if (webglSupported === null) return null;
  return webglSupported ? <VisitGarden3D plants={plants} /> : <>{fallback}</>;
}
```

This is `components/Garden3DLoader.tsx`'s exact WebGL-detection pattern, with the owner-only `today`/`stats`/`overall`/`review`/`habits` props dropped, since `VisitGarden3D` needs none of them.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no new errors.

Run: `npm test`
Expected: 114/114 passing, unchanged.

- [ ] **Step 3: Commit**

```bash
git add components/VisitGarden3DLoader.tsx
git commit -m "feat: add the visitor's WebGL-detection loader"
```

---

### Task 4: Wire it into the visit page

**Files:**
- Modify: `app/visit/[token]/page.tsx`

**Interfaces:**
- Consumes: `VisitGarden3DLoader` (Task 3); `VisitPlant` type (Task 2, `components/VisitGarden3D.tsx`); `toGardenPlants` from `lib/gardenPlants.ts` (already supports being called with just `stats`, the same call `components/PlantGarden.tsx` already makes, since its `habits`/`todayLogs` parameters default to empty arrays).
- Produces: nothing new; this is the final integration point.

- [ ] **Step 1: Replace the full contents of `app/visit/[token]/page.tsx`**

```tsx
import { notFound } from "next/navigation";
import Link from "next/link";
import { getUserByGardenShareToken } from "@/lib/users";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { toGardenPlants } from "@/lib/gardenPlants";
import { PlantGarden } from "@/components/PlantGarden";
import { VisitGarden3DLoader } from "@/components/VisitGarden3DLoader";
import type { VisitPlant } from "@/components/VisitGarden3D";

export default async function VisitPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const owner = await getUserByGardenShareToken(token);
  if (!owner) notFound();

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(owner.id, today);
  const visitPlants: VisitPlant[] = toGardenPlants(stats).map(
    ({ habitId, name, emoji, color, stage, species, growth, current, unit }) => ({
      habitId,
      name,
      emoji,
      color,
      stage,
      species,
      growth,
      current,
      unit,
    })
  );

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header>
        <p className="hg-eyebrow">habit garden</p>
        <h1 className="hg-display text-5xl">{owner.name ? `${owner.name}'s garden` : "A garden"}</h1>
      </header>

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">This garden does not have any habits yet.</p>
        </div>
      ) : (
        <VisitGarden3DLoader plants={visitPlants} fallback={<PlantGarden stats={stats} />} />
      )}

      <p className="hg-muted text-center text-sm">
        Grown with Habit Garden. <Link className="hg-link" href="/signup">Make your own.</Link>
      </p>
    </main>
  );
}
```

The main change from the current file: the `stats.length > 0` branch now renders `VisitGarden3DLoader` (with `PlantGarden` as its fallback) instead of rendering `PlantGarden` directly. `PlantGarden`'s own file is untouched; it still exists and still works exactly as it does today, just reached as the loader's fallback instead of unconditionally. The `visitPlants` mapping is a deliberate, explicit narrowing step: `toGardenPlants(stats)` returns the full `GardenPlant[]` shape (including `todayValue`/`goal`/`type`, always safe placeholder values here since no `habits`/`todayLogs` are passed, but still present in the type), and this line strips them down to exactly `VisitPlant`'s fields before the array crosses into the client-component tree, so the narrowing lives at the actual server-to-client boundary rather than relying on `VisitGarden3D` simply not reading the extra fields. This does not touch `lib/gardenPlants.ts` itself, which stays exactly as it is.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: 0 errors.

Run: `npm test`
Expected: 114/114 passing.

Run: `npm run build`
Expected: succeeds.

- [ ] **Step 3: Commit**

```bash
git add app/visit/\[token\]/page.tsx
git commit -m "feat: let visitors walk the garden on the public share page"
```
