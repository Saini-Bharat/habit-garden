# Habit Garden: Year Heatmap + Badges (Design Increment)

**Date:** 2026-12-17
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Two additions to the Stats page, replacing the current flat table with a
per-habit card:
1. A trailing-365-day, GitHub-style heatmap per habit (week columns, Sun-Sat
   rows, month labels across the top).
2. Three milestone badges per habit (7 / 30 / 100-day streaks), shown as
   garden-themed slots (sprout, leaf, flower) that start locked and fill in
   once earned. Earned badges are permanent, since they are derived from the
   historical best streak, which never decreases as more days are logged.

## 2. Data model

No new storage, no migration. Badges are a pure derivation of the existing
`bestStreak()` value (already a historical high-water mark: the longest run
of consecutive completed due days ever logged for a habit). If a habit's best
streak has ever reached 7/30/100, the badge stays earned even after the
current streak later breaks, because `bestStreak()` recomputes the same
all-time maximum from the full log history every time, and that maximum
cannot shrink as more days are added.

`lib/stats.ts`'s `HabitStat` gains three fields, additive and
backward-compatible: `color`, `schedule`, `completedKeys` (all already
computed inside `habitStats()`, just not currently returned). The only other
consumer, `lib/coach.ts`'s `buildCoachSummary`, reads specific existing
fields and is unaffected by new ones.

## 3. Boundaries

- `lib/badges.ts` (new, pure): `BADGE_THRESHOLDS = [7, 30, 100]` and
  `earnedBadges(best: number): number[]`, returning the subset of thresholds
  cleared by a best-streak value.
- `lib/date.ts` additions (pure):
  - `yearGrid(todayKey: string): (string | null)[][]`: trailing 365 days
    ending at `todayKey`, laid out as week-columns (7 rows, Sun=0..Sat=6),
    padded with `null` at the start/end of the range so every column has 7
    slots, following the same shape convention as the existing `monthGrid()`.
  - `monthLabelPositions(columns: (string | null)[][]): { column: number;
    label: string }[]`: for each column where a new calendar month begins
    (compared to the previous column), the column index and a short month
    label (e.g. "Jan"), so the UI can stamp labels without re-deriving month
    boundaries.
- `lib/stats.ts`: extend `HabitStat` and `habitStats()` as in section 2.
- `components/YearHeatmap.tsx`: renders `yearGrid()`'s columns as a CSS grid
  of cells, tinted with the habit's color when the day is completed
  (transparent otherwise, matching the binary on/off language of the
  existing `HeatmapStrip`), with month labels from `monthLabelPositions()`
  placed above their column.
- `components/BadgeRow.tsx`: renders three slots in threshold order, each
  either locked (grayscale, no habit color) or earned (filled with the
  habit's color and its garden icon: sprout for 7, leaf for 30, flower for
  100), driven by `earnedBadges(best)`.
- `app/stats/page.tsx`: replace the current table with one card per habit:
  name/emoji header (plus the existing totals/current/best numbers),
  `<BadgeRow />`, `<YearHeatmap />`. The overall-stats tiles at the top of the
  page are unchanged.

## 4. Robustness

- `yearGrid` and `monthLabelPositions` are pure functions of a day-key
  string; no I/O, no timezone ambiguity beyond what `toDayKeyTz` already
  resolves upstream.
- `earnedBadges` is a total function over a plain number; it cannot throw.
- A habit with zero completed days renders an all-transparent heatmap and
  all-locked badges, no special-casing needed.

## 5. Testing

- Pure: `yearGrid` (column/row shape, padding at both ends, weekday
  alignment for a known date); `monthLabelPositions` (month boundaries land
  on the right column, including a year that starts mid-week);
  `earnedBadges` (exactly 7/30/100, one below each threshold, 0, and all
  three at once for best=100).
- Data-layer: `habitStats()` test extended to assert the new `color`,
  `schedule`, `completedKeys` fields round-trip correctly for a habit with a
  non-default color/schedule and at least one logged day.
- UI verified by `tsc` + `build`; live visual review deferred to the owner
  (per the project's established pattern for UI tasks).

## 6. Out of scope (later, flagged)

- Year selector / browsing past calendar years (this ships trailing-365-day
  only).
- An aggregate "all habits combined" heatmap.
- Toast/notification on badge unlock (badges simply appear filled in on next
  page load).
