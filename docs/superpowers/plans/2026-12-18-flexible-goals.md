# Flexible Goals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add "X times per week" habits (streak = consecutive weeks hitting
the target) alongside the existing per-weekday schedule habits, and make
streak freezes regenerate over time instead of only draining.

**Architecture:** Two parallel pure streak-math modules (day-based,
extended; week-based, new) sit behind one centralized helper that every UI
and data-layer consumer calls, so no call site re-implements the
schedule-vs-weekly branch. The habit data model, server action, and UI form
gain the two new fields needed to drive that branch.

**Tech Stack:** Next.js App Router, TypeScript, Mongoose, Vitest +
mongodb-memory-server, Tailwind + the project's `hg-*` design-system classes.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs.
- No AI/Claude/Anthropic branding or attribution anywhere.
- Every function gaining a new optional parameter must be exactly
  backward-compatible when that parameter is omitted. Verify by running the
  existing test file for that function unchanged, alongside the new tests.
- The `Habit` mongoose schema (`lib/models/habit.ts`) does not set
  `strict: false`. Any new `Habit` field must be declared on the schema
  directly, or Mongoose silently drops it on write.
- Widening a shared/exported type (`HabitStat`) with a new required field
  requires finding and updating every existing literal construction of that
  type across the whole repository, not just the file being changed, and
  running `npx tsc --noEmit` explicitly as its own verification step (not
  only `npm test`, since Vitest does not type-check). This exact regression
  happened once already in a prior increment; do not repeat it.
- The freeze-refill cadence (30 days for scheduled habits, 4 weeks for
  weekly habits) is a fixed constant inside `lib/habitStreaks.ts`, not a new
  per-habit setting. Do not add a database field or a form control for it.
- Reuse the existing design tokens (`--ink`, `--ink-soft`, `--green`,
  `--line`, `--surface`, `--heat`, `--check-mark`) and the hand-drawn
  irregular-border-radius convention already used throughout
  `app/globals.css`. No new CSS files or new flat/gridded shapes are needed
  for this plan; every UI task reuses classes that already exist.

---

### Task G1: Weekly streak math

**Files:**
- Modify: `lib/date.ts`
- Create: `lib/weeklyStreaks.ts`
- Test: `lib/date.test.ts`, `lib/weeklyStreaks.test.ts`

**Interfaces:**
- Produces: `weekKey(dayKey: string): string` (added to `lib/date.ts`),
  `currentWeeklyStreak(completedKeys, todayKey, target, freezesAllowed?, refillEveryWeeks?): number`
  and `bestWeeklyStreak(completedKeys, target): number` (new file), consumed
  later by `lib/habitStreaks.ts` (Task G4).

- [ ] **Step 1: Write the failing tests**

Add `weekKey` to the import line at the top of `lib/date.test.ts` (it
currently reads
`import { toDayKey, toDayKeyTz, addDays, diffDays, monthGrid, weekday, yearGrid, monthLabelPositions } from "@/lib/date";`),
then add this describe block at the end of the file:

```ts
describe("weekKey", () => {
  it("returns the Sunday of the day's week", () => {
    expect(weekKey("2026-12-15")).toBe("2026-12-13"); // Tue -> Sunday
    expect(weekKey("2026-12-13")).toBe("2026-12-13"); // Sunday -> itself
    expect(weekKey("2026-12-20")).toBe("2026-12-20"); // Sunday -> itself
  });
  it("crosses a year boundary correctly", () => {
    expect(weekKey("2027-01-01")).toBe("2026-12-27"); // Fri Jan 1 2027 -> prior Sunday
  });
});
```

Create `lib/weeklyStreaks.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { currentWeeklyStreak, bestWeeklyStreak } from "@/lib/weeklyStreaks";

describe("currentWeeklyStreak", () => {
  it("counts the current week immediately once it hits target, without waiting for the week to end", () => {
    // 2026-12-16 is a Wednesday in the week of 2026-12-13; two days already logged.
    expect(currentWeeklyStreak(["2026-12-14", "2026-12-15"], "2026-12-16", 2)).toBe(1);
  });

  it("treats an in-progress short week as grace, not a break", () => {
    // Current week (2026-12-13) has only 2 of 3 needed; prior week (2026-12-06) has 3.
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-16", 3)).toBe(1);
  });

  it("breaks on a past, fully-elapsed short week with no freeze available", () => {
    // Today is 2026-12-20 (a new week); the prior week (2026-12-13) only has 2 of 3.
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-20", 3)).toBe(0);
  });

  it("a freeze bridges one short week", () => {
    const done = ["2026-12-14", "2026-12-15", "2026-12-08", "2026-12-09", "2026-12-10"];
    expect(currentWeeklyStreak(done, "2026-12-20", 3, 1)).toBe(1);
  });
});

describe("bestWeeklyStreak", () => {
  it("finds the longest run of weeks hitting target across a gap", () => {
    const done = [
      "2026-11-16", "2026-11-17", // week of 2026-11-15, hit (2)
      "2026-11-23", "2026-11-24", // week of 2026-11-22, hit (2)
      "2026-11-30", // week of 2026-11-29, short (1)
      "2026-12-07", "2026-12-08", // week of 2026-12-06, hit (2)
      "2026-12-14", "2026-12-15", // week of 2026-12-13, hit (2)
      "2026-12-21", "2026-12-22", // week of 2026-12-20, hit (2)
    ];
    expect(bestWeeklyStreak(done, 2)).toBe(3);
  });

  it("returns 0 for no data", () => {
    expect(bestWeeklyStreak([], 2)).toBe(0);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/date.test.ts lib/weeklyStreaks.test.ts`
Expected: FAIL. `weekKey` is not exported from `@/lib/date`, and
`@/lib/weeklyStreaks` does not exist yet.

- [ ] **Step 3: Implement**

Append to `lib/date.ts`:

```ts
export function weekKey(dayKey: string): string {
  return addDays(dayKey, -weekday(dayKey));
}
```

Create `lib/weeklyStreaks.ts`:

```ts
import { addDays, weekKey } from "./date";

function countsByWeek(completedKeys: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const key of completedKeys) {
    const wk = weekKey(key);
    counts.set(wk, (counts.get(wk) ?? 0) + 1);
  }
  return counts;
}

export function currentWeeklyStreak(
  completedKeys: string[],
  todayKey: string,
  target: number,
  freezesAllowed = 0,
  refillEveryWeeks = 0
): number {
  const counts = countsByWeek(completedKeys);
  let cursor = weekKey(todayKey);
  if ((counts.get(cursor) ?? 0) < target) cursor = addDays(cursor, -7);
  let streak = 0;
  let available = freezesAllowed;
  let sinceUse = 0;
  let guard = 0;
  while (guard++ < 1200) {
    const count = counts.get(cursor) ?? 0;
    if (count >= target) {
      streak++;
      sinceUse++;
      if (refillEveryWeeks > 0 && available < freezesAllowed && sinceUse >= refillEveryWeeks) {
        available++;
        sinceUse = 0;
      }
    } else if (available > 0) {
      available--;
      sinceUse = 0;
    } else {
      break;
    }
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export function bestWeeklyStreak(completedKeys: string[], target: number): number {
  if (completedKeys.length === 0) return 0;
  const counts = countsByWeek(completedKeys);
  const weeks = [...counts.keys()].sort();
  let best = 0;
  let run = 0;
  let cursor = weeks[0];
  const last = weeks[weeks.length - 1];
  let guard = 0;
  while (cursor <= last && guard++ < 1200) {
    const count = counts.get(cursor) ?? 0;
    if (count >= target) {
      run++;
      if (run > best) best = run;
    } else {
      run = 0;
    }
    cursor = addDays(cursor, 7);
  }
  return best;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/date.test.ts lib/weeklyStreaks.test.ts`
Expected: PASS, all tests in both files.

- [ ] **Step 5: Run the full suite to confirm nothing else broke**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/date.ts lib/date.test.ts lib/weeklyStreaks.ts lib/weeklyStreaks.test.ts
git commit -m "feat: add weekKey and weekly streak math"
```

---

### Task G2: Freeze refill for the daily streak

**Files:**
- Modify: `lib/streaks.ts`
- Test: `lib/streaks.test.ts`

**Interfaces:**
- Produces: `currentStreak` gains an optional 5th parameter
  `refillEveryDays = 0`. Every existing caller and test, which all omit it,
  is unaffected. Consumed later by `lib/habitStreaks.ts` (Task G4).

- [ ] **Step 1: Write the failing tests**

Append to `lib/streaks.test.ts` (after the existing `"schedule + freeze"`
describe block, same file, same imports, no changes to the existing tests):

```ts
describe("freeze refill", () => {
  // Daily schedule. Completed: 20,19,18 / missed 17 / completed 16,15,14 / missed 13 / completed 12.
  const done = [
    "2026-12-20", "2026-12-19", "2026-12-18",
    "2026-12-16", "2026-12-15", "2026-12-14",
    "2026-12-12",
  ];

  it("without refill, a second miss breaks the streak once the single freeze is spent", () => {
    expect(currentStreak(done, "2026-12-20", [0, 1, 2, 3, 4, 5, 6], 1)).toBe(6);
  });

  it("with refill, the freeze regenerates after enough successful days and bridges the second miss", () => {
    expect(currentStreak(done, "2026-12-20", [0, 1, 2, 3, 4, 5, 6], 1, 3)).toBe(7);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/streaks.test.ts`
Expected: FAIL on the new `"freeze refill"` block (`currentStreak` does not
yet accept or use a 5th argument, so both new assertions get the
no-refill-available result). The existing `"streaks"` and
`"schedule + freeze"` blocks must still pass.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/streaks.ts` with:

```ts
import { addDays, weekday } from "./date";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function isDue(dayKey: string, schedule: number[] = ALL_DAYS): boolean {
  const s = schedule.length ? schedule : ALL_DAYS;
  return s.includes(weekday(dayKey));
}

function prevDueDay(dayKey: string, schedule: number[]): string {
  const s = schedule.length ? schedule : ALL_DAYS;
  let k = addDays(dayKey, -1);
  let guard = 0;
  while (!s.includes(weekday(k)) && guard++ < 14) k = addDays(k, -1);
  return k;
}

export function currentStreak(
  completedKeys: string[],
  todayKey: string,
  schedule: number[] = ALL_DAYS,
  freezesAllowed = 0,
  refillEveryDays = 0
): number {
  const s = schedule.length ? schedule : ALL_DAYS;
  const set = new Set(completedKeys);
  let cursor = isDue(todayKey, s) ? todayKey : prevDueDay(todayKey, s);
  if (cursor === todayKey && !set.has(todayKey)) cursor = prevDueDay(todayKey, s);
  let streak = 0;
  let available = freezesAllowed;
  let sinceUse = 0;
  let guard = 0;
  while (guard++ < 3660) {
    if (set.has(cursor)) {
      streak++;
      sinceUse++;
      if (refillEveryDays > 0 && available < freezesAllowed && sinceUse >= refillEveryDays) {
        available++;
        sinceUse = 0;
      }
    } else if (available > 0) {
      available--;
      sinceUse = 0;
    } else {
      break;
    }
    cursor = prevDueDay(cursor, s);
  }
  return streak;
}

export function bestStreak(completedKeys: string[], schedule: number[] = ALL_DAYS): number {
  const unique = [...new Set(completedKeys)].sort();
  if (unique.length === 0) return 0;
  const s = schedule.length ? schedule : ALL_DAYS;
  const cset = new Set(unique);
  let best = 0;
  let run = 0;
  let cursor = unique[0];
  const last = unique[unique.length - 1];
  let guard = 0;
  while (cursor <= last && guard++ < 36600) {
    if (s.includes(weekday(cursor))) {
      if (cset.has(cursor)) {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    cursor = addDays(cursor, 1);
  }
  return best;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/streaks.test.ts`
Expected: PASS, every test in the file, including every pre-existing test
from before this task.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/streaks.ts lib/streaks.test.ts
git commit -m "feat: add optional freeze-refill parameter to currentStreak"
```

---

### Task G3: Habit model gains targetType and weeklyTarget

**Files:**
- Modify: `lib/models/habit.ts`, `lib/habits.ts`, `actions/habits.ts`
- Test: `lib/habits.test.ts`

**Interfaces:**
- Produces: `Habit`/`NewHabit` (`lib/habits.ts`) gain
  `targetType: "schedule" | "weekly"` (always concrete on `Habit`, defaults
  to `"schedule"`) and `weeklyTarget?: number` (concrete `3` when
  `targetType === "weekly"` and the stored value is missing or not a
  positive number; otherwise passed through as-is). Consumed later by
  `lib/habitStreaks.ts` (Task G4) and `lib/stats.ts` (Task G6).

- [ ] **Step 1: Write the failing test**

Append to `lib/habits.test.ts` (same file, same imports and `USER` const,
inside the existing `"habits data layer"` describe block, after the last
`it`):

```ts
  it("round-trips targetType and weeklyTarget, defaulting when omitted or invalid", async () => {
    const a = await createHabit({ userId: USER, name: "Gym", type: "checkbox", targetType: "weekly", weeklyTarget: 4 });
    expect(a.targetType).toBe("weekly");
    expect(a.weeklyTarget).toBe(4);

    const b = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    expect(b.targetType).toBe("schedule");
    expect(b.weeklyTarget).toBeUndefined();

    const c = await createHabit({ userId: USER, name: "Bad", type: "checkbox", targetType: "weekly" });
    expect(c.weeklyTarget).toBe(3);

    const upd = await updateHabit(USER, a._id, { weeklyTarget: 5 });
    expect(upd?.weeklyTarget).toBe(5);
  });
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test -- lib/habits.test.ts`
Expected: FAIL. `targetType` is not yet a field on the schema or the
`Habit`/`NewHabit` types, so `a.targetType` is `undefined`, not `"weekly"`.

- [ ] **Step 3: Implement**

In `lib/models/habit.ts`, add two fields to the schema (after
`freezesAllowed`):

```ts
    targetType: { type: String, enum: ["schedule", "weekly"], default: "schedule" },
    weeklyTarget: { type: Number, min: 1 },
```

Replace the full contents of `lib/habits.ts` with:

```ts
import { connectDb } from "./db";
import { Habit as HabitModel } from "./models/habit";

export type HabitType = "checkbox" | "quantity";

export type NewHabit = {
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
  schedule?: number[];
  freezesAllowed?: number;
  targetType?: "schedule" | "weekly";
  weeklyTarget?: number;
};

export type Habit = {
  _id: string;
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
  order: number;
  archived: boolean;
  schedule: number[];
  freezesAllowed: number;
  targetType: "schedule" | "weekly";
  weeklyTarget?: number;
};

function serialize(doc: Record<string, unknown>): Habit {
  const targetType: "schedule" | "weekly" = doc.targetType === "weekly" ? "weekly" : "schedule";
  const rawWeeklyTarget = doc.weeklyTarget as number | undefined;
  return {
    _id: String(doc._id),
    userId: String(doc.userId),
    name: doc.name as string,
    type: doc.type as HabitType,
    emoji: doc.emoji as string | undefined,
    color: doc.color as string | undefined,
    unit: doc.unit as string | undefined,
    goal: doc.goal as number | undefined,
    order: (doc.order as number) ?? 0,
    archived: Boolean(doc.archived),
    schedule: (doc.schedule as number[] | undefined)?.length
      ? (doc.schedule as number[])
      : [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: typeof doc.freezesAllowed === "number" ? doc.freezesAllowed : 2,
    targetType,
    weeklyTarget: targetType === "weekly"
      ? (typeof rawWeeklyTarget === "number" && rawWeeklyTarget > 0 ? rawWeeklyTarget : 3)
      : rawWeeklyTarget,
  };
}

export async function createHabit(input: NewHabit): Promise<Habit> {
  await connectDb();
  const count = await HabitModel.countDocuments({ userId: input.userId });
  const doc = await HabitModel.create({ ...input, order: count });
  return serialize(doc.toObject());
}

export async function listHabits(
  userId: string,
  opts: { includeArchived?: boolean } = {}
): Promise<Habit[]> {
  await connectDb();
  const filter: Record<string, unknown> = { userId };
  if (!opts.includeArchived) filter.archived = { $ne: true };
  const docs = await HabitModel.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  return docs.map((d) => serialize(d as Record<string, unknown>));
}

export async function getHabit(userId: string, id: string): Promise<Habit | null> {
  await connectDb();
  const doc = await HabitModel.findOne({ _id: id, userId }).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function updateHabit(
  userId: string,
  id: string,
  patch: Partial<NewHabit>
): Promise<Habit | null> {
  await connectDb();
  const safe: Partial<NewHabit> = { ...patch };
  delete (safe as { userId?: string }).userId;
  if (Object.keys(safe).length === 0) {
    const current = await HabitModel.findOne({ _id: id, userId }).lean();
    return current ? serialize(current as Record<string, unknown>) : null;
  }
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: safe },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function setArchived(
  userId: string,
  id: string,
  archived: boolean
): Promise<Habit | null> {
  await connectDb();
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: { archived } },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function reorderHabits(userId: string, orderedIds: string[]): Promise<void> {
  await connectDb();
  await Promise.all(
    orderedIds.map((id, index) =>
      HabitModel.updateOne({ _id: id, userId }, { $set: { order: index } })
    )
  );
}
```

Replace the `parseHabit` function in `actions/habits.ts` (do not change
`createHabitAction`, `updateHabitAction`, `archiveHabitAction`, or
`reorderHabitsAction`):

```ts
function parseHabit(formData: FormData) {
  const type = String(formData.get("type")) as HabitType;
  const goalRaw = formData.get("goal");
  const targetType: "schedule" | "weekly" = formData.get("targetType") === "weekly" ? "weekly" : "schedule";
  const scheduleRaw = formData
    .getAll("schedule")
    .map((d) => Number(d))
    .filter((n) => !Number.isNaN(n));
  const freezesRaw = formData.get("freezesAllowed");
  const weeklyTargetRaw = formData.get("weeklyTarget");
  return {
    name: String(formData.get("name") ?? "").trim(),
    type,
    emoji: (formData.get("emoji") as string) || undefined,
    color: (formData.get("color") as string) || undefined,
    unit: type === "quantity" ? (formData.get("unit") as string) || undefined : undefined,
    goal: type === "quantity" && goalRaw ? Number(goalRaw) : undefined,
    schedule: scheduleRaw.length ? scheduleRaw : [0, 1, 2, 3, 4, 5, 6],
    freezesAllowed: freezesRaw != null && freezesRaw !== "" ? Math.max(0, Number(freezesRaw)) : 2,
    targetType,
    weeklyTarget: targetType === "weekly" && weeklyTargetRaw != null && weeklyTargetRaw !== ""
      ? Math.max(1, Number(weeklyTargetRaw))
      : undefined,
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test -- lib/habits.test.ts`
Expected: PASS, every test in the file, including every pre-existing test.

- [ ] **Step 5: Run the full suite and type-check**

Run: `npm test && npx tsc --noEmit`
Expected: both clean. `actions/habits.ts` has no dedicated test file (same
as every other file in `actions/`); it is covered by the type-check here and
the UI/build checks in later tasks.

- [ ] **Step 6: Commit**

```bash
git add lib/models/habit.ts lib/habits.ts lib/habits.test.ts actions/habits.ts
git commit -m "feat: add targetType and weeklyTarget to the habit model"
```

---

### Task G4: Centralized habit streak helpers

**Files:**
- Create: `lib/habitStreaks.ts`
- Test: `lib/habitStreaks.test.ts`

**Interfaces:**
- Consumes: `isDue`, `currentStreak`, `bestStreak` (`lib/streaks.ts`, Task
  G2), `currentWeeklyStreak`, `bestWeeklyStreak` (`lib/weeklyStreaks.ts`,
  Task G1), the `Habit` type (`lib/habits.ts`, Task G3).
- Produces: `habitIsDue(habit, dayKey): boolean`,
  `habitStreakUnit(habit): "day" | "week"`,
  `habitCurrentStreak(habit, completedKeys, today): number`,
  `habitBestStreak(habit, completedKeys): number`, consumed later by
  `lib/stats.ts` (Task G6) and `app/page.tsx` (Task G9).

- [ ] **Step 1: Write the failing tests**

Create `lib/habitStreaks.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { habitIsDue, habitStreakUnit, habitCurrentStreak, habitBestStreak } from "@/lib/habitStreaks";

describe("habitIsDue", () => {
  it("defers to the weekday schedule for a scheduled habit", () => {
    expect(habitIsDue({ targetType: "schedule", schedule: [1, 3, 5] }, "2026-12-15")).toBe(false); // Tue
    expect(habitIsDue({ targetType: "schedule", schedule: [1, 3, 5] }, "2026-12-16")).toBe(true); // Wed
  });

  it("is always true for a weekly-target habit", () => {
    expect(habitIsDue({ targetType: "weekly", schedule: [] }, "2026-12-15")).toBe(true);
  });
});

describe("habitStreakUnit", () => {
  it("is day for schedule habits and week for weekly habits", () => {
    expect(habitStreakUnit({ targetType: "schedule" })).toBe("day");
    expect(habitStreakUnit({ targetType: "weekly" })).toBe("week");
  });
});

describe("habitCurrentStreak and habitBestStreak", () => {
  it("routes a scheduled habit to the daily streak functions", () => {
    const done = ["2026-12-13", "2026-12-14", "2026-12-15"];
    const habit = { targetType: "schedule" as const, schedule: [0, 1, 2, 3, 4, 5, 6], freezesAllowed: 0, weeklyTarget: undefined };
    expect(habitCurrentStreak(habit, done, "2026-12-15")).toBe(3);
    expect(habitBestStreak(habit, done)).toBe(3);
  });

  it("routes a weekly habit to the weekly streak functions, defaulting a missing weeklyTarget to 3", () => {
    const done = ["2026-12-14", "2026-12-15", "2026-12-16"]; // 3 days in the week of 2026-12-13
    const habit = { targetType: "weekly" as const, schedule: [], freezesAllowed: 0, weeklyTarget: undefined };
    expect(habitCurrentStreak(habit, done, "2026-12-17")).toBe(1);
    expect(habitBestStreak(habit, done)).toBe(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/habitStreaks.test.ts`
Expected: FAIL. `@/lib/habitStreaks` does not exist yet.

- [ ] **Step 3: Implement**

Create `lib/habitStreaks.ts`:

```ts
import type { Habit } from "./habits";
import { currentStreak, bestStreak, isDue } from "./streaks";
import { currentWeeklyStreak, bestWeeklyStreak } from "./weeklyStreaks";

const FREEZE_REFILL_DAYS = 30;
const FREEZE_REFILL_WEEKS = 4;

export function habitIsDue(habit: Pick<Habit, "targetType" | "schedule">, dayKey: string): boolean {
  if (habit.targetType === "weekly") return true;
  return isDue(dayKey, habit.schedule);
}

export function habitStreakUnit(habit: Pick<Habit, "targetType">): "day" | "week" {
  return habit.targetType === "weekly" ? "week" : "day";
}

export function habitCurrentStreak(
  habit: Pick<Habit, "targetType" | "weeklyTarget" | "schedule" | "freezesAllowed">,
  completedKeys: string[],
  today: string
): number {
  if (habit.targetType === "weekly") {
    return currentWeeklyStreak(completedKeys, today, habit.weeklyTarget ?? 3, habit.freezesAllowed, FREEZE_REFILL_WEEKS);
  }
  return currentStreak(completedKeys, today, habit.schedule, habit.freezesAllowed, FREEZE_REFILL_DAYS);
}

export function habitBestStreak(
  habit: Pick<Habit, "targetType" | "weeklyTarget" | "schedule">,
  completedKeys: string[]
): number {
  if (habit.targetType === "weekly") {
    return bestWeeklyStreak(completedKeys, habit.weeklyTarget ?? 3);
  }
  return bestStreak(completedKeys, habit.schedule);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/habitStreaks.test.ts`
Expected: PASS, all tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/habitStreaks.ts lib/habitStreaks.test.ts
git commit -m "feat: add centralized habit streak helpers (schedule vs weekly)"
```

---

### Task G5: Weekly badge thresholds

**Files:**
- Modify: `lib/badges.ts`
- Test: `lib/badges.test.ts`

**Interfaces:**
- Produces: `WEEKLY_BADGE_THRESHOLDS = [4, 12, 52] as const`; `earnedBadges`
  gains an optional second parameter `thresholds: readonly number[] = BADGE_THRESHOLDS`.
  Consumed later by `components/BadgeRow.tsx` (Task G7).

- [ ] **Step 1: Write the failing tests**

Update the import line at the top of `lib/badges.test.ts` to
`import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";`,
then append this describe block at the end of the file (leave the existing
`"earnedBadges"` describe block unchanged):

```ts
describe("earnedBadges with the weekly threshold set", () => {
  it("has three thresholds: 4, 12, 52", () => {
    expect(WEEKLY_BADGE_THRESHOLDS).toEqual([4, 12, 52]);
  });

  it("earns exactly the weekly thresholds met", () => {
    expect(earnedBadges(3, WEEKLY_BADGE_THRESHOLDS)).toEqual([]);
    expect(earnedBadges(4, WEEKLY_BADGE_THRESHOLDS)).toEqual([4]);
    expect(earnedBadges(12, WEEKLY_BADGE_THRESHOLDS)).toEqual([4, 12]);
    expect(earnedBadges(52, WEEKLY_BADGE_THRESHOLDS)).toEqual([4, 12, 52]);
  });

  it("defaults to the daily thresholds when the second argument is omitted", () => {
    expect(earnedBadges(30)).toEqual([7, 30]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/badges.test.ts`
Expected: FAIL. `WEEKLY_BADGE_THRESHOLDS` is not exported yet, and
`earnedBadges` does not yet accept a second argument.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/badges.ts` with:

```ts
export const BADGE_THRESHOLDS = [7, 30, 100] as const;
export const WEEKLY_BADGE_THRESHOLDS = [4, 12, 52] as const;

export function earnedBadges(best: number, thresholds: readonly number[] = BADGE_THRESHOLDS): number[] {
  return thresholds.filter((t) => best >= t);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/badges.test.ts`
Expected: PASS, all tests, including every pre-existing test.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/badges.ts lib/badges.test.ts
git commit -m "feat: add weekly badge thresholds"
```

---

### Task G6: Habit stats use the centralized streak helpers

**Files:**
- Modify: `lib/stats.ts`
- Test: `lib/stats.test.ts`, `lib/coach.test.ts`

**Interfaces:**
- Consumes: `habitCurrentStreak`, `habitBestStreak` (`lib/habitStreaks.ts`,
  Task G4).
- Produces: `HabitStat` gains `targetType: "schedule" | "weekly"` and
  `weeklyTarget?: number`, consumed later by `app/stats/page.tsx` (Task
  G10).

**Important (see Global Constraints):** `HabitStat` is also imported by
`lib/coach.ts`'s `buildCoachSummary`, and `lib/coach.test.ts` constructs two
`HabitStat`-shaped literals directly. Adding a required `targetType` field
to `HabitStat` means those two literals will fail `tsc` (while still passing
`vitest`, which does not type-check) unless they are updated in this same
task. Do not skip Step 1b below.

- [ ] **Step 1: Write the failing tests**

Replace the full contents of `lib/stats.test.ts` with:

```ts
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { overallStats, habitStats, type HabitStat } from "@/lib/stats";
import { createHabit } from "@/lib/habits";
import { setLog } from "@/lib/logs";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("overallStats", () => {
  it("aggregates across habits", () => {
    const stats: HabitStat[] = [
      { habitId: "a", name: "A", schedule: [0, 1, 2, 3, 4, 5, 6], targetType: "schedule", totalCompleted: 5, current: 2, best: 4, completedKeys: [] },
      { habitId: "b", name: "B", schedule: [0, 1, 2, 3, 4, 5, 6], targetType: "schedule", totalCompleted: 3, current: 0, best: 6, completedKeys: [] },
    ];
    expect(overallStats(stats)).toEqual({ habits: 2, totalCompleted: 8, bestOverall: 6 });
  });

  it("handles empty input", () => {
    expect(overallStats([])).toEqual({ habits: 0, totalCompleted: 0, bestOverall: 0 });
  });
});

describe("habitStats data layer", () => {
  it("returns color, schedule, and completed keys for a scheduled habit", async () => {
    const habit = await createHabit({
      userId: "u1",
      name: "Flute",
      type: "checkbox",
      color: "#336699",
      schedule: [1, 2, 3, 4, 5],
    });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-15", type: "checkbox", value: true });

    const [stat] = await habitStats("u1", "2026-12-17");
    expect(stat.color).toBe("#336699");
    expect(stat.schedule).toEqual([1, 2, 3, 4, 5]);
    expect(stat.completedKeys).toEqual(["2026-12-14", "2026-12-15"]);
    expect(stat.targetType).toBe("schedule");
  });

  it("computes weekly current/best streak for a weekly-target habit", async () => {
    const habit = await createHabit({
      userId: "u1",
      name: "Gym",
      type: "checkbox",
      targetType: "weekly",
      weeklyTarget: 2,
    });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: "u1", habitId: habit._id, date: "2026-12-15", type: "checkbox", value: true });

    const [stat] = await habitStats("u1", "2026-12-17");
    expect(stat.targetType).toBe("weekly");
    expect(stat.weeklyTarget).toBe(2);
    expect(stat.current).toBe(1);
    expect(stat.best).toBe(1);
  });
});
```

Then, in `lib/coach.test.ts`, update the `stats` array (do not change
`habits`, and do not change `lib/coach.ts` itself):

```ts
const stats: HabitStat[] = [
  { habitId: "h1", name: "German", schedule: [0,1,2,3,4,5,6], targetType: "schedule", totalCompleted: 10, current: 3, best: 7, completedKeys: [] },
  { habitId: "h2", name: "Flute", schedule: [1,3,5], targetType: "schedule", totalCompleted: 4, current: 1, best: 2, completedKeys: [] },
];
```

(This file already imports `type { HabitStat } from "@/lib/stats"` from the
prior increment's fix; keep that import.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/stats.test.ts lib/coach.test.ts && npx tsc --noEmit`
Expected: the data-layer test for the weekly habit FAILs (`habitStats`
doesn't know about `targetType`/`weeklyTarget` yet); `tsc` reports errors on
both updated literals until Step 3 lands.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/stats.ts` with:

```ts
import { listHabits } from "./habits";
import { getCompletedKeys } from "./logs";
import { habitCurrentStreak, habitBestStreak } from "./habitStreaks";

export type HabitStat = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  schedule: number[];
  targetType: "schedule" | "weekly";
  weeklyTarget?: number;
  totalCompleted: number;
  current: number;
  best: number;
  completedKeys: string[];
};

export function overallStats(stats: HabitStat[]): {
  habits: number;
  totalCompleted: number;
  bestOverall: number;
} {
  return {
    habits: stats.length,
    totalCompleted: stats.reduce((sum, s) => sum + s.totalCompleted, 0),
    bestOverall: stats.reduce((max, s) => Math.max(max, s.best), 0),
  };
}

export async function habitStats(userId: string, todayKey: string): Promise<HabitStat[]> {
  const habits = await listHabits(userId);
  return Promise.all(
    habits.map(async (h) => {
      const keys = await getCompletedKeys(userId, h._id);
      return {
        habitId: h._id,
        name: h.name,
        emoji: h.emoji,
        color: h.color,
        schedule: h.schedule,
        targetType: h.targetType,
        weeklyTarget: h.weeklyTarget,
        totalCompleted: keys.length,
        current: habitCurrentStreak(h, keys, todayKey),
        best: habitBestStreak(h, keys),
        completedKeys: keys,
      };
    })
  );
}
```

- [ ] **Step 4: Run tests and type-check to verify they pass**

Run: `npm test -- lib/stats.test.ts lib/coach.test.ts && npx tsc --noEmit`
Expected: both clean.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/stats.ts lib/stats.test.ts lib/coach.test.ts
git commit -m "feat: compute habit stats via the centralized streak helpers"
```

---

### Task G7: Period-aware BadgeRow, StreakChip, and HeatmapStrip

**Files:**
- Modify: `components/BadgeRow.tsx`, `components/StreakChip.tsx`,
  `components/HeatmapStrip.tsx`

**Interfaces:**
- Consumes: `BADGE_THRESHOLDS`, `WEEKLY_BADGE_THRESHOLDS`, `earnedBadges`
  (`lib/badges.ts`, Task G5).
- Produces: `BadgeRow` gains `period?: "day" | "week"` (default `"day"`).
  `StreakChip` gains `unit?: "day" | "week"` (default `"day"`).
  `HeatmapStrip`'s props change from `schedule`/`freezesAllowed` to
  `streak: number` and `unit?: "day" | "week"` (default `"day"`), and it no
  longer imports or calls `currentStreak` itself. Consumed later by
  `app/page.tsx` (Task G9) and `app/stats/page.tsx` (Task G10).

- [ ] **Step 1: Replace BadgeRow**

Replace the full contents of `components/BadgeRow.tsx` with:

```tsx
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";

export function BadgeRow({ best, color, period = "day" }: { best: number; color?: string; period?: "day" | "week" }) {
  const thresholds = period === "week" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
  const unit = period === "week" ? "week" : "day";
  const earned = new Set(earnedBadges(best, thresholds));
  return (
    <div className="flex gap-2" role="list" aria-label="Streak badges">
      {thresholds.map((threshold, index) => {
        const isEarned = earned.has(threshold);
        const label = `${threshold}-${unit} streak`;
        return (
          <span
            key={threshold}
            role="listitem"
            title={isEarned ? label : `${label} (locked)`}
            aria-label={isEarned ? label : `${label} (locked)`}
            className={isEarned ? "hg-badge hg-badge-earned" : "hg-badge"}
            style={isEarned ? { color: color ?? "var(--green)" } : undefined}
          >
            <BadgeIcon index={index} />
          </span>
        );
      })}
    </div>
  );
}

function BadgeIcon({ index }: { index: number }) {
  if (index === 0) {
    return (
      <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21v-9" />
        <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" />
        <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" />
      </svg>
    );
  }
  if (index === 1) {
    return (
      <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-2-5-6-7-9-6 0 5 3 9 9 8" />
        <path d="M12 11c1-3 3-4 5-4 0 3-1 5-5 5" />
      </svg>
    );
  }
  return (
    <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="2.4" />
      <circle cx="9" cy="12" r="2.4" />
      <circle cx="15" cy="12" r="2.4" />
      <circle cx="12" cy="14" r="2.4" />
      <path d="M12 21v-6" />
    </svg>
  );
}
```

- [ ] **Step 2: Replace StreakChip**

Replace the full contents of `components/StreakChip.tsx` with:

```tsx
export function StreakChip({ days, unit = "day" }: { days: number; unit?: "day" | "week" }) {
  if (days <= 0) return <span className="hg-streak-empty">no streak yet</span>;
  const plural = days === 1 ? unit : `${unit}s`;
  return (
    <span
      className="hg-streak"
      title="current streak"
      aria-label={`current streak: ${days} ${plural}`}
    >
      <svg className="hg-flame" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12.3 2.2c-.6 2.5-2.1 3.6-3.4 5.3-1.5 1.9-2.4 3.9-2.2 6.1.3 3.5 3 6.1 6.4 6 3.2-.1 5.6-2.8 5.6-6 0-2-.8-3.4-1.9-4.8-.7 1-.6 2.1-1.6 2.7.5-2.6-.4-5-2-6.9-.4-.5-.8-1-.9-1.7z" />
        <path
          className="hg-flame-inner"
          d="M12.3 11c-.5 1-1.6 1.7-1.6 3.1 0 1.4 1.1 2.5 2.4 2.5 1.3 0 2.3-1.1 2.3-2.4 0-1.1-.6-1.8-1.3-2.6-.3.6-.3 1.3-1 1.6.2-.9-.3-1.6-1.2-2.2z"
        />
      </svg>
      <span className="hg-streak-num">{days}</span>
    </span>
  );
}
```

- [ ] **Step 3: Replace HeatmapStrip**

Replace the full contents of `components/HeatmapStrip.tsx` with:

```tsx
import { addDays } from "@/lib/date";
import { StreakChip } from "./StreakChip";

export function HeatmapStrip({
  habitName,
  color,
  completedKeys,
  today,
  streak,
  unit = "day",
  days = 30,
}: {
  habitName: string;
  color?: string;
  completedKeys: string[];
  today: string;
  streak: number;
  unit?: "day" | "week";
  days?: number;
}) {
  const done = new Set(completedKeys);
  const cells = Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <span className="hg-heat-label w-28 truncate text-sm">{habitName}</span>
      <div className="flex flex-1 gap-0.5">
        {cells.map((key) => (
          <span
            key={key}
            className="hg-heat-cell h-4 flex-1"
            title={key}
            style={{ background: done.has(key) ? (color ?? "var(--heat)") : "transparent" }}
          />
        ))}
      </div>
      <StreakChip days={streak} unit={unit} />
    </div>
  );
}
```

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit`
Expected: errors on `HeatmapStrip`'s only caller, `app/page.tsx` (it still
passes the old `schedule`/`freezesAllowed` props). This is expected; Task G9
updates that call site. Confirm the errors are confined to `app/page.tsx`
and that `components/BadgeRow.tsx`, `components/StreakChip.tsx`, and
`components/HeatmapStrip.tsx` themselves report no errors.

Run: `npm test`
Expected: PASS, all files (none of these three components have their own
test file).

- [ ] **Step 5: Commit**

```bash
git add components/BadgeRow.tsx components/StreakChip.tsx components/HeatmapStrip.tsx
git commit -m "feat: make BadgeRow, StreakChip, and HeatmapStrip period-aware"
```

---

### Task G8: Target-type toggle in the habit form

**Files:**
- Modify: `components/HabitForm.tsx`

**Interfaces:** none (no exports outside the component's own prop shape,
which is unchanged: `action`, `initial`, `submitLabel`).

- [ ] **Step 1: Replace HabitForm**

Replace the full contents of `components/HabitForm.tsx` with:

```tsx
"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";

const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function HabitForm({
  action,
  initial,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  initial?: Partial<Habit>;
  submitLabel: string;
}) {
  const [type, setType] = useState(initial?.type ?? "checkbox");
  const [schedule, setSchedule] = useState<number[]>(initial?.schedule ?? [0, 1, 2, 3, 4, 5, 6]);
  const [targetType, setTargetType] = useState<"schedule" | "weekly">(initial?.targetType ?? "schedule");

  function toggleDay(day: number) {
    setSchedule((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  }

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input name="emoji" aria-label="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="hg-field w-16 px-2 py-2 text-center" />
      <input name="name" aria-label="Habit name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="hg-field min-w-48 flex-1 px-3 py-2" />
      <select name="type" value={type} onChange={(e) => setType(e.target.value as Habit["type"])} className="hg-field px-3 py-2">
        <option value="checkbox">Checkbox</option>
        <option value="quantity">Quantity</option>
      </select>
      {type === "quantity" && (
        <>
          <input name="unit" aria-label="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="hg-field w-32 px-3 py-2" />
          <input name="goal" type="number" min={0} aria-label="daily goal" defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="hg-field w-28 px-3 py-2" />
        </>
      )}
      <input name="color" type="color" defaultValue={initial?.color ?? "#7c9c6a"} aria-label="habit color" className="hg-swatch h-10 w-12" />

      <div className="flex flex-col gap-1" role="group" aria-label="Target type">
        <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Target</span>
        <div className="flex gap-3 text-sm">
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="targetType"
              value="schedule"
              checked={targetType === "schedule"}
              onChange={() => setTargetType("schedule")}
            />
            Specific days
          </label>
          <label className="flex items-center gap-1">
            <input
              type="radio"
              name="targetType"
              value="weekly"
              checked={targetType === "weekly"}
              onChange={() => setTargetType("weekly")}
            />
            Times per week
          </label>
        </div>
      </div>

      {targetType === "schedule" ? (
        <div className="flex flex-col gap-1" role="group" aria-label="Due days">
          <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Due days</span>
          <div className="flex gap-1">
            {WEEKDAY_LETTERS.map((letter, day) => {
              const checked = schedule.includes(day);
              return (
                <label
                  key={day}
                  title={WEEKDAY_NAMES[day]}
                  className="hg-day flex h-9 w-9 cursor-pointer items-center justify-center text-xs select-none"
                  style={{
                    background: checked ? "var(--green)" : "transparent",
                    color: checked ? "var(--check-mark)" : "var(--ink)",
                  }}
                >
                  <input
                    type="checkbox"
                    name="schedule"
                    value={day}
                    checked={checked}
                    onChange={() => toggleDay(day)}
                    aria-label={WEEKDAY_NAMES[day]}
                    className="sr-only"
                  />
                  {letter}
                </label>
              );
            })}
          </div>
        </div>
      ) : (
        <label className="flex flex-col gap-1">
          <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Times per week</span>
          <input
            name="weeklyTarget"
            type="number"
            min={1}
            max={7}
            defaultValue={initial?.weeklyTarget ?? 3}
            className="hg-field w-20 px-3 py-2"
          />
        </label>
      )}

      <label className="flex flex-col gap-1">
        <span className="hg-muted text-xs font-semibold tracking-wide uppercase">Streak freezes</span>
        <input
          name="freezesAllowed"
          type="number"
          min={0}
          defaultValue={initial?.freezesAllowed ?? 2}
          className="hg-field w-20 px-3 py-2"
        />
      </label>

      <button type="submit" className="hg-btn-primary px-5 py-2">{submitLabel}</button>
    </form>
  );
}
```

Note: when `targetType` is `"weekly"`, the weekday checkboxes (`name="schedule"`)
are unmounted, so the submitted form has no `schedule` entries at all; the
existing `parseHabit` (Task G3) already defaults a missing/empty schedule to
daily, which is harmless since a weekly habit's `schedule` is never read for
streak purposes.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: clean (this component's only callers, `app/habits/page.tsx` via
`HabitAdminRow`/direct use and `components/QuickAdd.tsx`, pass the same
`action`/`initial`/`submitLabel` props as before, which are unchanged).

Run: `npm test`
Expected: PASS, all files (no dedicated test file for this component).

- [ ] **Step 3: Commit**

```bash
git add components/HabitForm.tsx
git commit -m "feat: add a target-type toggle to the habit form"
```

---

### Task G9: Wire weekly streaks into the Today page

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `habitCurrentStreak`, `habitIsDue`, `habitStreakUnit`
  (`lib/habitStreaks.ts`, Task G4), `HeatmapStrip`'s new `streak`/`unit`
  props (Task G7).

- [ ] **Step 1: Replace the page**

Replace the full contents of `app/page.tsx` with:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { getLogsInRange, getCompletedKeys } from "@/lib/logs";
import { habitCurrentStreak, habitIsDue, habitStreakUnit } from "@/lib/habitStreaks";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { getUserById } from "@/lib/users";
import { HabitRow } from "@/components/HabitRow";
import { CalendarSection } from "@/components/CalendarSection";
import { HeatmapStrip } from "@/components/HeatmapStrip";
import { VerifyBanner } from "@/components/VerifyBanner";
import { CoachCard } from "@/components/CoachCard";

export default async function HomePage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const account = await getUserById(userId);

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const [year, month] = today.split("-").map(Number);
  const monthFrom = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const monthTo = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const monthLogs = await getLogsInRange(userId, monthFrom, monthTo);

  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));

  const completedByDay: Record<string, number> = {};
  const valuesByDay: Record<string, Record<string, boolean | number>> = {};
  for (const l of monthLogs) {
    valuesByDay[l.date] = valuesByDay[l.date] ?? {};
    valuesByDay[l.date][l.habitId] = l.value;
    if (l.completed) completedByDay[l.date] = (completedByDay[l.date] ?? 0) + 1;
  }

  const completedKeysByHabit = new Map<string, string[]>();
  for (const h of habits) completedKeysByHabit.set(h._id, await getCompletedKeys(userId, h._id));

  const streakByHabit = new Map<string, number>();
  for (const h of habits) {
    streakByHabit.set(h._id, habitCurrentStreak(h, completedKeysByHabit.get(h._id) ?? [], today));
  }

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      {account && !account.emailVerified ? <VerifyBanner /> : null}
      <CoachCard />
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Today</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
        </nav>
      </header>

      {habits.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {habits.map((h) => (
              <HabitRow
                key={h._id}
                habit={h}
                date={today}
                todayValue={valueByHabit.get(h._id) ?? null}
                streak={streakByHabit.get(h._id) ?? 0}
                restDay={!habitIsDue(h, today)}
              />
            ))}
          </ul>

          <section>
            <h2 className="hg-display mb-3 text-3xl">This month</h2>
            <CalendarSection
              year={year}
              month={month}
              total={habits.length}
              completedByDay={completedByDay}
              habits={habits}
              valuesByDay={valuesByDay}
            />
          </section>

          <section>
            <h2 className="hg-display mb-3 text-3xl">Last 30 days</h2>
            <div className="hg-card p-4">
              {habits.map((h) => (
                <HeatmapStrip
                  key={h._id}
                  habitName={h.name}
                  color={h.color}
                  completedKeys={completedKeysByHabit.get(h._id) ?? []}
                  today={today}
                  streak={streakByHabit.get(h._id) ?? 0}
                  unit={habitStreakUnit(h)}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Verify**

Run: `npm test && npx tsc --noEmit`
Expected: both clean, no remaining `tsc` errors anywhere (this resolves the
`HeatmapStrip` call-site errors noted in Task G7 Step 4).

- [ ] **Step 3: Commit**

```bash
git add app/page.tsx
git commit -m "feat: wire weekly-target streaks and rest-day logic into the today page"
```

---

### Task G10: Wire weekly targets and period-aware badges into the Stats page

**Files:**
- Modify: `app/stats/page.tsx`

**Interfaces:**
- Consumes: `HabitStat`'s `targetType`/`weeklyTarget` (`lib/stats.ts`, Task
  G6), `BadgeRow`'s `period` prop (Task G7).

- [ ] **Step 1: Replace the page**

Replace the full contents of `app/stats/page.tsx` with:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { BadgeRow } from "@/components/BadgeRow";
import { YearHeatmap } from "@/components/YearHeatmap";

export default async function StatsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(userId, today);
  const overall = overallStats(stats);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">Stats</h1>
        </div>
        <Link href="/" className="hg-link text-sm">Today</Link>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <div className="space-y-4">
        {stats.map((s) => (
          <section key={s.habitId} className="hg-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-semibold">
                {s.emoji} {s.name}{" "}
                {s.targetType === "weekly" && (
                  <em className="hg-muted text-sm font-normal">({s.weeklyTarget}x/week)</em>
                )}
              </h2>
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
    </main>
  );
}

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

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="hg-card p-4 text-center">
      <div className="hg-stat-value text-5xl">{value}</div>
      <div className="hg-muted mt-1 text-xs font-semibold tracking-wide uppercase">{label}</div>
    </div>
  );
}
```

- [ ] **Step 2: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file; `tsc` reports no errors
anywhere in the project; `next build` compiles and generates every route
successfully, including `/` and `/stats`.

- [ ] **Step 3: Commit**

```bash
git add app/stats/page.tsx
git commit -m "feat: show weekly target and period-aware badges on the stats page"
```

---

## Self-Review Notes

- Spec coverage: Tasks G1-G2 cover spec section 4's two streak-math
  additions (weekly streaks, freeze refill). Task G3 covers section 2 (data
  model) and section 6's `lib/models/habit.ts`/`lib/habits.ts`/
  `actions/habits.ts` boundary. Task G4 covers section 4's centralized
  helper. Task G5 covers section 5 (badges). Task G6 covers section 6's
  `lib/stats.ts` boundary. Tasks G7-G8 cover section 6's UI boundary. Tasks
  G9-G10 cover section 6's page-wiring boundary. Section 3 (week boundary)
  is covered by Task G1's `weekKey`. Section 9's "no migration" claim is
  honored throughout: no task writes a one-time migration script, since
  every function here is a pure derivation recomputed from existing data.
- No placeholders: every step has complete, runnable code.
- Type consistency checked across tasks: `habitCurrentStreak`/
  `habitBestStreak`/`habitIsDue`/`habitStreakUnit` (Task G4) take the exact
  `Pick<Habit, ...>` shapes that `Habit` (Task G3) and `HabitStat` (Task G6)
  both satisfy; `BadgeRow`'s `period` prop and `HeatmapStrip`'s `unit` prop
  (Task G7) use the same `"day" | "week"` union as `habitStreakUnit`'s
  return type (Task G4) and `HabitStat.targetType`/`Habit.targetType`'s
  `"schedule" | "weekly"` union (Task G3), so `s.targetType === "weekly" ? "week" : "day"`
  (Task G10) and `habitStreakUnit(h)` (Task G9) both produce values that
  slot directly into `period`/`unit` without casting.
- Explicitly flagged the one place a past increment regressed on this
  exact issue (widening `HabitStat` broke an untyped `lib/coach.test.ts`
  fixture while `npm test` stayed green): Task G6 calls it out in its own
  text and requires updating `lib/coach.test.ts` in the same task, with an
  explicit `npx tsc --noEmit` step, not just `npm test`.
