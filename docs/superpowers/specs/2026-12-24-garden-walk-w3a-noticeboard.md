# Habit Garden: Walkable Garden W3a, The Notice Board (Design Increment)

**Date:** 2026-12-24
**Status:** Approved (design). Builds on `main` (post W2, tip 94286ec).

## 1. Summary

W3 brings stats, yearly review, habit management, and the AI coach into the walkable garden as three distinct structures, each opening a panel on click: a notice board (stats and yearly review, this increment), a shed (habit management, W3b), and a small coach prop (W3c). Unlike W2's buttons, these panels are built from real HTML (forms, tables, text), not 3D geometry, since the owner explicitly chose that tradeoff given how text- and data-heavy these features are. The existing `/stats`, `/review`, and `/habits` pages and their nav links are untouched and stay fully working; the walkable structures are an additional way to reach the same features, not a replacement.

This increment, W3a, builds the shared mechanic every structure in W3 will reuse (a generic modal panel, opened by clicking a 3D object, closed by a button or clicking outside it) and the first structure: a notice board combining the existing `/stats` and `/review` pages' content into one scrollable panel.

## 2. Why click-to-open, not proximity

W2's plant buttons required walking into range before they appeared, reinforcing "you have to be there to do this." These new structures use simple click-to-open instead, the same pattern the house's existing stats card already uses (built in Phase D, already shipped). Reusing a proven interaction instead of introducing a third distinct model (plain click for the house, proximity-gated click for plants, something else for structures) keeps the scene's interaction language consistent. "Walking there" is still the point of the whole arc: reaching a structure at all requires actually exploring the 3D world, orbiting or walking past the plant grid to find it.

## 3. The shared panel

A new, generic `components/GardenPanel.tsx`: a dimmed full-screen backdrop with a centered, scrollable card (title, a close button, and whatever content is passed as children), closable by the button or by clicking the backdrop. This is the first modal-style overlay this app has ever had; every page before this has been full navigation, never an overlay on top of the current view. `components/Garden3D.tsx`'s existing selection state (currently `null`, a real habit id, or the `"house"` sentinel) gains a new sentinel, `"notice-board"`, and when selected, `GardenPanel` replaces the existing small corner detail-card for that one case (the corner card stays exactly as it is for plant/house selections).

## 4. The notice board's content

`components/NoticeBoardPanel.tsx` combines what `/stats` and `/review` already show, reusing the exact same components those pages already use (`BadgeRow`, `YearHeatmap`), not rebuilding them:

- The three "overall" tiles `/stats` already shows (habit count, total days completed, best streak ever).
- The three "this year" tiles `/review` already shows (days logged this year, longest streak this year, habit count), plus the existing "download a shareable card" link to `/review/card`.
- A per-habit section, one per habit, mirroring `/stats`'s existing per-habit layout exactly: emoji, name, current streak (with the same flame icon), best streak, `BadgeRow`, and `YearHeatmap`.

This deliberately does not also duplicate `/review`'s separate per-habit yearly breakdown (total days this year, best streak this year) inside the same panel; the per-habit `/stats`-style section already covers current/best streaks and the full year's heatmap, and a link to the full standalone `/review` page (already reachable via the existing nav, unaffected by this increment) covers anyone who wants that exact other view. This is a deliberate first-pass scope simplification, not an oversight.

## 5. The data this needs, and why it's safe

`YearHeatmap` needs each habit's `completedKeys`, the full per-day completion history, the exact field the 3D garden's view model (`GardenPlant`) has deliberately excluded since the very first 3D garden increment. This increment adds a new, separate prop to `Garden3D`: `stats: HabitStat[]`, the same full stat objects `/stats` and `/review` already fetch and use, passed straight through from `app/garden/page.tsx` to `NoticeBoardPanel` and touched by nothing else in `Garden3D.tsx`. This is safe for the same reason `todayValue` was safe to add in W2a: `Garden3D` is never rendered on the public `/visit/[token]` page (that page renders a completely different, server-only component), and `app/garden/page.tsx` is already gated behind `ownerUserId()` like every other authenticated page. `overallStats` and `buildYearlyReview` (both already existing, used by `/stats` and `/review` respectively) are computed the same way in `app/garden/page.tsx` and passed down alongside `stats`.

## 6. The structure

A new, static, prop-less component (`components/NoticeBoardStructure.tsx`) renders a post with a board and a few pinned "notes," matching the mockup the owner approved. Built entirely from Three.js primitives, no external assets, consistent with every other object in this scene. Positioned at a fixed spot derived from `sceneRadius` (the same backdrop radius decorative trees and the house already use), with its own collision radius added to the existing obstacle list so the avatar can't walk through it.

## 7. Boundaries

- Create: `components/GardenPanel.tsx`, `components/NoticeBoardPanel.tsx`, `components/NoticeBoardStructure.tsx`.
- Modify: `components/Garden3D.tsx` (the new structure, the new selection sentinel, rendering `GardenPanel` for it), `components/Garden3DLoader.tsx` (thread the three new props through), `app/garden/page.tsx` (compute and pass `stats`, `overall`, `review`).
- No changes to: `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`, `components/PlantGarden.tsx`, `lib/gardenPlants.ts`, `app/stats/page.tsx`, `app/review/page.tsx`, `app/visit/[token]/page.tsx`. The existing `/stats` and `/review` pages and their nav links keep working exactly as today, unaffected.
- No new npm dependencies.

## 8. Out of scope (the rest of W3, or later)

- The shed (habit management) and the coach prop (W3b, W3c); both will reuse `GardenPanel`.
- Removing the old nav links; explicitly decided against for this whole arc, not just this increment.
- Any proximity requirement on the notice board or future structures.

## 9. Testing

- None of the new/modified files have a dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project, and `GardenPanel`/`NoticeBoardPanel` are plain presentational HTML components with no logic worth a unit test beyond what hand-trace review already covers. Verification is `tsc --noEmit` + `npm run build` only.
- As with every increment in this arc so far, this increment's actual feel (does the panel read well inside a modal, is the notice board easy to find and click) could not be verified live in this environment.
