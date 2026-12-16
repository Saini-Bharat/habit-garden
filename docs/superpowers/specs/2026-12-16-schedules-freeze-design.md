# Habit Garden: Edit/Reorder + Rest Days + Streak Freeze (Design Increment)

**Date:** 2026-12-16
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Three related additions:
1. Edit and reorder habits in the UI (the server actions already exist).
2. Rest days: each habit is "due" only on chosen weekdays; non-scheduled days
   never break a streak.
3. Streak freeze: a small per-habit pool that lets the current streak survive a
   few missed scheduled days.

## 2. Data model (Habit gains two fields, backward-compatible)

- `schedule: number[]` of weekday indices (0 = Sunday ... 6 = Saturday) the habit
  is due. Missing or empty reads as "daily" (all 7). Existing habits are
  unaffected.
- `freezesAllowed: number`, default 2.

No migration needed: readers default a missing `schedule` to daily and a missing
`freezesAllowed` to 2.

## 3. Streak semantics (the core change)

All streak math counts ONLY due days (per `schedule`); non-due days are skipped
(neutral, never break a streak).

- **Current streak** (freeze-aware, stateless): walking back over due days from
  today, completed due days increment the streak; a missed due day consumes a
  freeze (up to `freezesAllowed`) and is bridged; once freezes are exhausted, a
  miss breaks it. If today is due but not yet logged, that does not break the
  streak (grace, same as today's behavior), the walk starts from the previous
  due day.
- **Best streak** (schedule-aware, NOT freeze-aware): the longest run of
  consecutive due days that were all completed. This is the "pure" record;
  freezes protect the active streak only.

Both functions keep backward-compatible defaults (`schedule` = daily,
`freezesAllowed` = 0 for current), so existing behavior and tests are unchanged
when the new args are omitted.

## 4. UI

- **Habits page:** each row gains an **Edit** control (opens the habit form
  prefilled, submits via `updateHabitAction`) and **up/down** reorder controls
  (submit via `reorderHabitsAction` with the new id order). No drag-and-drop
  dependency.
- **Habit form:** gains a 7-chip weekday picker (all selected = daily) and a
  "freezes allowed" number field.
- **Today list:** still lists all active habits; a habit not scheduled today
  shows a subtle "rest day" tag and remains loggable (bonus days allowed).

## 5. Boundaries

- `lib/date.ts`: add pure `weekday(dayKey): number`.
- `lib/streaks.ts`: add `isDue(dayKey, schedule)`, and extend `currentStreak` /
  `bestStreak` with optional `schedule` + `freezesAllowed` (current) params. Pure,
  unit-tested, including the freeze-bridging and schedule-skipping cases.
- `lib/habits.ts`: `NewHabit`/`Habit` gain `schedule?`/`freezesAllowed`;
  create/update accept them; `Habit` always serializes concrete values (schedule
  default daily, freezes default 2).
- `actions/habits.ts`: `parseHabit` reads the weekday chips + freezes.
- Home / stats / heatmap pass each habit's `schedule` + `freezesAllowed` into the
  streak functions.

## 6. Testing

- Pure: `weekday` for known dates; `isDue`; `currentStreak` freeze-bridging (0,
  partial, exhausted) and schedule-skipping; `bestStreak` over a schedule;
  backward-compat (omitted args reproduce prior results).
- Data-layer: `createHabit`/`updateHabit` round-trip `schedule` + `freezesAllowed`;
  a habit created without them reads back as daily / 2.
- UI verified by tsc + build; live interaction deferred to the owner.

## 7. Out of scope (later)

- Refilling freezes over time (fixed pool for now).
- "X times per week" targets (we chose per-weekday scheduling).
- Drag-and-drop reorder (up/down controls for now).
- Marking non-due days specially in the heatmap (optional polish later).
