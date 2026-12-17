# Habit Garden: Accessibility Fixes + AI-Action Error Handling (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`. Scope chosen directly by the
owner from the accumulated minor-findings backlog (no open design questions
remain, so this skips the full question-asking brainstorm and goes straight
to a short spec).

## 1. Summary

Two small, independent fixes carried as deferred minors across prior
increments:
1. Accessible names for form controls and badge state that currently rely on
   placeholder text or a mouse-only tooltip.
2. Inline, friendly error feedback when the AI coach or natural-language-add
   calls fail, instead of an unhandled rejection that surfaces Next's generic
   full-page error.

## 2. Accessibility fixes

- `components/HabitForm.tsx`: add `aria-label` to the `emoji`, `name`,
  `unit`, and `goal` inputs, matching the existing convention already used on
  this same component (the color swatch input already has
  `aria-label="habit color"`; the weekday checkboxes already have
  `aria-label={WEEKDAY_NAMES[day]}`).
- `components/QuickAdd.tsx`: add `aria-label="Describe a habit"` to the
  free-text input (it currently has only a placeholder).
- `components/BadgeRow.tsx`: add `aria-label` to each badge `<span>`,
  duplicating the existing `title` text. `title` tooltips are not reliably
  exposed by screen readers or on touch devices; `aria-label` is read
  regardless of input method.

No markup restructuring, no new visually-hidden `<label>` elements. This
matches the component's existing `aria-label`-only convention rather than
introducing a second accessibility pattern.

## 3. AI-action error handling

`components/CoachCard.tsx` and `components/QuickAdd.tsx` both call a server
action inside `startTransition(async () => ...)` with no `try/catch`. If the
action rejects (missing `ANTHROPIC_API_KEY`, a Claude rate limit, a network
blip), the rejection is unhandled and Next renders its generic full-page
error UI instead of the app's own interface.

Both components gain:
- A `try/catch` around the server-action call.
- An `error` state, cleared at the start of each attempt and set to a short,
  specific, non-technical message on failure.
- The error message rendered inline, in `var(--ember)` (the app's existing
  warning/ember color token, already used for the streak flame), replacing
  the normal success/placeholder text while present.

`QuickAdd` gets one additional case: today, when `parseHabitTextAction`
succeeds but returns `{ habit: null }` (a malformed or unparseable model
response, handled by the existing `normalizeParsedHabit`), the UI silently
does nothing, the exact gap the original design spec's section 4
("degrades to 'could not parse, fill the form manually'") called for but the
UI never implemented. This increment adds that message.

No new error boundary (`app/error.tsx`) is needed: with the `try/catch` in
place, both call sites fully contain their own failures, so there is nothing
left to escape to a route-level boundary.

## 4. Boundaries

- Modify: `components/HabitForm.tsx`, `components/QuickAdd.tsx`,
  `components/BadgeRow.tsx`, `components/CoachCard.tsx`.
- No changes to `lib/ai.ts`, `actions/ai.ts`, `lib/coach.ts`, or
  `lib/badges.ts`. This increment is presentation-only; it does not touch any
  previously-reviewed data or server-action logic.

## 5. Testing

All four changed files are client or server components with no pure logic
of their own (the components call already-tested functions and render
JSX). No new unit tests. Verified by `tsc --noEmit` and `next build`; live
behavior (screen-reader check, triggering a real AI failure) deferred to the
owner, consistent with the project's established pattern for UI-only tasks.

## 6. Out of scope (not part of this increment)

Carried forward as still-deferred, from the same backlog review:
- Performance (N+1 streak-key fetch on the Today page) and the mongoose
  `{ new: true }` deprecation warnings: not selected for this pass.
- Auth/form polish (habit-add form not clearing after submit, the
  all-weekdays-unchecked edge case, reset-token invalidation on a new
  request): not selected for this pass.
- The two `mongodb@6.x` critical CVEs: no fix available upstream; already
  documented as low-exposure (Atlas SRV+TLS, OIDC path unused). Re-confirmed
  still the case; no action.
- Rate-limiting on the AI endpoints, timing side-channels, HTML email
  templates, a custom sending domain: all explicit product-level deferrals
  from earlier specs, not bugs.
