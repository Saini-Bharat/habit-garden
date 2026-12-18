# Visual Garden View Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `/garden` page rendering each habit as a growing plant
(seed, wilted, sprout, leaf, or flower) driven by its current streak, and
extract the existing badge icon SVGs into a shared component so the garden
reuses them instead of duplicating them.

**Architecture:** One pure function decides a habit's growth stage from
data `habitStats()` already returns. One new shared icon component replaces
three icon SVGs previously duplicated inline inside `BadgeRow`. One new
page renders the result; four existing pages gain a nav link to it.

**Tech Stack:** Next.js App Router (server component page), TypeScript,
Vitest, Tailwind + the project's existing `hg-*` design-system classes.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This
  includes spaced hyphens used stylistically as a dash substitute (" - ");
  use a comma, semicolon, parentheses, or split the sentence instead.
- No AI/Claude/Anthropic branding or attribution anywhere.
- No new database queries anywhere in this plan. `app/garden/page.tsx`
  calls `habitStats()` exactly once, the same pre-existing function the
  Stats and Review pages already use, and nothing else from the data
  layer.
- The `BadgeRow` refactor (Task V3 below) must be
  byte-for-byte behavior-preserving: the exact same SVG markup must render
  for every existing badge stage, with the same CSS class applied. This
  is a previously-reviewed, already-shipped component; a visual regression
  here would be silent, since no existing test renders its output.
- Reuse the existing design tokens and the hand-drawn irregular-border-
  radius convention already used throughout `app/globals.css`
  (`.hg-badge`, `.hg-badge-earned`, `.hg-badge-icon` are the direct
  template for this plan's new `.hg-plant`/`.hg-plant-dormant`/
  `.hg-plant-icon` classes).

---

### Task V1: Plant stage pure logic

**Files:**
- Create: `lib/plantStage.ts`
- Test: `lib/plantStage.test.ts`

**Interfaces:**
- Produces: `type PlantStage = "seed" | "wilted" | "sprout" | "leaf" |
  "flower"` and `plantStage(current: number, best: number, thresholds:
  readonly number[]): PlantStage`, consumed later by
  `components/PlantIcon.tsx` (Task V2) and `app/garden/page.tsx` (Task V4).

- [ ] **Step 1: Write the failing tests**

Create `lib/plantStage.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { plantStage } from "@/lib/plantStage";

const DAILY = [7, 30, 100] as const;
const WEEKLY = [4, 12, 52] as const;

describe("plantStage", () => {
  it("is a seed when nothing has ever been logged", () => {
    expect(plantStage(0, 0, DAILY)).toBe("seed");
  });

  it("is wilted when the streak broke but there is history", () => {
    expect(plantStage(0, 5, DAILY)).toBe("wilted");
  });

  it("is a sprout below the first threshold", () => {
    expect(plantStage(1, 1, DAILY)).toBe("sprout");
    expect(plantStage(6, 6, DAILY)).toBe("sprout");
  });

  it("is a leaf between the first and second threshold", () => {
    expect(plantStage(7, 7, DAILY)).toBe("leaf");
    expect(plantStage(29, 29, DAILY)).toBe("leaf");
  });

  it("is a flower at or beyond the second threshold", () => {
    expect(plantStage(30, 30, DAILY)).toBe("flower");
    expect(plantStage(500, 500, DAILY)).toBe("flower");
  });

  it("works the same way for weekly thresholds", () => {
    expect(plantStage(0, 0, WEEKLY)).toBe("seed");
    expect(plantStage(3, 3, WEEKLY)).toBe("sprout");
    expect(plantStage(4, 4, WEEKLY)).toBe("leaf");
    expect(plantStage(12, 12, WEEKLY)).toBe("flower");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- lib/plantStage.test.ts`
Expected: FAIL. `@/lib/plantStage` does not exist yet.

- [ ] **Step 3: Implement**

Create `lib/plantStage.ts`:

```ts
export type PlantStage = "seed" | "wilted" | "sprout" | "leaf" | "flower";

export function plantStage(current: number, best: number, thresholds: readonly number[]): PlantStage {
  if (current === 0) return best > 0 ? "wilted" : "seed";
  if (current < thresholds[0]) return "sprout";
  if (current < thresholds[1]) return "leaf";
  return "flower";
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- lib/plantStage.test.ts`
Expected: PASS, all 6 tests.

- [ ] **Step 5: Run the full suite**

Run: `npm test`
Expected: PASS, all files.

- [ ] **Step 6: Commit**

```bash
git add lib/plantStage.ts lib/plantStage.test.ts
git commit -m "feat: add plant stage pure logic"
```

---

### Task V2: Shared plant icon component

**Files:**
- Create: `components/PlantIcon.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `PlantStage` (`lib/plantStage.ts`, Task V1, type-only import).
- Produces: `PlantIcon({ stage, className }): JSX.Element`, consumed later
  by `components/BadgeRow.tsx` (Task V3) and `app/garden/page.tsx` (Task
  V4).

- [ ] **Step 1: Add the garden CSS**

In `app/globals.css`, inside the `@layer components { ... }` block, add
these rules immediately before the block's closing `}` (read the file
first to find the current end of that block; the most recently added rule
there is `.hg-badge-icon`, so these go right after it):

```css
  /* A plant slot on the garden page: full color while thriving, muted while dormant */
  .hg-plant {
    display: inline-grid;
    place-items: center;
    width: 4.5rem;
    height: 4.5rem;
    color: var(--ink-soft);
  }
  .hg-plant-dormant {
    opacity: 0.6;
    filter: grayscale(1);
  }
  .hg-plant-icon {
    width: 80%;
    height: 80%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.6;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
```

- [ ] **Step 2: Create the component**

Create `components/PlantIcon.tsx`:

```tsx
import type { PlantStage } from "@/lib/plantStage";

export function PlantIcon({ stage, className }: { stage: PlantStage; className?: string }) {
  if (stage === "seed") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 20h14" />
        <ellipse cx="12" cy="17" rx="2.6" ry="2" />
      </svg>
    );
  }
  if (stage === "wilted") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21c0-5 0-8-1-9" />
        <path d="M11 12c-3 1-5 3-5 6" />
        <path d="M11 12c2-1 3 0 4 2" />
      </svg>
    );
  }
  if (stage === "sprout") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21v-9" />
        <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" />
        <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" />
      </svg>
    );
  }
  if (stage === "leaf") {
    return (
      <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21V9" />
        <path d="M12 13c-2-5-6-7-9-6 0 5 3 9 9 8" />
        <path d="M12 11c1-3 3-4 5-4 0 3-1 5-5 5" />
      </svg>
    );
  }
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="9" r="2.4" />
      <circle cx="9" cy="12" r="2.4" />
      <circle cx="15" cy="12" r="2.4" />
      <circle cx="12" cy="14" r="2.4" />
      <path d="M12 21v-6" />
    </svg>
  );
}
```

Note: the `sprout`, `leaf`, and the final (`flower`) branches are
byte-for-byte identical to `BadgeIcon`'s three existing branches in
`components/BadgeRow.tsx` (index 0, index 1, and the `else` branch
respectively). This is deliberate: Task V3 removes the duplicate from
`BadgeRow.tsx` and routes it through this component instead.

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit`
Expected: no errors (this component is not yet imported anywhere, so this
only checks it type-checks in isolation).

Run: `npm test`
Expected: PASS, all files (no dedicated test for this component; it has no
logic of its own).

- [ ] **Step 4: Commit**

```bash
git add components/PlantIcon.tsx app/globals.css
git commit -m "feat: add the shared plant icon component"
```

---

### Task V3: Refactor BadgeRow to use PlantIcon

**Files:**
- Modify: `components/BadgeRow.tsx`

**Interfaces:**
- Consumes: `PlantIcon` (Task V2).
- `BadgeRow`'s own exported props (`best`, `color`, `period`) are
  unchanged; this task does not touch them.

- [ ] **Step 1: Replace the file**

Replace the full contents of `components/BadgeRow.tsx` with:

```tsx
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS, earnedBadges } from "@/lib/badges";
import type { PlantStage } from "@/lib/plantStage";
import { PlantIcon } from "./PlantIcon";

const BADGE_STAGES: PlantStage[] = ["sprout", "leaf", "flower"];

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
            <PlantIcon stage={BADGE_STAGES[index]} className="hg-badge-icon" />
          </span>
        );
      })}
    </div>
  );
}
```

This removes the local, non-exported `BadgeIcon` function entirely. The
`BADGE_STAGES[index]` lookup (`"sprout"` at index 0, `"leaf"` at index 1,
`"flower"` at index 2) reproduces exactly the same three-way branch
`BadgeIcon` used to have, so the rendered SVG for every existing badge is
unchanged.

- [ ] **Step 2: Verify**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm test`
Expected: PASS, all files (no dedicated test for `BadgeRow`; its consumers,
`app/stats/page.tsx` and `app/review/page.tsx`, are themselves untested UI
and are unaffected since `BadgeRow`'s props did not change).

- [ ] **Step 3: Commit**

```bash
git add components/BadgeRow.tsx
git commit -m "fix: reuse the shared plant icon component in BadgeRow"
```

---

### Task V4: The garden page and nav links

**Files:**
- Create: `app/garden/page.tsx`
- Modify: `app/page.tsx`, `app/stats/page.tsx`, `app/habits/page.tsx`,
  `app/review/page.tsx`

**Interfaces:**
- Consumes: `habitStats` (`lib/stats.ts`, pre-existing),
  `BADGE_THRESHOLDS`/`WEEKLY_BADGE_THRESHOLDS` (`lib/badges.ts`,
  pre-existing), `plantStage` (Task V1), `PlantIcon` (Task V2).

- [ ] **Step 1: Create the page**

Create `app/garden/page.tsx`:

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { BADGE_THRESHOLDS, WEEKLY_BADGE_THRESHOLDS } from "@/lib/badges";
import { plantStage } from "@/lib/plantStage";
import { PlantIcon } from "@/components/PlantIcon";

export default async function GardenPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const stats = await habitStats(userId, today);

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

      {stats.length === 0 ? (
        <div className="hg-card p-6">
          <p className="hg-muted">Your garden is empty for now. <Link className="hg-link" href="/habits">Add your first habit.</Link></p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {stats.map((s) => {
            const thresholds = s.targetType === "weekly" ? WEEKLY_BADGE_THRESHOLDS : BADGE_THRESHOLDS;
            const stage = plantStage(s.current, s.best, thresholds);
            const dormant = stage === "seed" || stage === "wilted";
            const unit = s.targetType === "weekly" ? "week" : "day";
            return (
              <div key={s.habitId} className="hg-card flex flex-col items-center gap-2 p-4 text-center">
                <span className="text-sm font-semibold">{s.emoji} {s.name}</span>
                <span
                  className={dormant ? "hg-plant hg-plant-dormant" : "hg-plant"}
                  style={dormant ? undefined : { color: s.color ?? "var(--green)" }}
                >
                  <PlantIcon stage={stage} className="hg-plant-icon" />
                </span>
                <span className="hg-muted text-xs">
                  {s.current > 0 ? `${s.current} ${s.current === 1 ? unit : `${unit}s`} going` : "not growing yet"}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Add the nav link to the Today page**

In `app/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/review">Review</Link>
          <Link className="hg-link" href="/garden">Garden</Link>
        </nav>
```

- [ ] **Step 3: Add the nav link to the Stats page**

In `app/stats/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/review" className="hg-link">Review</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/review" className="hg-link">Review</Link>
          <Link href="/garden" className="hg-link">Garden</Link>
        </nav>
```

- [ ] **Step 4: Add the nav link to the Habits page**

In `app/habits/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/stats" className="hg-link">Stats</Link>
          <Link href="/review" className="hg-link">Review</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="hg-link">Today</Link>
          <Link href="/stats" className="hg-link">Stats</Link>
          <Link href="/review" className="hg-link">Review</Link>
          <Link href="/garden" className="hg-link">Garden</Link>
        </nav>
```

- [ ] **Step 5: Add the nav link to the Review page**

In `app/review/page.tsx`, update the `<nav>` block (it currently reads):

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
        </nav>
```

to:

```tsx
        <nav className="flex gap-4 text-sm">
          <Link className="hg-link" href="/">Today</Link>
          <Link className="hg-link" href="/stats">Stats</Link>
          <Link className="hg-link" href="/habits">Habits</Link>
          <Link className="hg-link" href="/garden">Garden</Link>
        </nav>
```

- [ ] **Step 6: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file; `tsc` reports no
errors; `next build` compiles and generates the `/garden` route
successfully alongside every existing route.

- [ ] **Step 7: Commit**

```bash
git add app/garden/page.tsx app/page.tsx app/stats/page.tsx app/habits/page.tsx app/review/page.tsx
git commit -m "feat: add the visual garden page and nav links"
```

---

## Self-Review Notes

- Spec coverage: Task V1 covers spec section 4 (pure logic). Task V2
  covers section 3's new icon shapes. Task V3 covers section 3's
  behavior-preserving refactor. Task V4 covers section 5 (the page) and
  the nav-link part of section 6 (boundaries).
- No placeholders: every step has complete, runnable code.
- Type consistency: `PlantIcon`'s `stage` prop and `BadgeRow`'s
  `BADGE_STAGES` array both use the exact same `PlantStage` union from
  `lib/plantStage.ts` (Task V1), so `BADGE_STAGES[index]` can never produce
  a value `PlantIcon` doesn't handle. `app/garden/page.tsx`'s `plantStage`
  call passes `s.current`/`s.best` (both already on `HabitStat`) and a
  `thresholds` array selected the same way `app/stats/page.tsx` and
  `app/review/page.tsx` already select a `BadgeRow` `period`, for
  consistency across all three pages.
- The behavior-preservation claim in Task V3 is explicit and checkable:
  `BADGE_STAGES = ["sprout", "leaf", "flower"]` maps index 0/1/2 to exactly
  the same three SVG branches the old `BadgeIcon` had at those same
  indices, and `PlantIcon`'s `sprout`/`leaf`/final branches are
  byte-for-byte copies of the old inline SVGs (Task V2's own text calls
  this out explicitly, so the task reviewer for V3 has a concrete
  byte-for-byte check to perform, not just a vague "looks right").
