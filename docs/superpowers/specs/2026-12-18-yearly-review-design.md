# Habit Garden: Yearly Review (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

A new page, `/review`, that summarizes the current calendar year across all of
a user's habits: total days logged, the longest streak achieved this year,
a "top habit," a per-habit breakdown, and each habit's current badges as a
recap. No weekly email digest in this increment; that is a separate,
larger piece of work (new cron infrastructure, per-user opt-in, an
iterate-over-every-user pattern that does not exist anywhere in this
codebase yet) explicitly deferred to its own future increment.

## 2. Data flow

No new database queries. `lib/stats.ts`'s existing `habitStats(userId,
today)` already returns, per habit, the all-time `best`/`current` streak,
the full `completedKeys` history, and `targetType`/`weeklyTarget`/
`schedule`. A new pure function, `buildYearlyReview(stats, year)` (new file
`lib/yearlyReview.ts`), consumes that same data entirely in memory:

- For each habit, filter `completedKeys` to the calendar year (`${year}-01-01`
  through `${year}-12-31` inclusive, string-range comparison, consistent
  with how `lib/logs.ts` already filters date ranges).
- Re-run the existing `habitBestStreak` on just that filtered slice to get
  each habit's best streak *within the year*. This works without any new
  streak-math code: `bestStreak`/`bestWeeklyStreak` already just walk
  whatever keys they are given, so bounding the input bounds the result.
- Roll up: total days logged across all habits this year (sum of each
  habit's filtered-key count), the single longest streak across all habits
  this year, and the "top habit" (most total completions this year).
- Carry through each habit's all-time `best` (unfiltered) so the page can
  render current badges as a recap via the existing `BadgeRow` component,
  unchanged.

**Cross-unit comparison for "longest streak":** a schedule habit's best
streak is in days; a weekly-target habit's is in weeks. Comparing the raw
numbers would be misleading (a 10-week streak is 70 days of consistency, far
more than a 50-day streak, but `50 > 10` as raw numbers). The rollup
normalizes a weekly habit's streak to a day-equivalent (`best * 7`) only for
the purpose of picking the winner; the page then displays the winning
habit's own native number and unit (e.g. "10-week streak"), never the
normalized value.

## 3. Boundaries

- Create: `lib/yearlyReview.ts` (pure, the `buildYearlyReview` function
  above), `app/review/page.tsx` (new route).
- Modify: `app/page.tsx`, `app/stats/page.tsx`, `app/habits/page.tsx` (each
  gains a "Review" link in its nav, alongside the existing links).
- No changes to `lib/stats.ts`, `lib/habitStreaks.ts`, `lib/streaks.ts`,
  `lib/weeklyStreaks.ts`, `lib/badges.ts`, `components/BadgeRow.tsx`, or any
  other previously-built component. Everything this page needs already
  exists; it is purely a new consumer.

## 4. Page layout

`/review`, matching the app's existing one-word nav convention (Today,
Stats, Habits). Scoped to the current calendar year only; no year selector
(accounts are at most a few weeks old right now, so there is no prior year
to look back on yet; a selector is easy to add later once that changes).

- Header: "This year" (styled like the other pages' `hg-display` headers),
  with nav links to Today/Stats/Habits.
- Three hero tiles (reusing the existing `Tile` visual pattern already used
  on the Stats page, duplicated locally since it is not currently a shared
  component): total days logged this year, longest streak this year
  (with its unit, "7 weeks" or "12 days"), number of habits tracked.
- A "top habit" callout: emoji, name, total completions this year.
- A per-habit list: emoji, name, total completions this year, best streak
  this year (with unit), and that habit's current `BadgeRow` (all-time
  recap, same component and same `period` logic already used on the Stats
  page).
- If the user has no habits, or no logs at all for the year, the page shows
  a plain-language message instead of empty/zeroed tiles (matching the
  existing empty-state pattern on the Today page).

## 5. Testing

- Pure: `buildYearlyReview` (a habit with completions both inside and
  outside the year boundary, correctly excluding the outside ones; the
  year-boundary dates themselves, Jan 1 and Dec 31, inclusive; a weekly
  habit's streak correctly bounded by the same filter and routed through
  `habitBestStreak`; the cross-unit "longest streak" winner-picking logic,
  including a case where a weekly habit's day-equivalent beats a larger raw
  day-streak number, confirmed to still display the weekly habit's native
  number and unit, not the normalized one; the "top habit" tie-break when
  two habits have equal totals, which simply picks the first one encountered
  in input order, since the spec does not require a specific tie-break
  rule; empty input).
- UI verified by `tsc` + `build`; live visual review deferred to the owner,
  matching the project's established pattern for UI tasks.

## 6. Out of scope (later, flagged)

- The weekly email digest (its own future increment, with its own design
  pass for the cron/opt-in/iterate-all-users questions it raises).
- A year selector for browsing past years.
- Badge-earned-this-year attribution (which badge was newly earned, and
  when); this increment shows only the current all-time badge recap.
- Completion-rate-based "top habit" ranking (total completions is used
  instead).
