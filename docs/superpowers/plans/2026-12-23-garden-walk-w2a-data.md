# Walkable Garden W2a: Data for In-World Logging Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give `GardenPlant` the habit type, goal, and today's logged value it will need for in-world logging (W2b), with zero change to anything that renders.

**Architecture:** `toGardenPlants` gains two optional parameters (`habits`, `todayLogs`), both defaulting to empty arrays so every existing call site keeps its exact current behavior. `app/garden/page.tsx` is the only caller that will ever supply real values for them.

**Tech Stack:** No change; pure TypeScript/data-layer work.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This includes spaced hyphens used stylistically as a dash substitute (" - "); use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere, including commit message trailers (e.g. no "Co-Authored-By" line).
- `components/PlantGarden.tsx`'s existing single-argument call to `toGardenPlants(stats)` must keep working with no changes to that file, and must produce byte-identical output for the fields it already reads (name, emoji, color, stage, current, unit). The new `habits`/`todayLogs` parameters must default to empty arrays, not be required.
- No change to any 3D rendering file (`components/Garden3D.tsx`, `components/Garden3DLoader.tsx`, `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`). This increment is data only.
- No change to `app/visit/[token]/page.tsx`.

---

### Task N1: Extend the garden plant view model and wire the garden page

**Files:**
- Modify: `lib/gardenPlants.ts`
- Modify: `lib/gardenPlants.test.ts`
- Modify: `app/garden/page.tsx`

**Interfaces:**
- Consumes: `Habit`, `HabitType` (`lib/habits.ts`, already existing, type-only), `LogEntry` (`lib/logs.ts`, already existing, type-only), `listHabits` (`lib/habits.ts`, already existing), `getLogsInRange` (`lib/logs.ts`, already existing).
- Produces: `GardenPlant` gaining `type: HabitType`, `goal?: number`, `todayValue: boolean | number | null`; `toGardenPlants(stats: HabitStat[], habits?: Habit[], todayLogs?: LogEntry[]): GardenPlant[]`. These three new fields are not consumed by any file in this plan; W2b will be the first consumer.

- [ ] **Step 1: Write the failing tests**

Replace the full contents of `lib/gardenPlants.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { toGardenPlants } from "@/lib/gardenPlants";
import type { HabitStat } from "@/lib/stats";
import type { Habit } from "@/lib/habits";
import type { LogEntry } from "@/lib/logs";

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

function habit(overrides: Partial<Habit>): Habit {
  return {
    _id: "h",
    userId: "u",
    name: "Habit",
    type: "checkbox",
    order: 0,
    archived: false,
    schedule: [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: 0,
    targetType: "schedule",
    ...overrides,
  };
}

function log(overrides: Partial<LogEntry>): LogEntry {
  return {
    _id: "l",
    habitId: "h",
    date: "2026-12-23",
    value: true,
    completed: true,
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
      "goal",
      "growth",
      "habitId",
      "name",
      "species",
      "stage",
      "todayValue",
      "type",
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

  it("joins type and goal from the matching habit by habitId", () => {
    const [plant] = toGardenPlants([stat({ habitId: "j" })], [habit({ _id: "j", type: "quantity", goal: 20 })], []);
    expect(plant.type).toBe("quantity");
    expect(plant.goal).toBe(20);
  });

  it("joins todayValue from the matching log entry by habitId", () => {
    const [plant] = toGardenPlants([stat({ habitId: "k" })], [habit({ _id: "k" })], [log({ habitId: "k", value: true })]);
    expect(plant.todayValue).toBe(true);
  });

  it("sets todayValue to null when no log exists for today", () => {
    const [plant] = toGardenPlants([stat({ habitId: "l" })], [habit({ _id: "l" })], []);
    expect(plant.todayValue).toBeNull();
  });

  it("defaults to a checkbox type, no goal, and a null todayValue when habits/logs are omitted", () => {
    const [plant] = toGardenPlants([stat({ habitId: "m" })]);
    expect(plant.type).toBe("checkbox");
    expect(plant.goal).toBeUndefined();
    expect(plant.todayValue).toBeNull();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/gardenPlants.test.ts`
Expected: FAIL. `type`, `goal`, and `todayValue` do not exist yet on `GardenPlant`, and `toGardenPlants` does not accept `habits`/`todayLogs` yet.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/gardenPlants.ts` with:

```ts
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "./badges";
import { plantStage, type PlantStage } from "./plantStage";
import type { HabitStat } from "./stats";
import type { Habit, HabitType } from "./habits";
import type { LogEntry } from "./logs";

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
  type: HabitType;
  goal?: number;
  todayValue: boolean | number | null;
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

export function toGardenPlants(stats: HabitStat[], habits: Habit[] = [], todayLogs: LogEntry[] = []): GardenPlant[] {
  const habitById = new Map(habits.map((h) => [h._id, h]));
  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));
  return stats.map((s) => {
    const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
    const habit = habitById.get(s.habitId);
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
      type: habit?.type ?? "checkbox",
      goal: habit?.goal,
      todayValue: valueByHabit.get(s.habitId) ?? null,
    };
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/gardenPlants.test.ts`
Expected: PASS, all 13 tests.

- [ ] **Step 5: Wire the garden page**

In `app/garden/page.tsx`, find these two lines:

```tsx
import { habitStats } from "@/lib/stats";
```

and

```tsx
  const stats = await habitStats(userId, today);
  const shareToken = await getGardenShareToken(userId);
```

Replace the full contents of `app/garden/page.tsx` with:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { listHabits } from "@/lib/habits";
import { getLogsInRange } from "@/lib/logs";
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
  const stats = await habitStats(userId, today);
  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const shareToken = await getGardenShareToken(userId);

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
        <Garden3DLoader plants={toGardenPlants(stats, habits, todayLogs)} fallback={<PlantGarden stats={stats} />} />
      )}
    </main>
  );
}
```

The header, nav, `GardenShareControl`, and the empty-state branch are all unchanged; only the data fetched before the return and the `toGardenPlants` call's arguments differ from the pre-existing file.

- [ ] **Step 6: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file, including the 13 `gardenPlants` tests; `tsc` reports no errors; `next build` compiles and `/garden` still appears among the generated routes.

- [ ] **Step 7: Commit**

```bash
git add lib/gardenPlants.ts lib/gardenPlants.test.ts app/garden/page.tsx
git commit -m "feat: add habit type, goal, and today's value to the garden plant view model"
```

---

## Self-Review Notes

- Spec coverage: this single task covers spec sections 3 (the extension) and 5 (boundaries, by construction: no 3D file is touched). Section 4's privacy reasoning is a design justification, not a code change, and has no corresponding step.
- No placeholders: every step has complete, runnable code.
- Type consistency: `GardenPlant`'s three new fields (`type: HabitType`, `goal?: number`, `todayValue: boolean | number | null`) match exactly how the test file constructs and asserts against them, and match `HabitRow.tsx`'s existing `todayValue` prop shape (not itself touched by this plan, cited only as the established convention this mirrors).
- `components/PlantGarden.tsx`'s untouched single-argument call site is the concrete proof that the new parameters are genuinely optional, not a claim to take on faith: the plan's own Global Constraints call this out explicitly, and the "defaults to a checkbox type..." test is the automated proof.
- Out-of-scope items (proximity detection, the 3D buttons, calling `setLogAction` from the 3D scene, the `actions/logs.ts` revalidation fix) have no corresponding task, confirming they were not accidentally included; they are explicitly named in the spec as W2b's job.
