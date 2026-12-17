# Year Heatmap + Badges Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a trailing-365-day, GitHub-style heatmap and three garden-themed
milestone badges (7/30/100-day streaks) to each habit's card on the Stats
page.

**Architecture:** Pure date-grid and badge helpers feed two new presentational
components; `lib/stats.ts` is extended (additively) to carry the extra data
those components need; the Stats page swaps its flat table for one card per
habit.

**Tech Stack:** Next.js App Router (server component page), React (client-free,
all server-rendered), Vitest, Tailwind utility classes plus the project's
existing `hg-*` design-system classes in `app/globals.css`.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs.
- No AI/Claude/Anthropic branding or attribution anywhere.
- Badges require zero new storage. They are derived purely from the existing
  `bestStreak()` value (already a permanent historical high-water mark); never
  add a separate "badges earned" persistence layer.
- The heatmap covers the trailing 365 days ending today, not a calendar year
  with a selector (that is explicitly out of scope per the design spec).
- Reuse the existing design language: the CSS custom properties already
  defined in `app/globals.css` (`--ink`, `--ink-soft`, `--green`, `--line`,
  `--surface`, `--surface-2`, `--heat`, `--check-mark`) and the hand-drawn,
  irregular-border-radius convention already used throughout (see `.hg-card`,
  `.hg-check-btn`, `.hg-tag`). Do not introduce flat, perfectly-rectangular,
  gridded-looking new shapes.
- `HabitStat`'s new fields (`color`, `schedule`, `completedKeys`) are
  additive. `lib/coach.ts`'s `buildCoachSummary` must keep working unchanged
  (it only reads pre-existing fields).

---

### Task Y1: Year-grid date helpers

**Files:**
- Modify: `lib/date.ts`
- Test: `lib/date.test.ts`

**Interfaces:**
- Produces: `yearGrid(todayKey: string): (string | null)[][]` and
  `monthLabelPositions(columns: (string | null)[][]): { column: number; label: string }[]`,
  both pure, both consumed later by `components/YearHeatmap.tsx` (Task Y4).

- [ ] **Step 1: Write the failing tests**

Add to `lib/date.test.ts` (keep the existing imports and describe blocks; add
`yearGrid` and `monthLabelPositions` to the import list and add these new
describe blocks at the end of the file):

```ts
describe("yearGrid", () => {
  it("has 7 rows per column, Sunday-aligned", () => {
    const grid = yearGrid("2026-12-17");
    expect(grid.every((col) => col.length === 7)).toBe(true);
  });

  it("covers exactly the trailing 365 days, oldest first", () => {
    const today = "2026-12-17";
    const start = addDays(today, -364);
    const grid = yearGrid(today);
    const flat = grid.flat();
    const present = flat.filter((k): k is string => k !== null);
    expect(present).toHaveLength(365);
    expect(present[0]).toBe(start);
    expect(present[present.length - 1]).toBe(today);
  });

  it("places each present day in the row matching its weekday", () => {
    const grid = yearGrid("2026-12-17");
    grid.forEach((col) => {
      col.forEach((key, row) => {
        if (key) expect(weekday(key)).toBe(row);
      });
    });
  });

  it("pads a year that starts mid-week with nulls in the first column", () => {
    const grid = yearGrid("2026-01-03"); // a Saturday; 365 days back lands mid-week
    const firstCol = grid[0];
    expect(firstCol.some((k) => k === null)).toBe(true);
  });
});

describe("monthLabelPositions", () => {
  it("labels the first column and advances only when the month changes", () => {
    const grid = yearGrid("2026-12-17");
    const labels = monthLabelPositions(grid);
    expect(labels[0].column).toBe(0);
    for (let i = 1; i < labels.length; i++) {
      expect(labels[i].column).toBeGreaterThan(labels[i - 1].column);
    }
    expect(labels.length).toBeGreaterThanOrEqual(12);
  });

  it("uses the month of the first present day in a column, skipping all-null columns", () => {
    const columns = [
      [null, null, null, null, null, null, null],
      ["2026-01-05", null, null, null, null, null, null],
    ];
    expect(monthLabelPositions(columns)).toEqual([{ column: 1, label: "Jan" }]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/date.test.ts`
Expected: FAIL with "yearGrid is not defined" (or similar: not exported from
`@/lib/date`).

- [ ] **Step 3: Implement**

Append to `lib/date.ts`:

```ts
export function yearGrid(todayKey: string): (string | null)[][] {
  const start = addDays(todayKey, -364);
  const firstSunday = addDays(start, -weekday(start));
  const lastSaturday = addDays(todayKey, 6 - weekday(todayKey));
  const totalDays = diffDays(firstSunday, lastSaturday) + 1;
  const weeks = totalDays / 7;
  const columns: (string | null)[][] = [];
  for (let w = 0; w < weeks; w++) {
    const column: (string | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const key = addDays(firstSunday, w * 7 + d);
      column.push(key < start || key > todayKey ? null : key);
    }
    columns.push(column);
  }
  return columns;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function monthLabelPositions(
  columns: (string | null)[][]
): { column: number; label: string }[] {
  const labels: { column: number; label: string }[] = [];
  let lastMonth: number | null = null;
  columns.forEach((col, i) => {
    const key = col.find((k) => k !== null);
    if (!key) return;
    const month = Number(key.slice(5, 7)) - 1;
    if (month !== lastMonth) {
      labels.push({ column: i, label: MONTH_NAMES[month] });
      lastMonth = month;
    }
  });
  return labels;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/date.test.ts`
Expected: PASS, all tests in the file.

- [ ] **Step 5: Commit**

```bash
git add lib/date.ts lib/date.test.ts
git commit -m "feat: add year-grid and month-label date helpers"
```

---

### Task Y2: Badge thresholds

**Files:**
- Create: `lib/badges.ts`
- Test: `lib/badges.test.ts`

**Interfaces:**
- Consumes: nothing (pure function of a number).
- Produces: `BADGE_THRESHOLDS: readonly [7, 30, 100]` and
  `earnedBadges(best: number): number[]`, both consumed later by
  `components/BadgeRow.tsx` (Task Y5).

- [ ] **Step 1: Write the failing test**

Create `lib/badges.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";

describe("earnedBadges", () => {
  it("has three thresholds: 7, 30, 100", () => {
    expect(BADGE_THRESHOLDS).toEqual([7, 30, 100]);
  });

  it("earns nothing below the first threshold", () => {
    expect(earnedBadges(0)).toEqual([]);
    expect(earnedBadges(6)).toEqual([]);
  });

  it("earns exactly the thresholds met", () => {
    expect(earnedBadges(7)).toEqual([7]);
    expect(earnedBadges(29)).toEqual([7]);
    expect(earnedBadges(30)).toEqual([7, 30]);
    expect(earnedBadges(99)).toEqual([7, 30]);
    expect(earnedBadges(100)).toEqual([7, 30, 100]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/badges.test.ts`
Expected: FAIL with "Cannot find module '@/lib/badges'" (file does not exist
yet).

- [ ] **Step 3: Implement**

Create `lib/badges.ts`:

```ts
export const BADGE_THRESHOLDS = [7, 30, 100] as const;

export function earnedBadges(best: number): number[] {
  return BADGE_THRESHOLDS.filter((t) => best >= t);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- lib/badges.test.ts`
Expected: PASS, all 3 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/badges.ts lib/badges.test.ts
git commit -m "feat: add streak-badge threshold helper"
```

---

### Task Y3: Extend habitStats with color, schedule, and completed keys

**Files:**
- Modify: `lib/stats.ts`
- Test: `lib/stats.test.ts`

**Interfaces:**
- Consumes: `listHabits` (`lib/habits.ts`), `getCompletedKeys` (`lib/logs.ts`),
  `currentStreak`/`bestStreak` (`lib/streaks.ts`), all already used by
  `habitStats`, unchanged signatures.
- Produces: `HabitStat` now includes `color?: string`, `schedule: number[]`,
  `completedKeys: string[]`, consumed later by `app/stats/page.tsx` (Task Y6)
  and the two new UI components (Tasks Y4, Y5).

- [ ] **Step 1: Update the existing test literals and write the failing data-layer test**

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
      { habitId: "a", name: "A", schedule: [0, 1, 2, 3, 4, 5, 6], totalCompleted: 5, current: 2, best: 4, completedKeys: [] },
      { habitId: "b", name: "B", schedule: [0, 1, 2, 3, 4, 5, 6], totalCompleted: 3, current: 0, best: 6, completedKeys: [] },
    ];
    expect(overallStats(stats)).toEqual({ habits: 2, totalCompleted: 8, bestOverall: 6 });
  });

  it("handles empty input", () => {
    expect(overallStats([])).toEqual({ habits: 0, totalCompleted: 0, bestOverall: 0 });
  });
});

describe("habitStats data layer", () => {
  it("returns color, schedule, and completed keys alongside the existing totals", async () => {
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
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/stats.test.ts`
Expected: FAIL. The `overallStats` literals fail to type-check against the
current `HabitStat` type (missing `schedule`/`completedKeys`), and the new
data-layer test fails because `habitStats` does not yet return `color`,
`schedule`, or `completedKeys`.

- [ ] **Step 3: Implement**

Replace the full contents of `lib/stats.ts` with:

```ts
import { listHabits } from "./habits";
import { getCompletedKeys } from "./logs";
import { currentStreak, bestStreak } from "./streaks";

export type HabitStat = {
  habitId: string;
  name: string;
  emoji?: string;
  color?: string;
  schedule: number[];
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
        totalCompleted: keys.length,
        current: currentStreak(keys, todayKey, h.schedule, h.freezesAllowed),
        best: bestStreak(keys, h.schedule),
        completedKeys: keys,
      };
    })
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/stats.test.ts`
Expected: PASS, all 3 tests.

- [ ] **Step 5: Run the full suite to confirm nothing else broke**

Run: `npm test`
Expected: PASS, all files (this touches a type that `lib/coach.ts` imports;
confirm `lib/coach.test.ts` still passes unchanged).

- [ ] **Step 6: Commit**

```bash
git add lib/stats.ts lib/stats.test.ts
git commit -m "feat: extend habit stats with color, schedule, and completed keys"
```

---

### Task Y4: Year heatmap component

**Files:**
- Create: `components/YearHeatmap.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `yearGrid`, `monthLabelPositions` (`lib/date.ts`, Task Y1).
- Produces: `YearHeatmap({ color, completedKeys, today }): JSX.Element`,
  consumed later by `app/stats/page.tsx` (Task Y6).

- [ ] **Step 1: Add the CSS for month labels**

In `app/globals.css`, inside the `@layer components { ... }` block (the block
starts at the `@layer components {` line), add this rule immediately before
the block's closing `}` (right after the existing `.hg-tag { ... }` rule):

```css
  /* Month labels above the year heatmap's week columns */
  .hg-year-month-label {
    display: block;
    height: 14px;
    font-size: 0.65rem;
    font-weight: 600;
    color: var(--ink-soft);
    white-space: nowrap;
  }
```

- [ ] **Step 2: Create the component**

Create `components/YearHeatmap.tsx`:

```tsx
import { yearGrid, monthLabelPositions } from "@/lib/date";

export function YearHeatmap({
  color,
  completedKeys,
  today,
}: {
  color?: string;
  completedKeys: string[];
  today: string;
}) {
  const done = new Set(completedKeys);
  const columns = yearGrid(today);
  const labels = monthLabelPositions(columns);
  const labelByColumn = new Map(labels.map((l) => [l.column, l.label]));

  return (
    <div className="overflow-x-auto">
      <div className="inline-flex gap-[3px]">
        {columns.map((col, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            <span className="hg-year-month-label">{labelByColumn.get(i) ?? ""}</span>
            {col.map((key, row) => (
              <span
                key={row}
                className="hg-heat-cell h-3 w-3"
                title={key ?? undefined}
                style={{
                  background: key && done.has(key) ? (color ?? "var(--heat)") : "transparent",
                  visibility: key ? "visible" : "hidden",
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (this component is not yet imported anywhere, so this
only checks it type-checks in isolation).

- [ ] **Step 4: Commit**

```bash
git add components/YearHeatmap.tsx app/globals.css
git commit -m "feat: add year heatmap component"
```

---

### Task Y5: Badge row component

**Files:**
- Create: `components/BadgeRow.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `BADGE_THRESHOLDS`, `earnedBadges` (`lib/badges.ts`, Task Y2).
- Produces: `BadgeRow({ best, color }): JSX.Element`, consumed later by
  `app/stats/page.tsx` (Task Y6).

- [ ] **Step 1: Add the badge CSS**

In `app/globals.css`, inside the `@layer components { ... }` block, add these
rules immediately before the block's closing `}` (after the
`.hg-year-month-label` rule added in Task Y4):

```css
  /* Streak-badge slot: a hand-drawn blob, locked until earned */
  .hg-badge {
    display: inline-grid;
    place-items: center;
    width: 2.25rem;
    height: 2.25rem;
    color: var(--ink-soft);
    background-color: color-mix(in srgb, var(--surface-2) 40%, transparent);
    border: 1.5px solid var(--line);
    border-radius: 55% 45% 52% 48% / 48% 55% 45% 52%;
    opacity: 0.5;
    filter: grayscale(1);
  }
  .hg-badge-earned {
    opacity: 1;
    filter: none;
    border-color: currentColor;
  }
  .hg-badge-icon {
    width: 60%;
    height: 60%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
```

- [ ] **Step 2: Create the component**

Create `components/BadgeRow.tsx`:

```tsx
import { BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";

const BADGE_LABELS: Record<number, string> = {
  7: "7-day streak",
  30: "30-day streak",
  100: "100-day streak",
};

export function BadgeRow({ best, color }: { best: number; color?: string }) {
  const earned = new Set(earnedBadges(best));
  return (
    <div className="flex gap-2" role="list" aria-label="Streak badges">
      {BADGE_THRESHOLDS.map((threshold) => {
        const isEarned = earned.has(threshold);
        return (
          <span
            key={threshold}
            role="listitem"
            title={isEarned ? BADGE_LABELS[threshold] : `${BADGE_LABELS[threshold]} (locked)`}
            className={isEarned ? "hg-badge hg-badge-earned" : "hg-badge"}
            style={isEarned ? { color: color ?? "var(--green)" } : undefined}
          >
            <BadgeIcon threshold={threshold} />
          </span>
        );
      })}
    </div>
  );
}

function BadgeIcon({ threshold }: { threshold: number }) {
  if (threshold === 7) {
    return (
      <svg className="hg-badge-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21v-9" />
        <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" />
        <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" />
      </svg>
    );
  }
  if (threshold === 30) {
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

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add components/BadgeRow.tsx app/globals.css
git commit -m "feat: add badge row component"
```

---

### Task Y6: Wire into the Stats page

**Files:**
- Modify: `app/stats/page.tsx`

**Interfaces:**
- Consumes: `habitStats`/`overallStats` (`lib/stats.ts`, Task Y3),
  `BadgeRow` (Task Y5), `YearHeatmap` (Task Y4).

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
              <h2 className="font-semibold">{s.emoji} {s.name}</h2>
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
            <BadgeRow best={s.best} color={s.color} />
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
Expected: all green. `npm test` passes every file; `tsc` reports no errors;
`next build` compiles and generates the `/stats` route successfully.

- [ ] **Step 3: Commit**

```bash
git add app/stats/page.tsx
git commit -m "feat: show per-habit badges and year heatmap on the stats page"
```

---

## Self-Review Notes

- Spec coverage: Task Y1 covers spec section 3's `yearGrid`/`monthLabelPositions`;
  Task Y2 covers section 3's `earnedBadges`; Task Y3 covers section 2's
  `HabitStat` extension; Tasks Y4/Y5 cover the two new components; Task Y6
  covers the Stats-page rewrite. All spec sections have a task.
- No placeholders: every step has complete, runnable code.
- Type consistency checked: `YearHeatmap`'s `completedKeys`/`color`/`today`
  props match `HabitStat`'s `completedKeys`/`color` fields (Task Y3) and the
  page's locally computed `today` (Task Y6); `BadgeRow`'s `best`/`color` props
  match `HabitStat.best`/`color` the same way.
- Badges need no migration or persistence task because they are a pure
  derivation of `bestStreak()`, confirmed against the existing `lib/streaks.ts`
  behavior (never decreases as more days are logged).
