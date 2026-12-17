# Accessibility Fixes + AI-Action Error Handling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give form controls and badge state real accessible names, and make
the two AI-powered components (`CoachCard`, `QuickAdd`) fail gracefully with
an inline message instead of an unhandled full-page error.

**Architecture:** Both fixes are presentation-only edits to existing client
components; no data layer, server action, or pure-logic file changes.

**Tech Stack:** React client components (existing), Tailwind + the project's
`hg-*` design-system classes, no new dependencies.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs.
- No AI/Claude/Anthropic branding or attribution anywhere.
- Accessibility fixes use `aria-label` only, matching this codebase's
  existing convention (see the color-swatch input and weekday checkboxes in
  `components/HabitForm.tsx`, which already use `aria-label`). Do not
  introduce a second, inconsistent accessibility pattern (e.g. visually
  hidden `<label>` elements) in the same file.
- Error messages are short, specific, and non-technical (no stack traces, no
  raw error objects, no mention of "Claude" or "Anthropic" in any
  user-facing string).
- Do not touch `lib/ai.ts`, `actions/ai.ts`, `lib/coach.ts`, or
  `lib/badges.ts`. This increment is UI-only.

---

### Task F1: Accessible names for HabitForm, QuickAdd, and BadgeRow

**Files:**
- Modify: `components/HabitForm.tsx`, `components/QuickAdd.tsx`,
  `components/BadgeRow.tsx`

**Interfaces:** none (no props or exports change on any of the three
components).

- [ ] **Step 1: Add `aria-label` to HabitForm's remaining unlabeled inputs**

In `components/HabitForm.tsx`, update the `emoji`, `name`, `unit`, and
`goal` inputs (do not change any other attribute, do not reorder props):

```tsx
<input name="emoji" aria-label="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="hg-field w-16 px-2 py-2 text-center" />
<input name="name" aria-label="Habit name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="hg-field min-w-48 flex-1 px-3 py-2" />
```

and, inside the `{type === "quantity" && (...)}` block:

```tsx
<input name="unit" aria-label="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="hg-field w-32 px-3 py-2" />
<input name="goal" type="number" min={0} aria-label="daily goal" defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="hg-field w-28 px-3 py-2" />
```

- [ ] **Step 2: Add `aria-label` to QuickAdd's free-text input**

In `components/QuickAdd.tsx`, update the input:

```tsx
<input aria-label="Describe a habit" className="hg-field flex-1" placeholder="Describe a habit, e.g. practice flute 20 min every weekday" value={text} onChange={(e) => setText(e.target.value)} />
```

- [ ] **Step 3: Add `aria-label` to BadgeRow's badge spans**

In `components/BadgeRow.tsx`, update the `<span>` inside the `.map`:

```tsx
<span
  key={threshold}
  role="listitem"
  title={isEarned ? BADGE_LABELS[threshold] : `${BADGE_LABELS[threshold]} (locked)`}
  aria-label={isEarned ? BADGE_LABELS[threshold] : `${BADGE_LABELS[threshold]} (locked)`}
  className={isEarned ? "hg-badge hg-badge-earned" : "hg-badge"}
  style={isEarned ? { color: color ?? "var(--green)" } : undefined}
>
```

- [ ] **Step 4: Verify**

Run: `npm test && npx tsc --noEmit`
Expected: `npm test` passes all existing tests unchanged (none of these
three files have their own test file); `tsc` reports no errors.

- [ ] **Step 5: Commit**

```bash
git add components/HabitForm.tsx components/QuickAdd.tsx components/BadgeRow.tsx
git commit -m "fix: add accessible names to form inputs and badge state"
```

---

### Task F2: Inline error handling for CoachCard and QuickAdd

**Files:**
- Modify: `components/CoachCard.tsx`, `components/QuickAdd.tsx`

**Interfaces:**
- Consumes: `getCoachInsightAction` (`actions/ai.ts`, unchanged),
  `parseHabitTextAction` (`actions/ai.ts`, unchanged).

- [ ] **Step 1: Add try/catch and error state to CoachCard**

Replace the full contents of `components/CoachCard.tsx` with:

```tsx
"use client";
import { useState, useTransition } from "react";
import { getCoachInsightAction } from "@/actions/ai";

export function CoachCard() {
  const [insight, setInsight] = useState("");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <section className="hg-card mb-8 p-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="hg-display text-2xl">Coach</h2>
        <button
          type="button"
          className="hg-btn text-sm"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError("");
              try {
                setInsight((await getCoachInsightAction()).insight);
              } catch {
                setError("Could not get an insight right now. Try again in a bit.");
              }
            })
          }
        >
          {pending ? "Thinking" : "Get insight"}
        </button>
      </div>
      {error ? (
        <p className="mt-3 text-sm" style={{ color: "var(--ember)" }}>{error}</p>
      ) : insight ? (
        <p className="mt-3 text-sm">{insight}</p>
      ) : (
        <p className="hg-muted mt-3 text-sm">Get a quick read on how your habits are going.</p>
      )}
    </section>
  );
}
```

- [ ] **Step 2: Add try/catch and error state to QuickAdd, including the null-habit case**

Replace the full contents of `components/QuickAdd.tsx` with (this also
includes the Task F1 Step 2 `aria-label` change, since this step replaces
the whole file):

```tsx
"use client";
import { useState, useTransition } from "react";
import { parseHabitTextAction } from "@/actions/ai";
import { createHabitAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import type { Habit } from "@/lib/habits";

export function QuickAdd() {
  const [text, setText] = useState("");
  const [initial, setInitial] = useState<Partial<Habit> | null>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  return (
    <div className="mb-4">
      <div className="flex gap-2">
        <input
          aria-label="Describe a habit"
          className="hg-field flex-1"
          placeholder="Describe a habit, e.g. practice flute 20 min every weekday"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="button"
          className="hg-btn text-sm"
          disabled={pending || !text.trim()}
          onClick={() =>
            startTransition(async () => {
              setError("");
              try {
                const { habit } = await parseHabitTextAction(text);
                if (habit) setInitial(habit as Partial<Habit>);
                else setError("Could not read that as a habit. Try rephrasing, or fill the form below.");
              } catch {
                setError("Could not read that right now. Try again in a bit.");
              }
            })
          }
        >
          {pending ? "Reading" : "Fill from text"}
        </button>
      </div>
      {error ? <p className="mt-2 text-sm" style={{ color: "var(--ember)" }}>{error}</p> : null}
      {initial ? (
        <div className="mt-4">
          <HabitForm key={JSON.stringify(initial)} action={createHabitAction} initial={initial} submitLabel="Add" />
        </div>
      ) : null}
    </div>
  );
}
```

- [ ] **Step 3: Verify**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file; `tsc` reports no errors;
`next build` compiles successfully (neither component has its own route, so
confirm the build simply completes without error).

- [ ] **Step 4: Commit**

```bash
git add components/CoachCard.tsx components/QuickAdd.tsx
git commit -m "fix: show an inline message when the AI coach or quick-add call fails"
```

---

## Self-Review Notes

- Spec coverage: Task F1 covers spec section 2 (accessibility) in full across
  all three named files; Task F2 covers spec section 3 (AI-action error
  handling) in full, including the null-habit case called out explicitly in
  the spec.
- Placeholder scan: none, every step has complete code.
- Type consistency: `QuickAdd`'s full-file replacement in Task F2 carries
  forward the exact `aria-label` added in Task F1 (both steps touch the same
  input), so applying F1 then F2 in order does not regress the accessible
  name. The plan orders F1 before F2 for this reason; if executed in SDD task
  order this is automatic, but note it here in case either task is ever
  redone in isolation.
- No data-layer or server-action signature changes anywhere in this plan,
  consistent with the spec's "no changes to lib/ai.ts, actions/ai.ts,
  lib/coach.ts, or lib/badges.ts" boundary.
