# Yearly Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/review` page summarizing the current calendar year across
all of a user's habits: total days logged, the longest streak, a "top
habit," a per-habit breakdown, and each habit's current badges as a recap.

**Architecture:** One new pure function consumes the data `habitStats()`
already returns (no new database queries); one new page renders it. Three
existing pages gain a nav link to the new page.

**Tech Stack:** Next.js App Router (server component page), TypeScript,
Vitest, Tailwind + the project's existing `hg-*` design-system classes.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs.
- No AI/Claude/Anthropic branding or attribution anywhere.
- No new database queries. `lib/yearlyReview.ts` consumes only the
  `HabitStat[]` that `habitStats()` already returns; it does not call
  `getCompletedKeys`, `getLogsInRange`, or any other data-layer function
  itself.
- A weekly-target habit's streak must never be compared to a scheduled
  habit's streak using raw numbers. When picking the single "longest
  streak" across all habits, normalize a weekly streak to a day-equivalent
  (`best * 7`) only for the comparison; always display the winning habit's
  own native number and unit, never the normalized value.
- Reuse the existing design tokens and the hand-drawn irregular-border-
  radius convention already used throughout `app/globals.css` (`.hg-card`,
  `.hg-stat-value`, etc). No new CSS classes are needed for this plan; the
  page reuses classes that already exist.

---

### Task H1: Yearly review pure logic

**Files:**
- Create: `lib/yearlyReview.ts`
- Test: `lib/yearlyReview.test.ts`

**Interfaces:**
- Consumes: `HabitStat` (`lib/stats.ts`, pre-existing), `habitBestStreak`
  (`lib/habitStreaks.ts`, pre-existing).
- Produces: `buildYearlyReview(stats: HabitStat[], year: number): YearlyReview`,
  where `YearlyReview` is:
  ```ts
  export type YearlyHabitReview = {
    habitId: string;
    name: string;
    emoji?: string;
    color?: string;
    totalThisYear: number;
    bestStreakThisYear: number;
    unit: "day" | "week";
    best: number;
  };

  export type YearlyReview = {
    year: number;
    totalDaysThisYear: number;
    longestStreak: { value: number; unit: "day" | "week"; habitName: string } | null;
    topHabit: { habitId: string; name: string; emoji?: string; totalThisYear: number } | null;
    habits: YearlyHabitReview[];
  };
  ```
  Consumed later by `app/review/page.tsx` (Task H2).

- [ ] **Step 1: Write the failing tests**

Create `lib/yearlyReview.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/date";
import { buildYearlyReview } from "@/lib/yearlyReview";
import type { HabitStat } from "@/lib/stats";

function stat(overrides: Partial<HabitStat>): HabitStat {
  return {
    habitId: "h",
    name: "Habit",
    schedule: [0, 1, 2, 3, 4, 5, 6],
    targetType: "schedule",
    totalCompleted: 0,
    current: 0,
    best: 0,
    completedKeys: [],
    ...overrides,
  };
}

describe("buildYearlyReview", () => {
  it("filters completions to the calendar year, Jan 1 and Dec 31 inclusive", () => {
    const stats = [
      stat({
        habitId: "a",
        name: "A",
        best: 5,
        completedKeys: ["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02", "2026-12-31", "2027-01-01"],
      }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.habits[0].totalThisYear).toBe(3);
    expect(review.habits[0].bestStreakThisYear).toBe(2);
  });

  it("picks the longest streak by day-equivalent but displays the native unit and number", () => {
    const dailyDays = Array.from({ length: 50 }, (_, i) => addDays("2026-03-01", i));
    const sunday = "2026-02-01";
    const weeklyDays: string[] = [];
    for (let w = 0; w < 10; w++) {
      weeklyDays.push(addDays(sunday, w * 7));
      weeklyDays.push(addDays(sunday, w * 7 + 1));
    }
    const stats = [
      stat({ habitId: "a", name: "Daily50", best: 50, completedKeys: dailyDays }),
      stat({
        habitId: "b",
        name: "Weekly10",
        best: 10,
        targetType: "weekly",
        weeklyTarget: 2,
        schedule: [],
        completedKeys: weeklyDays,
      }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.totalDaysThisYear).toBe(70);
    expect(review.longestStreak).toEqual({ value: 10, unit: "week", habitName: "Weekly10" });
    expect(review.topHabit).toEqual({ habitId: "a", name: "Daily50", emoji: undefined, totalThisYear: 50 });
  });

  it("returns null longestStreak and topHabit, and zero totals, for no data", () => {
    const review = buildYearlyReview([], 2026);
    expect(review).toEqual({
      year: 2026,
      totalDaysThisYear: 0,
      longestStreak: null,
      topHabit: null,
      habits: [],
    });
  });

  it("breaks a tie for top habit by picking the first one encountered", () => {
    const stats = [
      stat({ habitId: "a", name: "First", best: 2, completedKeys: ["2026-01-01", "2026-01-02"] }),
      stat({ habitId: "b", name: "Second", best: 2, completedKeys: ["2026-02-01", "2026-02-02"] }),
    ];
    const review = buildYearlyReview(stats, 2026);
    expect(review.topHabit?.habitId).toBe("a");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/yearlyReview.test.ts`
Expected: FAIL. `@/lib/yearlyReview` does not exist yet.

- [ ] **Step 3: Implement**

Create `lib/yearlyReview.ts`:

```ts
import type { HabitStat } from "./stats";
import { habitBestStreak } from "./habitStreaks";

export type YearlyHabitReview = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  totalThisYear: number;
  bestStreakThisYear: number;
  unit: "day" | "week";
  best: number;
};

export type YearlyReview = {
  year: number;
  totalDaysThisYear: number;
  longestStreak: { value: number; unit: "day" | "week"; habitName: string } | null;
  topHabit: { habitId: string; name: string; emoji?: string; totalThisYear: number } | null;
  habits: YearlyHabitReview[];
};

export function buildYearlyReview(stats: HabitStat[], year: number): YearlyReview {
  const start = `${year}-01-01`;
  const end = `${year}-12-31`;

  const habits: YearlyHabitReview[] = stats.map((s) => {
    const keysThisYear = s.completedKeys.filter((k) => k >= start && k <= end);
    const unit: "day" | "week" = s.targetType === "weekly" ? "week" : "day";
    const bestStreakThisYear = habitBestStreak(
      { targetType: s.targetType, weeklyTarget: s.weeklyTarget, schedule: s.schedule },
      keysThisYear
    );
    return {
      habitId: s.habitId,
      name: s.name,
      emoji: s.emoji,
      color: s.color,
      totalThisYear: keysThisYear.length,
      bestStreakThisYear,
      unit,
      best: s.best,
    };
  });

  const totalDaysThisYear = habits.reduce((sum, h) => sum + h.totalThisYear, 0);

  let longestStreak: YearlyReview["longestStreak"] = null;
  let longestEquivalent = -1;
  for (const h of habits) {
    const equivalent = h.unit === "week" ? h.bestStreakThisYear * 7 : h.bestStreakThisYear;
    if (h.bestStreakThisYear > 0 && equivalent > longestEquivalent) {
      longestEquivalent = equivalent;
      longestStreak = { value: h.bestStreakThisYear, unit: h.unit, habitName: h.name };
    }
  }

  let topHabit: YearlyReview["topHabit"] = null;
  let topTotal = -1;
  for (const h of habits) {
    if (h.totalThisYear > topTotal) {
      topTotal = h.totalThisYear;
      topHabit = { habitId: h.habitId, name: h.name, emoji: h.emoji, totalThisYear: h.totalThisYear };
    }
  }
  if (topHabit && topHabit.totalThisYear === 0) topHabit = null;

  return { year, totalDaysThisYear, longestStreak, topHabit, habits };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/yearlyReview.test.ts`
Expected: PASS, all 4 tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/yearlyReview.ts lib/yearlyReview.test.ts
git commit -m "feat: add yearly review pure logic"
```

---

### Task H2: Yearly review page and nav links

**Files:**
- Create: `app/review/page.tsx`
- Modify: `app/page.tsx`, `app/stats/page.tsx`, `app/habits/page.tsx`

**Interfaces:**
- Consumes: `buildYearlyReview` (`lib/yearlyReview.ts`, Task H1),
  `habitStats` (`lib/stats.ts`, pre-existing), `BadgeRow` (pre-existing).

- [ ] **Step 1: Create the page**

Create `app/review/page.tsx`:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { buildYearlyReview } from "@/lib/yearlyReview";
import { BadgeRow } from "@/components/BadgeRow";

export default async function ReviewPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const review = buildYearlyReview(stats, year);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-end justify-between">
        <div>
          <p className="hg-eyebrow">habit garden</p>
          <h1 className="hg-display text-5xl">This year</h1>
        </div>
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
        </nav>
      </header>

      {review.habits.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">No habits yet this year. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile label="Days logged" value={review.totalDaysThisYear} />
            <Tile
              label="Longest streak"
              value={review.longestStreak ? review.longestStreak.value : 0}
              suffix={review.longestStreak ? (review.longestStreak.value === 1 ? review.longestStreak.unit : `${review.longestStreak.unit}s`) : undefined}
            />
            <Tile label="Habits" value={review.habits.length} />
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
            {review.habits.map((h) => (
              <section key={h.habitId} className="hg-card space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">{h.emoji} {h.name}</h2>
                  <div className="flex items-center gap-4 text-sm">
                    <span className="hg-muted">{h.totalThisYear} days this year</span>
                    <span className="hg-muted">
                      Best {h.bestStreakThisYear} {h.bestStreakThisYear === 1 ? h.unit : `${h.unit}s`}
                    </span>
                  </div>
                </div>
                <BadgeRow best={h.best} color={h.color} period={h.unit === "week" ? "week" : "day"} />
              </section>
            ))}
          </div>
        </>
      )}
    </main>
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
```

- [ ] **Step 2: Add the nav link to the Today page**

In `app/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
        </nav>
```

- [ ] **Step 3: Add the nav link to the Stats page**

In `app/stats/page.tsx`, update the header (it currently reads):

```tsx
        <Link href="/" className="hg-link text-sm">Today</Link>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/review" className="hg-link">Review</Link>
        </nav>
```

- [ ] **Step 4: Add the nav link to the Habits page**

In `app/habits/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/stats" className="hg-link">Stats</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/stats" className="hg-link">Stats</Link>
          <Link href="/review" className="hg-link">Review</Link>
        </nav>
```

- [ ] **Step 5: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file; `tsc` reports no errors;
`next build` compiles and generates the `/review` route successfully
alongside every existing route.

- [ ] **Step 6: Commit**

```bash
git add app/review/page.tsx app/page.tsx app/stats/page.tsx app/habits/page.tsx
git commit -m "feat: add the yearly review page and nav links"
```

---

## Self-Review Notes

- Spec coverage: Task H1 covers spec section 2 (data flow, including the
  cross-unit longest-streak normalization) in full. Task H2 covers section
  4 (page layout) and the nav-link part of section 3 (boundaries).
- No placeholders: every step has complete, runnable code.
- Type consistency: `app/review/page.tsx` passes `h.best`/`h.color` to
  `BadgeRow`'s `best`/`color` props and `h.unit === "week" ? "week" : "day"`
  to its `period` prop, matching `BadgeRow`'s existing signature
  (`{ best: number; color?: string; period?: "day" | "week" }`) exactly,
  the same way `app/stats/page.tsx` already does.
- All numeric test expectations in Task H1 (the 50-day streak, the 10-week
  streak, the 70-day total, the day-equivalent comparison) were verified
  against a standalone reference implementation of the real algorithm
  before being written into this plan, not just hand-derived.
