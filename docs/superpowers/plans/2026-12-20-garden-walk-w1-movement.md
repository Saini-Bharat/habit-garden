# Walkable Garden W1: Movement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a walkable avatar with keyboard/joystick movement, a third-person follow camera, and solid collision, with no change to any existing feature (click-to-select on plants/house, the 2D flat grid, auth).

**Architecture:** `components/GardenAvatar.tsx` renders a static gardener. `components/MobileJoystick.tsx` is an HTML overlay that writes into a shared ref on touch drag. `components/Garden3D.tsx` gains a `WalkingAvatar` component (mirroring the existing `SwayingPlant` pattern) that reads keyboard state and the joystick ref each frame, applies collision against plants/trees/house and the scene boundary, moves the avatar, and shifts the camera and `OrbitControls` target by the same per-frame delta so the view stays anchored to the avatar without resetting the owner's current look angle.

**Tech Stack:** Same as the existing 3D garden; no new dependencies. The camera-follow technique (an `OrbitControls` ref, shifting `camera.position` and `controls.target` by an identical per-frame delta, calling `controls.update()`) was confirmed via a build spike before this plan was written.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, or `lib/gardenPlants.ts`.
- No change to the existing click-to-select behavior on plants or the house; both must continue to work exactly as before.
- `OrbitControls` must never receive a reactive `target` prop in JSX (an array literal would be recreated every render and, since React Three Fiber calls `.set()` on vector-like properties when the prop array's reference changes, would silently reset the avatar-follow effect on any unrelated re-render, such as clicking a plant). The initial target is set exactly once via an imperative `useEffect` with an empty dependency array; all subsequent target changes happen only inside the per-frame movement logic.
- None of the new or modified files have a dedicated unit test (WebGL and keyboard/touch input have no meaningful headless test here). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the movement, collision, and camera-follow math for correctness.

---

### Task M1: The avatar

**Files:**
- Create: `components/GardenAvatar.tsx`

**Interfaces:**
- Produces: `export function GardenAvatar(): JSX.Element`, taking no props (its own look is fixed, like `GardenHouse`). The avatar's default facing direction (when unrotated) is `+Z`, which the movement logic in Task M3 must rotate it away from to face other directions. Consumed by `components/Garden3D.tsx` (Task M3).

- [ ] **Step 1: Implement**

Create `components/GardenAvatar.tsx`:

```tsx
"use client";

const BODY_COLOR = "#c06b2c";
const SKIN_COLOR = "#e8c9a0";
const HAT_COLOR = "#8a4a2c";
const LEG_COLOR = "#6b5a3e";
const EYE_COLOR = "#2a2620";

export function GardenAvatar() {
  return (
    <group>
      <mesh position={[0, 0.32, 0]} scale={[1, 1.3, 1]}>
        <sphereGeometry args={[0.22, 12, 10]} />
        <meshStandardMaterial color={BODY_COLOR} />
      </mesh>
      <mesh position={[0, 0.66, 0]}>
        <sphereGeometry args={[0.16, 14, 10]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[-0.06, 0.68, 0.14]}>
        <sphereGeometry args={[0.02, 6, 6]} />
        <meshStandardMaterial color={EYE_COLOR} />
      </mesh>
      <mesh position={[0.06, 0.68, 0.14]}>
        <sphereGeometry args={[0.02, 6, 6]} />
        <meshStandardMaterial color={EYE_COLOR} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.22, 0.22, 0.03, 16]} />
        <meshStandardMaterial color={HAT_COLOR} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.1, 0.13, 0.08, 12]} />
        <meshStandardMaterial color={HAT_COLOR} />
      </mesh>
      <mesh position={[-0.22, 0.4, 0]} rotation={[0, 0, 0.5]}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 8]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[0.22, 0.4, 0]} rotation={[0, 0, -0.5]}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 8]} />
        <meshStandardMaterial color={SKIN_COLOR} />
      </mesh>
      <mesh position={[-0.09, 0.07, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.16, 8]} />
        <meshStandardMaterial color={LEG_COLOR} />
      </mesh>
      <mesh position={[0.09, 0.07, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.16, 8]} />
        <meshStandardMaterial color={LEG_COLOR} />
      </mesh>
    </group>
  );
}
```

The two eye spheres sit at `z = 0.14` (in front of the head center), which is what defines `+Z` as this model's forward-facing direction; Task M3's rotation math depends on this.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (not yet imported anywhere, so this only checks it type-checks in isolation).

Run: `npm test`
Expected: PASS, all files (no dedicated test for this component; see Global Constraints).

- [ ] **Step 3: Commit**

```bash
git add components/GardenAvatar.tsx
git commit -m "feat: add the walkable garden avatar"
```

---

### Task M2: The mobile joystick

**Files:**
- Create: `components/MobileJoystick.tsx`

**Interfaces:**
- Produces: `export function MobileJoystick({ inputRef }: { inputRef: RefObject<{ x: number; z: number }> }): JSX.Element | null`. Writes the current drag direction (each axis in roughly `[-1, 1]`) into `inputRef.current` on every pointer move while dragging, and zeroes it on release. Consumed by `components/Garden3D.tsx` (Task M3), which creates the shared ref and reads it each frame.

- [ ] **Step 1: Implement**

Create `components/MobileJoystick.tsx`:

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";

const BASE_RADIUS = 48;

export function MobileJoystick({ inputRef }: { inputRef: RefObject<{ x: number; z: number }> }) {
  const [visible, setVisible] = useState(false);
  const [thumb, setThumb] = useState({ x: 0, y: 0 });
  const dragging = useRef(false);
  const baseRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setVisible("ontouchstart" in window);
  }, []);

  function updateFromPointer(clientX: number, clientY: number) {
    if (!baseRef.current) return;
    const rect = baseRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let dx = clientX - centerX;
    let dy = clientY - centerY;
    const dist = Math.hypot(dx, dy);
    if (dist > BASE_RADIUS) {
      dx = (dx / dist) * BASE_RADIUS;
      dy = (dy / dist) * BASE_RADIUS;
    }
    setThumb({ x: dx, y: dy });
    inputRef.current.x = dx / BASE_RADIUS;
    inputRef.current.z = dy / BASE_RADIUS;
  }

  function reset() {
    dragging.current = false;
    setThumb({ x: 0, y: 0 });
    inputRef.current.x = 0;
    inputRef.current.z = 0;
  }

  if (!visible) return null;

  return (
    <div
      ref={baseRef}
      className="absolute bottom-6 right-6 rounded-full"
      style={{ width: BASE_RADIUS * 2, height: BASE_RADIUS * 2, background: "rgba(0,0,0,0.12)", touchAction: "none" }}
      onPointerDown={(event) => {
        dragging.current = true;
        updateFromPointer(event.clientX, event.clientY);
      }}
      onPointerMove={(event) => {
        if (dragging.current) updateFromPointer(event.clientX, event.clientY);
      }}
      onPointerUp={reset}
      onPointerCancel={reset}
      onPointerLeave={() => {
        if (dragging.current) reset();
      }}
    >
      <div
        className="absolute rounded-full"
        style={{
          width: BASE_RADIUS,
          height: BASE_RADIUS,
          left: BASE_RADIUS / 2 + thumb.x,
          top: BASE_RADIUS / 2 + thumb.y,
          background: "rgba(0,0,0,0.3)",
        }}
      />
    </div>
  );
}
```

Touch capability is detected once on mount the same way `components/Garden3DLoader.tsx` already detects WebGL support client-side. The joystick sits bottom-right specifically to avoid overlapping the existing bottom-left detail card in `Garden3D.tsx`. Dragging down (positive screen-space `dy`) maps to a positive `z` output, matching the keyboard convention already used for "S"/down-arrow (move toward the camera).

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 3: Commit**

```bash
git add components/MobileJoystick.tsx
git commit -m "feat: add the mobile joystick for walking"
```

---

### Task M3: Movement, collision, and the follow camera

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `GardenAvatar` (Task M1), `MobileJoystick` (Task M2).
- Produces: `Garden3D({ plants }): JSX.Element`, same exported signature as before. This is the last task in this plan.

- [ ] **Step 1: Replace the file**

Replace the full contents of `components/Garden3D.tsx` with:

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Sparkles } from "@react-three/drei";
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

type Obstacle = { x: number; z: number; radius: number };
type JoystickInput = { x: number; z: number };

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

function WalkingAvatar({
  spawn,
  obstacles,
  boundaryRadius,
  joystick,
  controlsRef,
}: {
  spawn: [number, number, number];
  obstacles: Obstacle[];
  boundaryRadius: number;
  joystick: RefObject<JoystickInput>;
  controlsRef: RefObject<OrbitControlsImpl | null>;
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

export function Garden3D({ plants }: { plants: GardenPlant[] }) {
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
          />
        ))}
        <WalkingAvatar
          spawn={avatarSpawn}
          obstacles={obstacles}
          boundaryRadius={sceneRadius - 0.3}
          joystick={joystick}
          controlsRef={controlsRef}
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

Notes on this diff relative to the pre-existing file: the pre-existing `positionFor`, `SwayingPlant`, grass/decorative-tree/house JSX, `EffectComposer` stack, and the two detail cards are all unchanged in substance; `positionFor`'s call sites now read from a hoisted `plantPositions` array (computed once, used both for rendering and for the collision obstacle list, avoiding a duplicate computation) and `decorativeTreePositions` is similarly hoisted for the same reason. `WalkingAvatar` mirrors `SwayingPlant`'s existing shape (a `ref`, a `useFrame` for per-frame updates, a mount-only `useEffect` for shadow-casting), adding a second mount-only effect that sets the `OrbitControls` target once (per the Global Constraints note on why this must be imperative, never a reactive JSX prop) and a `useFrame` that reads keyboard state and the joystick ref, checks collision and the scene boundary, and on an unblocked move updates the avatar's position and facing, then shifts both `camera.position` and the controls' target by the identical delta. The initial `Canvas` camera position is now anchored to `avatarSpawn` (offset by the same `[0, 4.5, 6]` relative amount the fixed camera previously used from the world origin) rather than a fixed world position, so the starting framing is always centered on where the avatar actually spawns.

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (unaffected); `tsc` reports no errors; `next build` compiles and `/garden` still appears among the generated routes. Also check the build output for any new ESLint warnings (not just errors) introduced by this task's new hooks, since this is the first file in this project to pass a reactive array prop's constituent values as `useEffect` dependencies in this particular shape; a warning here would not fail the build but is worth a human read if one appears.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add walking, collision, and a follow camera to the 3D garden"
```

---

## Self-Review Notes

- Spec coverage: Task M1 covers spec section 2 (the avatar). Task M2 covers the mobile-joystick half of spec section 3. Task M3 covers the rest of section 3 (keyboard movement, the camera-follow technique) and all of section 4 (collision and boundaries).
- No placeholders: every step has complete, runnable code.
- Type consistency: `GardenAvatar()` takes no props and is called with no props in Task M3, matching exactly. `MobileJoystick`'s `inputRef: RefObject<{ x: number; z: number }>` (Task M2) matches the `JoystickInput`-typed ref Task M3 creates and passes in.
- The privacy constraint from the original 3D garden spec still holds by construction: no file in this plan imports `HabitStat`.
- Out-of-scope items from the spec (any interaction triggered by walking up to something, walkable garden visits, sign-up/log-in in-world, full mesh collision or physics) have no corresponding task, confirming they were not accidentally included.
- The one behavioral risk flagged in the spec (no live browser verification possible in this environment) is restated here rather than silently dropped: this plan's correctness is verified by `tsc`/`build` passing and by hand-tracing the camera-follow delta math, not by seeing it move on screen.
