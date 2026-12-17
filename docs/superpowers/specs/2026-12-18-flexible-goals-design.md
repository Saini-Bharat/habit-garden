# Habit Garden: Flexible Goals (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Two related additions to how a habit's target and streak work:
1. **"X times per week" habits**: an alternative to the existing per-weekday
   schedule. The habit has no fixed due days; it just needs N completions
   somewhere in each calendar week. Streak is "consecutive weeks hitting the
   target."
2. **Streak-freeze refill**: freezes, which currently only drain from a fixed
   pool, now regenerate over time (every 30 days of an unbroken streak for
   scheduled habits, every 4 weeks of an unbroken week-streak for weekly
   habits), capped at the habit's original `freezesAllowed`.

## 2. Data model

`Habit` gains two fields, both additive and backward-compatible:
- `targetType: "schedule" | "weekly"`, default `"schedule"`. Every existing
  habit is unaffected; its `schedule` keeps meaning what it already means.
- `weeklyTarget?: number`, meaningful only when `targetType === "weekly"`
  (defaults to 3 if missing or invalid while in weekly mode). `schedule` is
  ignored for streak purposes when a habit is in weekly mode (every day is
  loggable, none is a "rest day").

The mongoose `Habit` schema (`lib/models/habit.ts`) is NOT `strict: false`
(unlike the `User` schema used for the AI coach's cache fields), so both new
fields must be declared on the schema directly or Mongoose silently drops
them on write.

## 3. Week boundary

Sunday-Saturday, matching the Sunday-aligned grids already used by the month
calendar and the year heatmap (`monthGrid`, `yearGrid`). A week is identified
by its Sunday's day-key.

## 4. Streak semantics

**Weekly-target habits** (new, `lib/weeklyStreaks.ts`):
- `currentWeeklyStreak(completedKeys, today, target, freezesAllowed)`: walks
  backward week by week. The current, still-in-progress week gets grace (if
  it hasn't hit target yet, that doesn't break anything, since the week
  isn't over); if it has already hit target, it counts immediately without
  waiting for the week to end. Each earlier week either hits the target
  (counts), falls short and consumes a freeze if any remain, or breaks the
  streak once freezes are exhausted.
- `bestWeeklyStreak(completedKeys, target)`: the historical record, not
  freeze-aware, same philosophy as the existing `bestStreak`.

**Freeze refill** (extends the existing `currentStreak` in `lib/streaks.ts`,
and the new `currentWeeklyStreak`): both gain an optional `refillEveryDays`
(respectively `refillEveryWeeks`) parameter, default `0` meaning "off," so
every existing call site and test is completely unaffected. When set, every
N consecutive successful periods since a freeze was last spent restores one
freeze, capped at the original `freezesAllowed`. `bestStreak` and
`bestWeeklyStreak` stay freeze-unaware, unchanged in this respect: they are
pure historical records, not a measure of the active streak.

A new file, `lib/habitStreaks.ts`, centralizes the branch between "schedule"
and "weekly" habits so no UI component or page re-implements the branch:
`habitCurrentStreak(habit, completedKeys, today)`,
`habitBestStreak(habit, completedKeys)`, `habitIsDue(habit, dayKey)` (always
`true` for weekly habits), `habitStreakUnit(habit)` (`"day"` or `"week"`).
This module owns the fixed refill constants (30 days / 4 weeks) so they are
not exposed as a new per-habit setting.

## 5. Badges

Weekly-target habits get a parallel badge track at 4/12/52 weeks (roughly a
month/quarter/year) instead of the existing 7/30/100-day track, reusing the
same sprout/leaf/flower art (the icon a badge gets is based on its position
in the threshold list, first/second/third, not the literal day-count, so the
same three icons work for either track). `lib/badges.ts`'s `earnedBadges`
gains an optional second parameter for the threshold set, defaulting to the
existing daily one, so existing callers and tests are unaffected.

## 6. UI

- `components/HabitForm.tsx`: a target-type toggle between "Specific days"
  (today's weekday-chip picker) and "Times per week" (a number field for
  `weeklyTarget`). Freezes-allowed stays available in both modes.
- `components/BadgeRow.tsx`: takes a `period` prop (`"day" | "week"`,
  default `"day"`) that selects the threshold set and the unit word used in
  each badge's label.
- `components/StreakChip.tsx`: takes a `unit` prop (`"day" | "week"`,
  default `"day"`) so a weekly habit's streak reads "3-week streak" in its
  accessible name rather than the misleading "3-day streak".
- `components/HeatmapStrip.tsx`: currently computes its own daily streak
  internally from `schedule`/`freezesAllowed`. It switches to receiving an
  already-computed `streak` number and `unit`, removing its internal
  `currentStreak` call. This avoids duplicating the schedule/weekly branch a
  third time (`app/page.tsx` already computes a streak once per habit for
  `HabitRow`; it now computes it once and reuses it for both `HabitRow` and
  `HeatmapStrip`).
- `app/page.tsx`: uses `habitCurrentStreak`/`habitIsDue`/`habitStreakUnit`
  instead of calling `currentStreak`/`isDue` directly; a weekly habit never
  shows the "rest day" tag.
- `app/stats/page.tsx`: passes `period` to `BadgeRow` based on the habit's
  `targetType`, and shows a small "Nx/week" subtitle on a weekly habit's
  card so the streak and badges have visible context (the stats card
  currently shows no schedule information at all, so this is new, minimal
  surface, not a restyle of existing text).

No changes to `app/habits/page.tsx`, `components/HabitAdminRow.tsx`, the
month calendar, or `components/DayEditor.tsx`: none of them reference
`schedule`/`isDue` today, and the year heatmap already colors by completion
alone, independent of due-ness, so it needs no change either.

## 7. Boundaries

- Modify: `lib/date.ts` (add `weekKey`), `lib/streaks.ts` (add
  `refillEveryDays` to `currentStreak`), `lib/habits.ts` (`targetType`,
  `weeklyTarget`), `lib/models/habit.ts` (schema fields), `actions/habits.ts`
  (`parseHabit` reads the new fields), `lib/badges.ts` (weekly threshold
  set), `lib/stats.ts` (`HabitStat` gains `targetType`/`weeklyTarget`, and
  `habitStats` uses the new centralized helpers instead of calling
  `currentStreak`/`bestStreak` directly), `components/HabitForm.tsx`,
  `components/BadgeRow.tsx`, `components/StreakChip.tsx`,
  `components/HeatmapStrip.tsx`, `app/page.tsx`, `app/stats/page.tsx`.
- Create: `lib/weeklyStreaks.ts`, `lib/habitStreaks.ts`.

## 8. Testing

- Pure: `weekKey` (known dates, including a year boundary);
  `currentWeeklyStreak` (a hit counts immediately without waiting for the
  week to end, an in-progress short week is grace not a break, a past short
  week breaks without a freeze, a freeze bridges one short week, freezes
  exhaust); `bestWeeklyStreak` (longest run of weeks across a gap);
  `currentStreak`'s new refill parameter (a freeze used early is restored
  after the refill window and successfully bridges a second miss later,
  verified against the same scenario with `refillEveryDays` omitted/0 to
  confirm the second miss breaks the streak without it); `earnedBadges`'s
  new threshold parameter (the existing default-thresholds tests still pass
  unchanged, plus new cases against the weekly threshold set).
- Data-layer: `lib/habits.ts`'s create/update round-trip `targetType` and
  `weeklyTarget`; a habit created without them reads back as `"schedule"`
  and `undefined`, matching the model's backward-compatible defaulting
  elsewhere in this codebase (e.g. `schedule` defaults to daily when
  missing).
- UI verified by `tsc` + `build`; live interaction deferred to the owner,
  matching the project's established pattern for UI tasks.

## 9. Out of scope (later, flagged)

- A user-configurable refill cadence (currently a fixed constant: 30 days /
  4 weeks).
- Showing live "N/target this week" progress during the week (the chosen
  design surfaces only the completed week-streak, not an in-progress
  counter).
- Converting an existing habit's logged history when switching
  `targetType` on an existing habit (switching is allowed and takes effect
  immediately going forward; past logs are not reinterpreted or migrated,
  since both streak functions are pure derivations computed fresh from the
  same `completedKeys` every time, so nothing needs migrating).
