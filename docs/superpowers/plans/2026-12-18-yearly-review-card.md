# Yearly Review Share Card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a downloadable, 1200x630 image summarizing the current
calendar year, generated on demand from the Review page.

**Architecture:** One Route Handler composes two already-tested functions
(`habitStats`, `buildYearlyReview`) and renders the result as an image via
`next/og`'s `ImageResponse`. One new link on the Review page points to it.

**Tech Stack:** Next.js App Router Route Handler, `next/og`'s
`ImageResponse`.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs. This
  includes spaced hyphens used stylistically as a dash substitute
  (" - "); use a comma, semicolon, parentheses, or split the sentence
  instead.
- No AI/Claude/Anthropic branding or attribution anywhere.
- `ImageResponse` must be imported from `"next/og"`, never `"next/server"`
  (that re-export is a deprecated stub that throws at runtime in this
  Next.js version, confirmed once already for `app/icon.tsx`).
- No new database queries. The route handler calls `habitStats()` exactly
  once, the same pre-existing function the Review page itself already
  calls, and nothing else from the data layer.
- The route must call `ownerUserId()` and return a plain `401` response
  for an unauthenticated request, matching the defense-in-depth pattern
  already used by every page and server action in this codebase (the
  global `middleware.ts` matcher already protects this route by default,
  confirmed by an actual build-and-request spike during this feature's
  design pass, but the explicit in-handler check stays as a second layer,
  consistent with existing precedent).

---

### Task K1: Yearly review share card route and download link

**Files:**
- Create: `app/review/card/route.tsx`
- Modify: `app/review/page.tsx`

**Interfaces:**
- Consumes: `habitStats` (`lib/stats.ts`, pre-existing), `buildYearlyReview`
  (`lib/yearlyReview.ts`, pre-existing).

- [ ] **Step 1: Create the route handler**

Create `app/review/card/route.tsx`:

```tsx
import { ImageResponse } from "next/og";
import { ownerUserId } from "@/auth";
import { habitStats } from "@/lib/stats";
import { toDayKeyTz } from "@/lib/date";
import { getTimeZone } from "@/lib/tz";
import { buildYearlyReview } from "@/lib/yearlyReview";

export async function GET() {
  const userId = await ownerUserId();
  if (!userId) return new Response("Not authenticated", { status: 401 });

  const tz = await getTimeZone();
  const today = toDayKeyTz(new Date(), tz);
  const year = Number(today.slice(0, 4));
  const stats = await habitStats(userId, today);
  const review = buildYearlyReview(stats, year);

  const streakUnit = review.longestStreak
    ? (review.longestStreak.value === 1 ? review.longestStreak.unit : `${review.longestStreak.unit}s`)
    : "no streak yet";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#fbf6ec",
          padding: "64px",
          fontFamily: "Arial",
        }}
      >
        <div style={{ display: "flex", fontSize: 28, color: "#5c5648", letterSpacing: 2, textTransform: "uppercase" }}>
          habit garden
        </div>
        <div style={{ display: "flex", fontSize: 88, color: "#2a2620", marginTop: 8 }}>{review.year}</div>

        <div style={{ display: "flex", gap: 64, marginTop: 56 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 72, color: "#4f6e39" }}>{review.totalDaysThisYear}</div>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>days logged</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 72, color: "#4f6e39" }}>
              {review.longestStreak ? review.longestStreak.value : 0}
            </div>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>{streakUnit}</div>
          </div>
        </div>

        {review.topHabit ? (
          <div style={{ display: "flex", flexDirection: "column", marginTop: 56 }}>
            <div style={{ display: "flex", fontSize: 26, color: "#5c5648" }}>top habit</div>
            <div style={{ display: "flex", fontSize: 44, color: "#2a2620" }}>
              {review.topHabit.emoji} {review.topHabit.name}
            </div>
          </div>
        ) : null}
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
```

- [ ] **Step 2: Add the download link**

In `app/review/page.tsx`, add a download link right after the hero tiles
grid and before the top-habit callout. The file currently reads (inside
the non-empty branch):

```tsx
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
```

Change it to:

```tsx
          <div className="grid grid-cols-3 gap-3">
            <Tile label="Days logged" value={review.totalDaysThisYear} />
            <Tile
              label="Longest streak"
              value={review.longestStreak ? review.longestStreak.value : 0}
              suffix={review.longestStreak ? (review.longestStreak.value === 1 ? review.longestStreak.unit : `${review.longestStreak.unit}s`) : undefined}
            />
            <Tile label="Habits" value={review.habits.length} />
          </div>

          <div className="text-right">
            <a className="hg-link text-sm" href="/review/card" download="habit-garden-year.png">Download a shareable card</a>
          </div>

          {review.topHabit ? (
```

- [ ] **Step 3: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (no dedicated test for
either file; the route composes two already-tested functions with no
logic of its own, and the link is a one-line UI addition, consistent with
this project's established pattern for image-generation and UI-only
tasks); `tsc` reports no errors; `next build` compiles and generates the
`/review/card` route successfully alongside every existing route.

- [ ] **Step 4: Commit**

```bash
git add app/review/card/route.tsx app/review/page.tsx
git commit -m "feat: add a downloadable yearly review share card"
```

---

## Self-Review Notes

- Spec coverage: this single task covers the whole spec (sections 3 and
  4): the route handler (section 3) and the one download link (section
  4). Section 2's access model (behind login, no public endpoint) is
  satisfied by construction: there is no route in this plan other than
  the one that already calls `ownerUserId()` and 401s when absent.
- No placeholders: the step has complete, runnable code.
- Type consistency: the route handler reads `review.longestStreak.value`/
  `.unit`/`.habitName` and `review.topHabit.emoji`/`.name`/
  `.totalThisYear`, matching `lib/yearlyReview.ts`'s existing `YearlyReview`
  type exactly, the same fields `app/review/page.tsx` itself already
  reads for its own tiles and top-habit callout.
