# Edit/Reorder + Rest Days + Streak Freeze Implementation Plan

> REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox steps.

**Goal:** Per-weekday schedules (rest days), auto streak-freeze pool, and edit/reorder habit UI, on `main`.

**Architecture:** Streak math becomes schedule- and freeze-aware in pure `lib/streaks.ts` (backward-compatible defaults). Habit gains `schedule`/`freezesAllowed`. UI gains a weekday picker, a freezes field, edit, and up/down reorder.

**Tech Stack:** Next.js 16, Mongoose, Vitest + mongodb-memory-server.

## Global Constraints
- No em-dashes; no vendor/AI branding; no `Co-Authored-By`/`Claude`/`Anthropic` commit trailers.
- Weekday indices: 0 = Sunday ... 6 = Saturday.
- Streak functions MUST keep backward-compatible defaults: omitting `schedule` means daily; omitting `freezesAllowed` means 0. Existing streak tests must still pass unchanged.
- Current streak is freeze-aware; best streak is schedule-aware but NOT freeze-aware.
- Missing `schedule` reads as daily; missing `freezesAllowed` reads as 2 (no migration).
- Verify with `npx tsc --noEmit` + `npm run build`; data-layer/pure logic via `npm test`.

---

### Task Q1: Streak engine (schedule + freeze aware)

**Files:** Modify `lib/date.ts`, `lib/streaks.ts`; extend `lib/date.test.ts`, `lib/streaks.test.ts`.

**Interfaces:**
- `weekday(dayKey: string): number` (0-6, local).
- `isDue(dayKey: string, schedule?: number[]): boolean` (empty/omitted schedule = daily).
- `currentStreak(completedKeys, todayKey, schedule?: number[], freezesAllowed?: number): number`
- `bestStreak(completedKeys, schedule?: number[]): number`

- [ ] **Step 1: Add `weekday` test to `lib/date.test.ts`**
```ts
import { weekday } from "@/lib/date";
describe("weekday", () => {
  it("returns 0-6 for local dates", () => {
    expect(weekday("2026-12-15")).toBe(2); // Tuesday
    expect(weekday("2026-12-14")).toBe(1); // Monday
    expect(weekday("2026-12-20")).toBe(0); // Sunday
  });
});
```

- [ ] **Step 2: Rewrite `lib/streaks.test.ts`** (keep the 6 existing cases, add schedule/freeze cases). Add after the existing tests:
```ts
import { isDue } from "@/lib/streaks";
// Dec 2026 weekdays: 14 Mon,16 Wed,18 Fri,21 Mon,23 Wed,25 Fri (schedule [1,3,5])
describe("schedule + freeze", () => {
  it("isDue respects the schedule, empty = daily", () => {
    expect(isDue("2026-12-15", [1, 3, 5])).toBe(false); // Tue
    expect(isDue("2026-12-16", [1, 3, 5])).toBe(true);  // Wed
    expect(isDue("2026-12-15", [])).toBe(true);
  });
  it("current streak counts only scheduled days", () => {
    const done = ["2026-12-25", "2026-12-23", "2026-12-21", "2026-12-18"];
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 0)).toBe(4);
  });
  it("a freeze bridges one missed scheduled day", () => {
    const done = ["2026-12-25", "2026-12-21", "2026-12-18"]; // missed 12-23 (Wed)
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 1)).toBe(3);
  });
  it("breaks once freezes are exhausted", () => {
    const done = ["2026-12-25"]; // missed 23 and 21
    expect(currentStreak(done, "2026-12-25", [1, 3, 5], 1)).toBe(1);
  });
  it("best streak over a schedule ignores non-due days and freezes", () => {
    const done = ["2026-12-14", "2026-12-16", "2026-12-18", "2026-12-23"]; // skip 21
    expect(bestStreak(done, [1, 3, 5])).toBe(3);
  });
  it("omitting args reproduces daily behavior", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15")).toBe(3);
    expect(bestStreak(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"])).toBe(3);
  });
});
```

- [ ] **Step 3: Run (RED)** `npm test -- lib/date.test.ts lib/streaks.test.ts` -> new cases FAIL.

- [ ] **Step 4: Implement `weekday` in `lib/date.ts`**
```ts
export function weekday(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}
```

- [ ] **Step 5: Rewrite `lib/streaks.ts`**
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
  freezesAllowed = 0
): number {
  const s = schedule.length ? schedule : ALL_DAYS;
  const set = new Set(completedKeys);
  let cursor = isDue(todayKey, s) ? todayKey : prevDueDay(todayKey, s);
  if (cursor === todayKey && !set.has(todayKey)) cursor = prevDueDay(todayKey, s);
  let streak = 0;
  let used = 0;
  let guard = 0;
  while (guard++ < 3660) {
    if (set.has(cursor)) streak++;
    else if (used < freezesAllowed) used++;
    else break;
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

- [ ] **Step 6: Run (GREEN)** `npm test -- lib/date.test.ts lib/streaks.test.ts` then full `npm test`. All pass.
- [ ] **Step 7: Commit** `feat: make streaks schedule- and freeze-aware`

---

### Task Q2: Habit model + data-layer fields

**Files:** Modify `lib/models/habit.ts`, `lib/habits.ts`; extend `lib/habits.test.ts`.

**Interfaces:** `NewHabit`/`Habit` gain `schedule?: number[]` and `freezesAllowed?: number` (serialized `Habit` always has concrete `schedule: number[]` default `[0..6]` and `freezesAllowed: number` default `2`). `createHabit`/`updateHabit` accept them.

- [ ] **Step 1: Failing test** (add to `lib/habits.test.ts`)
```ts
it("round-trips schedule and freezesAllowed, defaulting when omitted", async () => {
  const a = await createHabit({ userId: USER, name: "Flute", type: "checkbox", schedule: [1, 3, 5], freezesAllowed: 3 });
  expect(a.schedule).toEqual([1, 3, 5]);
  expect(a.freezesAllowed).toBe(3);
  const b = await createHabit({ userId: USER, name: "German", type: "checkbox" });
  expect(b.schedule).toEqual([0, 1, 2, 3, 4, 5, 6]);
  expect(b.freezesAllowed).toBe(2);
  const upd = await updateHabit(USER, a._id, { schedule: [2] });
  expect(upd?.schedule).toEqual([2]);
});
```

- [ ] **Step 2: Run (RED)** `npm test -- lib/habits.test.ts`.

- [ ] **Step 3: Model** add to `lib/models/habit.ts` schema: `schedule: { type: [Number], default: [0, 1, 2, 3, 4, 5, 6] }`, `freezesAllowed: { type: Number, default: 2, min: 0 }`.

- [ ] **Step 4: Data layer** in `lib/habits.ts`:
  - `NewHabit`: add `schedule?: number[]; freezesAllowed?: number;`.
  - `Habit`: add `schedule: number[]; freezesAllowed: number;`.
  - `serialize`: `schedule: (doc.schedule as number[] | undefined)?.length ? (doc.schedule as number[]) : [0,1,2,3,4,5,6]`, `freezesAllowed: typeof doc.freezesAllowed === "number" ? doc.freezesAllowed : 2`.
  - `createHabit`: pass `schedule`/`freezesAllowed` through (they are part of `input`).
  - `updateHabit`: already spreads `patch`; `schedule`/`freezesAllowed` flow through. Confirm the empty-patch guard still works.

- [ ] **Step 5: Run (GREEN)** `npm test -- lib/habits.test.ts`, then full `npm test`.
- [ ] **Step 6: Commit** `feat: add schedule and freezesAllowed to habits`

---

### Task Q3: Habit form + actions (author schedule + freezes)

**Files:** Modify `components/HabitForm.tsx`, `actions/habits.ts`.

- [ ] **Step 1: `actions/habits.ts` `parseHabit`** read the new fields:
```ts
const scheduleRaw = formData.getAll("schedule").map((d) => Number(d)).filter((n) => !Number.isNaN(n));
const freezesRaw = formData.get("freezesAllowed");
// add to the returned object:
schedule: scheduleRaw.length ? scheduleRaw : [0, 1, 2, 3, 4, 5, 6],
freezesAllowed: freezesRaw != null && freezesRaw !== "" ? Math.max(0, Number(freezesRaw)) : 2,
```
Ensure `createHabitAction` and `updateHabitAction` pass these through (they already pass the full parseHabit result).

- [ ] **Step 2: `components/HabitForm.tsx`** add (client component already): a weekday chip group and a freezes input. Use checkboxes named `schedule` (value = weekday index) so `formData.getAll("schedule")` works, default all checked from `initial?.schedule ?? [0..6]`; and `<input name="freezesAllowed" type="number" min={0} defaultValue={initial?.freezesAllowed ?? 2}>`. Labels: "Due days" and "Streak freezes". Keep existing fields and `hg-*` styling.

- [ ] **Step 3: Verify** `npx tsc --noEmit` + `npm run build` clean.
- [ ] **Step 4: Commit** `feat: add weekday schedule and freezes to the habit form`

---

### Task Q4: Pass schedule + freezes into streak callers

**Files:** Modify `app/page.tsx`, `lib/stats.ts`, `components/HeatmapStrip.tsx`, `app/stats/page.tsx` (if needed).

- [ ] **Step 1:** `app/page.tsx`: where it calls `currentStreak(completedKeysByHabit.get(h._id) ?? [], today)`, pass `h.schedule, h.freezesAllowed`. Pass `h.schedule`/`h.freezesAllowed` to each `HeatmapStrip` too.
- [ ] **Step 2:** `components/HeatmapStrip.tsx`: accept `schedule: number[]` and `freezesAllowed: number` props and pass them to `currentStreak(completedKeys, today, schedule, freezesAllowed)`.
- [ ] **Step 3:** `lib/stats.ts` `habitStats`: pass `h.schedule`/`h.freezesAllowed` to `currentStreak` and `h.schedule` to `bestStreak`.
- [ ] **Step 4: Verify** `npx tsc --noEmit` + `npm run build`.
- [ ] **Step 5: Commit** `feat: apply per-habit schedule and freezes to streak displays`

---

### Task Q5: Habits page edit + reorder + Today rest-day tag

**Files:** Modify `app/habits/page.tsx`, `components/HabitRow.tsx` (or `app/page.tsx` for the tag). Create a small `components/HabitAdminRow.tsx` client component if needed for edit/reorder interactivity.

- [ ] **Step 1: Edit + reorder on `/habits`.** For each habit render: the existing Archive control, an **Edit** toggle that reveals a `HabitForm` bound to `updateHabitAction.bind(null, h._id)` prefilled with `initial={h}`, and **up/down** buttons. Up/down submit forms bound to a server action that reorders: compute the new id order by swapping with the neighbor and call `reorderHabitsAction(orderedIds)`. Since `reorderHabitsAction(orderedIds: string[])` takes an array, add a thin wrapper server action `moveHabitAction(id, direction)` in `actions/habits.ts` that loads the user's habit order, swaps, and calls `reorderHabits`; OR compute the order in the page (server component has the list) and bind `reorderHabitsAction` with the reordered array. Prefer the page-computed approach: for habit at index i, an "up" form binds `reorderHabitsAction` with the array of ids where i and i-1 are swapped.
- [ ] **Step 2: Today rest-day tag.** In `app/page.tsx` (or `HabitRow`), when a habit is not due today (`!isDue(today, h.schedule)`), show a small "rest day" tag on its row. Import `isDue` from `@/lib/streaks`. Keep it loggable.
- [ ] **Step 3: Verify** `npx tsc --noEmit` + `npm run build`. Manual browser check deferred.
- [ ] **Step 4: Commit** `feat: edit and reorder habits, rest-day tag on today`

---

### Task Q6: Docs + full verification

- [ ] **Step 1:** README: note habits support per-weekday schedules (rest days) and a streak-freeze pool; edit/reorder on the Habits page. No em-dashes.
- [ ] **Step 2: Full verification** `npm test && npx tsc --noEmit && npm run build` all green.
- [ ] **Step 3: Commit** `docs: document schedules and streak freeze`

---

## Self-Review Notes
- Streak backward-compat: defaults reproduce prior results; the existing 6 tests are retained in Q1 Step 2.
- Schedule default daily + freezes default 2 keep existing habits working with no migration.
- Freeze affects current streak only; best streak stays pure (schedule-aware).
- Deferred (spec section 7): freeze refill, weekly-count targets, drag-reorder, heatmap non-due styling.
