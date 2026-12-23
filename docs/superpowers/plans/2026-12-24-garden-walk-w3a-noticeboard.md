# Walkable Garden W3a: The Notice Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a clickable notice board to the 3D garden that opens a modal combining the existing `/stats` and `/review` pages' content, and the shared modal mechanic W3b/W3c will reuse, with no change to the existing pages, their nav links, click-to-select on plants/house, or any species/geometry file.

**Architecture:** A new, static `NoticeBoardStructure` (geometry only), a new generic `GardenPanel` (a backdrop + scrollable card, the first modal this app has ever had), and a new `NoticeBoardPanel` (the actual stats/review content, reusing `BadgeRow`/`YearHeatmap` exactly as the existing pages already do). `Garden3D`'s existing selection state gains one more sentinel value for the notice board; `app/garden/page.tsx` computes the same `overallStats`/`buildYearlyReview` those existing pages already compute and threads the results down.

**Tech Stack:** Same as the existing 3D garden; no new dependencies.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- No change to `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`, `components/PlantGarden.tsx`, `lib/gardenPlants.ts`, `app/stats/page.tsx`, `app/review/page.tsx`, or `app/visit/[token]/page.tsx`. The existing `/stats` and `/review` pages and their nav links keep working exactly as today.
- Click-to-select on plants and the house, and the house's own stats card, must keep working exactly as before.
- The notice board, like the house and decorative trees, sits beyond `groundRadius` (outside the shadow camera's frustum, which stays deliberately tight around the plants for shadow quality). It must not be given `castShadow`/`receiveShadow`, consistent with the house and decorative trees, which were deliberately given the same treatment for the same reason.
- None of `components/NoticeBoardStructure.tsx`, `components/GardenPanel.tsx`, `components/NoticeBoardPanel.tsx`, or the rendering changes to `components/Garden3D.tsx` have a dedicated unit test (WebGL has no meaningful headless test here, and the two HTML panel components are presentational with no logic worth a unit test beyond hand-trace review). Verification is `tsc --noEmit` + `npm run build` only.

---

### Task Q1: The notice board structure

**Files:**
- Create: `components/NoticeBoardStructure.tsx`

**Interfaces:**
- Produces: `export function NoticeBoardStructure(): JSX.Element`, taking no props (its own look is fixed, like `GardenHouse`). Consumed by `components/Garden3D.tsx` (Task Q4).

- [ ] **Step 1: Implement**

Create `components/NoticeBoardStructure.tsx`:

```tsx
"use client";

const POST_COLOR = "#6b5a3e";
const BOARD_COLOR = "#8a4a2c";
const NOTE_COLOR = "#fbf6ec";
const PIN_COLOR = "#c06b2c";

export function NoticeBoardStructure() {
  return (
    <group>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.05, 0.06, 1, 8]} />
        <meshStandardMaterial color={POST_COLOR} />
      </mesh>
      <mesh position={[0, 1.1, 0]}>
        <boxGeometry args={[0.9, 0.55, 0.06]} />
        <meshStandardMaterial color={BOARD_COLOR} />
      </mesh>
      <mesh position={[-0.22, 1.2, 0.04]} rotation={[0, 0, -0.08]}>
        <boxGeometry args={[0.26, 0.18, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[0.2, 1.22, 0.04]} rotation={[0, 0, 0.06]}>
        <boxGeometry args={[0.26, 0.18, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[0, 1.0, 0.04]} rotation={[0, 0, -0.03]}>
        <boxGeometry args={[0.3, 0.16, 0.015]} />
        <meshStandardMaterial color={NOTE_COLOR} />
      </mesh>
      <mesh position={[-0.22, 1.27, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
      <mesh position={[0.2, 1.29, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
      <mesh position={[0, 1.06, 0.05]}>
        <sphereGeometry args={[0.012, 6, 6]} />
        <meshStandardMaterial color={PIN_COLOR} />
      </mesh>
    </group>
  );
}
```

A post with a board and three pinned "notes," matching the approved mockup.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (not yet imported anywhere, so this only checks it type-checks in isolation).

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 3: Commit**

```bash
git add components/NoticeBoardStructure.tsx
git commit -m "feat: add the notice board structure for the walkable garden"
```

---

### Task Q2: The shared panel shell and the notice board's content

**Files:**
- Create: `components/GardenPanel.tsx`
- Create: `components/NoticeBoardPanel.tsx`

**Interfaces:**
- Produces: `export function GardenPanel({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }): JSX.Element`, consumed by `components/Garden3D.tsx` (Task Q4) and, later, by W3b/W3c's own structures.
- Produces: `export function NoticeBoardPanel({ stats, overall, review, today }: { stats: HabitStat[]; overall: { habits: number; totalCompleted: number; bestOverall: number }; review: YearlyReview; today: string }): JSX.Element`, consumed by `components/Garden3D.tsx` (Task Q4).

- [ ] **Step 1: Implement the shared panel shell**

Create `components/GardenPanel.tsx`:

```tsx
"use client";

import type { ReactNode } from "react";

export function GardenPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        className="hg-card max-h-[85vh] w-full max-w-lg overflow-y-auto p-6"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="hg-display text-3xl">{title}</h2>
          <button type="button" className="hg-link text-sm" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
```

A dimmed backdrop (clicking it closes the panel) with a centered, scrollable card (clicking inside it does not close it, via `stopPropagation`) and an explicit close button.

- [ ] **Step 2: Implement the notice board's content**

Create `components/NoticeBoardPanel.tsx`:

```tsx
"use client";

import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";
import { BadgeRow } from "@/components/BadgeRow";
import { YearHeatmap } from "@/components/YearHeatmap";

function Flame() {
  return (
    <svg className="hg-flame" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12.3 2.2c-.6 2.5-2.1 3.6-3.4 5.3-1.5 1.9-2.4 3.9-2.2 6.1.3 3.5 3 6.1 6.4 6 3.2-.1 5.6-2.8 5.6-6 0-2-.8-3.4-1.9-4.8-.7 1-.6 2.1-1.6 2.7.5-2.6-.4-5-2-6.9-.4-.5-.8-1-.9-1.7z" />
      <path
        className="hg-flame-inner"
        d="M12.3 11c-.5 1-1.6 1.7-1.6 3.1 0 1.4 1.1 2.5 2.4 2.5 1.3 0 2.3-1.1 2.3-2.4 0-1.1-.6-1.8-1.3-2.6-.3.6-.3 1.3-1 1.6.2-.9-.3-1.6-1.2-2.2z"
      />
    </svg>
  );
}

function Tile({ label, value, suffix }: { label: string; value: number; suffix?: string }) {
  return (
    <div className="hg-card p-4 text-center">
      <div className="hg-stat-value text-5xl">{value}</div>
      <div className="hg-muted mt-1 text-xs font-semibold tracking-wide uppercase">
        {label}{suffix ? ` ${suffix}` : ""}
      </div>
    </div>
  );
}

export function NoticeBoardPanel({
  stats,
  overall,
  review,
  today,
}: {
  stats: HabitStat[];
  overall: { habits: number; totalCompleted: number; bestOverall: number };
  review: YearlyReview;
  today: string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Tile label="Days logged this year" value={review.totalDaysThisYear} />
        <Tile
          label="Longest streak this year"
          value={review.longestStreak ? review.longestStreak.value : 0}
          suffix={
            review.longestStreak
              ? review.longestStreak.value === 1
                ? review.longestStreak.unit
                : `${review.longestStreak.unit}s`
              : undefined
          }
        />
      </div>

      <div className="text-right">
        <a className="hg-link text-sm" href="/review/card" download="habit-garden-year.png">
          Download a shareable card
        </a>
      </div>

      {review.topHabit ? (
        <div className="hg-card p-4">
          <p className="hg-eyebrow">top habit</p>
          <p className="hg-display text-3xl">
            {review.topHabit.emoji} {review.topHabit.name}
          </p>
          <p className="hg-muted text-sm">{review.topHabit.totalThisYear} days logged this year</p>
        </div>
      ) : null}

      <div className="space-y-4">
        {stats.map((s) => (
          <section key={s.habitId} className="hg-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">
                {s.emoji} {s.name}{" "}
                {s.targetType === "weekly" && (
                  <em className="hg-muted text-sm font-normal">({s.weeklyTarget}x/week)</em>
                )}
              </h3>
              <div className="flex items-center gap-4 text-sm">
                <span className="hg-muted">Done {s.totalCompleted}</span>
                {s.current > 0 ? (
                  <span className="hg-streak">
                    <Flame />
                    <span className="hg-streak-num">{s.current}</span>
                  </span>
                ) : (
                  <span className="hg-muted">0</span>
                )}
                <span className="hg-muted">Best {s.best}</span>
              </div>
            </div>
            <BadgeRow best={s.best} color={s.color} period={s.targetType === "weekly" ? "week" : "day"} />
            <YearHeatmap color={s.color} completedKeys={s.completedKeys} today={today} />
          </section>
        ))}
      </div>
    </div>
  );
}
```

The all-time tiles (habits, days completed, best streak ever) and the this-year tiles (days logged this year, longest streak this year) are shown as two separate rows rather than one; the "Habits" count from `/stats` and `review.habits.length` from `/review` are always the same number (`buildYearlyReview` derives `habits` from the same `stats` array `overallStats` does), so showing it twice would be a pointless duplicate, not a second distinct fact, and is deliberately omitted from the second row.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 4: Commit**

```bash
git add components/GardenPanel.tsx components/NoticeBoardPanel.tsx
git commit -m "feat: add the shared garden panel and the notice board content"
```

---

### Task Q3: Compute and thread the stats/review data

**Files:**
- Modify: `app/garden/page.tsx`
- Modify: `components/Garden3DLoader.tsx`

**Interfaces:**
- Produces: `Garden3DLoader` gaining three new required props (`stats: HabitStat[]`, `overall: { habits: number; totalCompleted: number; bestOverall: number }`, `review: YearlyReview`), passed through to `Garden3D`.

- [ ] **Step 1: Compute and pass the data from the page**

Replace the full contents of `app/garden/page.tsx` with:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { listHabits } from "@/lib/habits";
import { getLogsInRange } from "@/lib/logs";
import { buildYearlyReview } from "@/lib/yearlyReview";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { getGardenShareToken } from "@/lib/users";
import { toGardenPlants } from "@/lib/gardenPlants";
import { PlantGarden } from "@/components/PlantGarden";
import { Garden3DLoader } from "@/components/Garden3DLoader";
import { GardenShareControl } from "@/components/GardenShareControl";

export default async function GardenPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const shareToken = await getGardenShareToken(userId);
  const overall = overallStats(stats);
  const review = buildYearlyReview(stats, year);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Your garden</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
        </nav>
      </header>

      <GardenShareControl token={shareToken} />

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <Garden3DLoader
          plants={toGardenPlants(stats, habits, todayLogs)}
          today={today}
          stats={stats}
          overall={overall}
          review={review}
          fallback={<PlantGarden stats={stats} />}
        />
      )}
    </main>
  );
}
```

- [ ] **Step 2: Thread the new props through the loader**

Replace the full contents of `components/Garden3DLoader.tsx` with:

```tsx
"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";

const Garden3D = dynamic(() => import("@/components/Garden3D").then((m) => m.Garden3D), { ssr: false });

export function Garden3DLoader({
  plants,
  today,
  stats,
  overall,
  review,
  fallback,
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: { habits: number; totalCompleted: number; bestOverall: number };
  review: YearlyReview;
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
    <Garden3D plants={plants} today={today} stats={stats} overall={overall} review={review} />
  ) : (
    <>{fallback}</>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npm test && npx tsc --noEmit`
Expected: `npm test` passes every file. `tsc` will report an error at this point: `Garden3D` does not yet accept `stats`/`overall`/`review` props (that lands in Task Q4). This is expected; do not attempt to fix it in this task. If `tsc` reports anything else, investigate before proceeding.

- [ ] **Step 4: Commit**

```bash
git add app/garden/page.tsx components/Garden3DLoader.tsx
git commit -m "feat: compute and thread stats and yearly review data to the 3D scene"
```

---

### Task Q4: The notice board in the scene

**Files:**
- Modify: `components/Garden3D.tsx`

**Interfaces:**
- Consumes: `NoticeBoardStructure` (Task Q1), `GardenPanel`, `NoticeBoardPanel` (Task Q2).
- Produces: `Garden3D({ plants, today, stats, overall, review }: { plants: GardenPlant[]; today: string; stats: HabitStat[]; overall: { habits: number; totalCompleted: number; bestOverall: number }; review: YearlyReview }): JSX.Element`. This is the last task in this plan; it resolves the `tsc` error Task Q3 deliberately left open.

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
import { NoticeBoardStructure } from "@/components/NoticeBoardStructure";
import { GardenPanel } from "@/components/GardenPanel";
import { NoticeBoardPanel } from "@/components/NoticeBoardPanel";
import { setLogAction } from "@/actions/logs";
import type { GardenPlant } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { YearlyReview } from "@/lib/yearlyReview";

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
}: {
  plants: GardenPlant[];
  today: string;
  stats: HabitStat[];
  overall: OverallStats;
  review: YearlyReview;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedPlant = plants.find((p) => p.habitId === selectedId) ?? null;
  const houseSelected = selectedId === HOUSE_SELECTION_ID;
  const noticeBoardSelected = selectedId === NOTICE_BOARD_SELECTION_ID;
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

Notes on this diff relative to the pre-existing file: everything before the notice board's own additions (lighting, ground, grass, decorative trees, the house, `SwayingPlant`, `WalkingAvatar`, `OrbitControls`, `EffectComposer`, the two existing detail-card overlays) is unchanged. The new notice board group sits at a fixed angle (`NOTICE_BOARD_ANGLE = 2`, distinct from every angle already used by `DECORATIVE_TREE_ANGLES`) on the same backdrop ring decorative trees and the house already use, with its own collision radius added to the existing `obstacles` array; it deliberately has no `castShadow`/`receiveShadow`, matching the house and decorative trees for the same reason (outside the shadow camera's frustum). The detail-overlay conditional gains one more branch, checked first, for the notice board's full-panel case; the house and per-plant small-card branches are otherwise untouched.

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green, including the `tsc` error Task Q3 deliberately left open. `/garden` still appears among the generated routes.

- [ ] **Step 3: Commit**

```bash
git add components/Garden3D.tsx
git commit -m "feat: add the notice board to the walkable garden"
```

---

## Self-Review Notes

- Spec coverage: Task Q1 covers spec section 6 (the structure). Task Q2 covers sections 3 and 4 (the shared panel, the notice board's content). Task Q3 covers section 5's data plumbing. Task Q4 covers the rest of sections 3, 5, and 6 (wiring the selection sentinel, passing the new props, placement and collision).
- No placeholders: every step has complete, runnable code.
- Type consistency: `GardenPanel`'s `{ title, onClose, children }` and `NoticeBoardPanel`'s `{ stats, overall, review, today }` (Task Q2) match exactly how Task Q4's `Garden3D` calls each one. `Garden3DLoader`'s three new props (Task Q3) match `Garden3D`'s new signature (Task Q4); the deliberate, documented `tsc` error between Task Q3 and Task Q4 is the concrete proof these two tasks' interfaces agree, not an assumption, mirroring the same technique used between W2b's Task O3 and O4.
- The privacy constraint from the spec is checkable by construction: `stats: HabitStat[]` flows from `app/garden/page.tsx` straight through `Garden3DLoader` and `Garden3D`'s own props into `NoticeBoardPanel`, never read or touched by `SwayingPlant`, `WalkingAvatar`, or any other part of `Garden3D`'s own logic.
- Out-of-scope items from the spec (the shed, the coach prop, removing old nav links, any proximity requirement on structures) have no corresponding task, confirming they were not accidentally included.
