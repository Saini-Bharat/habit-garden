# Habit Garden: Visual Garden View (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

A new page, `/garden`, that renders each habit as a growing plant rather
than a number: a seed if nothing has ever been logged, a wilted plant if a
streak has broken, or a sprout/leaf/flower tracking the same thresholds
already used for badges, but driven by the *current* streak instead of the
all-time best, so the garden can wilt and regrow rather than only ever
climbing like the permanent badge trophies do.

This is the first of three related increments (visual garden -> shareable
cards -> read-only "garden visits"), chosen and sequenced by the owner.
This increment covers only the garden view itself.

## 2. Growth stages (the core design decision)

Five stages, computed from a habit's `current` streak, `best` streak, and
its threshold set (`BADGE_THRESHOLDS` for scheduled habits,
`WEEKLY_BADGE_THRESHOLDS` for weekly-target habits, both pre-existing in
`lib/badges.ts`):

- `current === 0 && best === 0`: **seed**. Never completed at all.
- `current === 0 && best > 0`: **wilted**. The streak broke at some point;
  there is history, but nothing is growing right now.
- `0 < current < thresholds[0]`: **sprout**.
- `thresholds[0] <= current < thresholds[1]`: **leaf**.
- `current >= thresholds[1]`: **flower**.

Deliberately reuses exactly the three existing badge icon shapes
(sprout/leaf/flower, already hand-drawn in `components/BadgeRow.tsx`) for
the three growing stages, needing only two new icon shapes (seed, wilted),
not four. The top tier intentionally does not distinguish `thresholds[1]`
from `thresholds[2]` (e.g. a 100-day streak looks the same as a 30-day
one): the badge row right next to it already carries that finer-grained
milestone information, so the garden's job is a quick "is this thriving"
read, not a duplicate of the badge row.

## 3. Shared icon component (a motivated refactor)

`components/BadgeRow.tsx` currently defines its three icon SVGs inline, in
a local, non-exported `BadgeIcon` function. Reusing those exact shapes for
the garden view without duplicating the SVG path data means extracting
them first:

- New `components/PlantIcon.tsx`: `PlantIcon({ stage, className })`, one
  component covering all five stages (the three existing shapes, byte-for-
  byte unchanged, plus the two new ones).
- `components/BadgeRow.tsx`'s `BadgeIcon` is replaced by a two-line mapping
  from its existing `index` (0/1/2) to the corresponding stage
  (`"sprout"`/`"leaf"`/`"flower"`) and a call to the new `PlantIcon`. This
  is a behavior-preserving refactor: the exact same SVG markup renders for
  every existing badge, with the same `className="hg-badge-icon"`; nothing
  about `BadgeRow`'s visible output or props changes.
- The `PlantStage` type (the five-value union) lives in the new
  `lib/plantStage.ts` (the pure logic module below), not in the component
  file, matching this codebase's existing convention of defining domain
  types alongside the logic that produces them (e.g. `Habit` in
  `lib/habits.ts`) rather than in a component file.

## 4. Pure logic

`lib/plantStage.ts`: `plantStage(current: number, best: number, thresholds:
readonly number[]): PlantStage`, implementing section 2's five branches
exactly. Pure, no I/O, total (never throws for any numeric input).

## 5. The garden page

- `/garden`, authenticated like every other page.
- Zero new database queries: a single `habitStats(userId, today)` call
  (the same pre-existing function the Stats and Review pages already use),
  then `plantStage` computed per habit entirely in memory from data already
  returned.
- A grid of plant cards, one per active habit: emoji + name, a large
  `PlantIcon` tinted with the habit's own color while thriving (sprout,
  leaf, flower) or shown muted/grayscale while dormant (seed, wilted),
  reusing the exact same "earned vs locked" visual treatment already
  established by `BadgeRow`'s own locked-badge styling (applied here as
  "thriving vs dormant"), and a small line of status text ("5 days going" /
  "not growing yet").
- No interactivity: no "water this plant" actions, no click-through to
  edit a habit. Purely a read-only, different-shaped view of data the
  Stats and Review pages already show as numbers. Interactivity is
  explicitly deferred (see section 7).
- Nav links to this page added to the Today, Stats, Habits, and Review
  pages, matching the pattern already used when the Review page itself was
  added.
- Empty state (no habits at all) shows the same plain-language message
  pattern already used on the Today and Review pages, instead of an empty
  grid.

## 6. Boundaries

- Create: `lib/plantStage.ts`, `components/PlantIcon.tsx`,
  `app/garden/page.tsx`.
- Modify: `components/BadgeRow.tsx` (the motivated refactor above),
  `app/globals.css` (new `.hg-plant`, `.hg-plant-dormant`, `.hg-plant-icon`
  classes, following the exact same hand-drawn irregular-shape convention
  already used for `.hg-badge`/`.hg-badge-earned`/`.hg-badge-icon`),
  `app/page.tsx`, `app/stats/page.tsx`, `app/habits/page.tsx`,
  `app/review/page.tsx` (nav link additions only).
- No changes to `lib/stats.ts`, `lib/badges.ts`, `lib/habitStreaks.ts`, or
  any other previously-built logic. This increment is a new consumer of
  data that already exists, plus one small, behavior-preserving UI
  refactor.

## 7. Out of scope (later, flagged)

- Shareable badge/streak cards and read-only "garden visits" (the next two
  increments in the sequence the owner chose, each with its own design
  pass).
- Any interactivity on the garden page (quick-log actions, click-through
  to edit a habit).
- A fourth visual tier distinguishing the two top thresholds from each
  other (see section 2's rationale for why this is intentionally
  deferred, not an oversight).

## 8. Testing

- Pure: `plantStage` (seed, wilted, each of the three growing stages for
  both the daily and weekly threshold sets, and the exact boundary values
  at each threshold).
- `components/PlantIcon.tsx` and the `BadgeRow` refactor are presentational
  with no logic of their own; verified by `tsc` + `build`. The refactor's
  task review must explicitly confirm the rendered SVG markup for all
  three existing badge stages is byte-for-byte unchanged from before the
  refactor, since this touches a previously-reviewed, already-shipped
  component and a visual regression here would be silent (no existing test
  would catch it).
- `app/garden/page.tsx` verified by `tsc` + `build`; live visual review
  deferred to the owner, matching this project's established pattern for
  UI-only tasks.
