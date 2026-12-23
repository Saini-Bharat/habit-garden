# Habit Garden: Walkable Garden W3c, The Coach Mailbox (Design Increment)

**Date:** 2026-12-24
**Status:** Approved (design). Builds on `main` (post W3b, tip 45b0c10).

## 1. Summary

W3c is the third and last of W3's three structures: a mailbox that opens the existing AI coach insight feature inside the walkable garden, reusing the shared `GardenPanel` modal built in W3a. This is the simplest of the three increments. The coach feature (`components/CoachCard.tsx`, calling the existing `getCoachInsightAction` server action) is already fully self-contained, taking no props and needing no page-level data. Unlike the notice board (new display composition) and the shed (reused components needing a `habits` list threaded in), the mailbox needs no new data threaded through `Garden3D`, `Garden3DLoader`, or `app/garden/page.tsx` at all.

## 2. Why a new `CoachPanel`, not reusing `CoachCard` directly

`CoachCard` already wraps its own content in an `hg-card` section with its own "Coach" heading, because it was built to sit directly on the Today page (`app/page.tsx`) among other cards. `GardenPanel` already supplies that same card chrome and a title bar. Rendering `CoachCard` unchanged inside `GardenPanel` would nest a card inside a card and show "Coach" twice (the panel's own title, and `CoachCard`'s internal heading).

This increment instead creates `components/CoachPanel.tsx`: the identical insight-fetching logic `CoachCard` already has (the same `useState`/`useTransition` calling the same `getCoachInsightAction`, the same button label and pending/error/insight states), with the outer `hg-card` wrapper and the internal heading removed, since `GardenPanel` already provides both. This is the same kind of layout-only adaptation already made for `ShedPanel` in W3b (which kept `app/habits/page.tsx`'s exact reorder/bind logic but swapped its page-level `<main>`/`<header>` wrapper for a plain `<div>`), not a new feature or new logic. `app/page.tsx` keeps using `CoachCard` exactly as it does today, unaffected.

## 3. The structure

A new, static, prop-less component (`components/CoachMailboxStructure.tsx`) renders a mailbox matching the mockup already approved: a post, a rounded mailbox body, and a small flag. Built entirely from Three.js primitives, no external assets. Positioned at a fixed spot derived from `sceneRadius`, with its own collision radius added to the existing obstacle list, placed at an angle clear of every existing structure and decorative tree (the same angular-clearance check already applied when placing the shed in W3b, after that increment's own angle had to be corrected for a visual overlap).

## 4. Interaction

Click-to-open, identical to the notice board, the shed, and the house: no proximity requirement. `Garden3D.tsx` gains a fourth sentinel, `COACH_SELECTION_ID`, checked in the existing overlay conditional alongside `HOUSE_SELECTION_ID`, `NOTICE_BOARD_SELECTION_ID`, and `SHED_SELECTION_ID`, rendering `<GardenPanel title="Your coach"><CoachPanel /></GardenPanel>` for this case.

## 5. Boundaries

- Create: `components/CoachMailboxStructure.tsx`, `components/CoachPanel.tsx`.
- Modify: `components/Garden3D.tsx` (the new structure, the new selection sentinel, the new overlay branch).
- No changes to: `app/page.tsx`, `components/CoachCard.tsx`, `actions/ai.ts`, `components/Garden3DLoader.tsx`, `app/garden/page.tsx`, any other W3a/W3b file. The existing Today page's coach card keeps working exactly as today, unaffected. No new props travel through `Garden3DLoader` or `app/garden/page.tsx` in this increment, since `CoachPanel` needs none.
- No new npm dependencies.

## 6. Out of scope (later)

- Removing the old nav links or the Today page's `CoachCard`; explicitly decided against for this whole arc.
- Any proximity requirement on the mailbox.
- Any change to the coach's underlying logic, caching, or prompt (`actions/ai.ts`, `lib/ai.ts`, `lib/coach.ts` are all untouched).
- W4 (walkable garden visits for sharing), the next and final stage of this arc after all of W3 ships.

## 7. Testing

- Neither new file gets a dedicated unit test, consistent with every other Three.js rendering file and simple panel component in this project (matching `NoticeBoardPanel`/`ShedPanel`'s precedent: `CoachPanel`'s logic is a straight copy of `CoachCard`'s already-untested logic, just re-wrapped). Verification is `tsc --noEmit` + `npm run build` + `npm test`.
- As with every increment in this arc, the mailbox's actual in-browser feel could not be verified live in this environment.
