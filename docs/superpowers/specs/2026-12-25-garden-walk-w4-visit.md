# Habit Garden: Walkable Garden W4, Visitor Walks (Design Increment)

**Date:** 2026-12-25
**Status:** Approved (design). Builds on `main` (post W3c, tip 07cad5c).

## 1. Summary

W4 is the last stage of the walkable-garden arc: letting anyone with an owner's share link (`/visit/[token]`) walk around that garden too, not just view a flat grid. It is read-only. Visitors never log habits, never see the owner's full stats/review, and never see habit management or the AI coach, those remain owner-only features reached from the authenticated `/garden` page. The existing flat grid (`components/PlantGarden.tsx`) stays exactly as it is today, as the fallback for devices without WebGL, the same "old view stays as a working fallback" principle already used for the owner's own `/garden` page since W1.

## 2. Scope: plant grid only, nothing from W3

The owner's walkable garden (`components/Garden3D.tsx`) has grown, over W1 through W3, to include habit logging, a notice board (stats and yearly review), a shed (habit management), and a coach mailbox (AI insight), each needing either mutating server actions scoped to the authenticated session or the owner's full `HabitStat[]`/`Habit[]` (including `completedKeys`, the full per-day history). None of that belongs on a public, unauthenticated page:

- Logging buttons would do nothing useful for an anonymous visitor (`setLogAction` throws `Not authenticated`), and for a visitor who happens to be logged into their own account, would either error (`Habit not found`, since the habit belongs to someone else) or silently prompt confusion, never actually mutating the garden owner's data (every server action in this project derives its user from the caller's own session, never from a parameter), but still not something that should be shown.
- The shed and coach mailbox call actions (`createHabitAction`, `getCoachInsightAction`, etc.) that only make sense for the authenticated owner; shown to a visitor they'd be dead, confusing controls.
- The notice board needs the full `HabitStat[]` (including `completedKeys`) client-side to render the yearly heatmap. Shipping that to an anonymous visitor would be a genuine new exposure, today's flat `/visit` page deliberately shows only a coarse per-plant "growing" summary (current streak and stage), not the full history, and W4 keeps that exact boundary. This was the explicit decision point for this increment; the owner chose to keep the notice board owner-only rather than extend sharing to the full stat history.

So the visitor's walkable experience is: walk around (same movement, camera, and mobile joystick as the owner's), see the house and plants as 3D objects, click the house or a plant for a short read-only caption, and nothing else. No new data is exposed beyond what the current flat `/visit` page already shows.

## 3. The privacy invariant, restated for this increment

Every prior increment in this arc has re-justified, at each expansion of `Garden3D.tsx`, why the richer data it newly carries still can't reach `/visit/[token]`. This increment inverts that: it is the first time any walkable-garden code runs on `/visit/[token]` at all, so the invariant becomes "the new visitor-facing code must never import the data or actions that make the owner's experience unsafe to share."

Concretely: the new visitor-facing component (`components/VisitGarden3D.tsx`) takes only `plants: GardenPlant[]` as a prop, built via `toGardenPlants(stats)`, the exact same call and exact same output `components/PlantGarden.tsx` already makes today. It never imports `HabitStat` (`lib/stats.ts`), `Habit` (`lib/habits.ts`), `setLogAction` (`actions/logs.ts`), or any of `GardenPanel`, `NoticeBoardPanel`/`NoticeBoardStructure`, `ShedPanel`/`ShedStructure`, `CoachPanel`/`CoachMailboxStructure`. This is checked explicitly, file by file, at every review stage of this increment, the same way the opposite invariant (nothing from `Garden3D.tsx` reaches `/visit/[token]`) has been checked at every prior increment.

## 4. Sharing the movement code safely

`components/Garden3D.tsx`'s avatar movement, camera-follow, and plant-grid-positioning logic (`WalkingAvatar`, `positionFor`, and the `Obstacle`/`JoystickInput`/`AvatarPosition` types) never touches habit data at all, it only operates on positions, keys, and the camera. This increment extracts that logic, unchanged, into a new `components/GardenWalk.tsx`, and both `Garden3D.tsx` (refactored to import from it instead of defining it locally) and the new `VisitGarden3D.tsx` use the same implementation. This avoids duplicating the already-tuned, previously-fragile camera-follow code (the exact-reference, mount-only-effect fix from W1) into a second file, which would risk the same footgun resurfacing independently in two places. The extraction itself must be behavior-preserving: the owner's walkable garden should work identically after this refactor, verified by the existing test suite and a careful before/after read of the moved code, not just a diff that compiles.

## 5. The visitor's read-only plant and house interactions

- Plants sway exactly as they do for the owner (same animation, same dormant/growing amplitude), but have no `Billboard`-mounted buttons, no proximity detection, and no `setLogAction` import anywhere in the file. Clicking a plant shows the same short caption `PlantGarden` already renders today (name, emoji, and "`N days/weeks going`" or "not growing yet"), built only from `GardenPlant` fields that already exist.
- The house renders exactly as it does for the owner (`GardenHouse`, unmodified, reused directly) and, when clicked, shows the same "`N habits growing`" plus "longest streak" summary the owner's house card already shows, built only from `plants: GardenPlant[]`, the same data this component already has.
- No notice board, shed, or coach mailbox structure is rendered in this scene at all, not even as non-interactive scenery, to avoid any visual promise of a feature that doesn't work here.

## 6. Boundaries

- Create: `components/GardenWalk.tsx`, `components/VisitGarden3D.tsx`, `components/VisitGarden3DLoader.tsx`.
- Modify: `components/Garden3D.tsx` (remove the now-shared `positionFor`/`WalkingAvatar`/type definitions, import them from `GardenWalk.tsx` instead; no other change), `app/visit/[token]/page.tsx` (render the new loader with the existing flat grid as its fallback).
- No changes to: `app/garden/page.tsx`, `components/Garden3DLoader.tsx`, `components/GardenPanel.tsx`, `components/NoticeBoardPanel.tsx`, `components/NoticeBoardStructure.tsx`, `components/ShedPanel.tsx`, `components/ShedStructure.tsx`, `components/CoachPanel.tsx`, `components/CoachMailboxStructure.tsx`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`, `components/PlantGarden.tsx`, `lib/gardenPlants.ts`, `actions/logs.ts`, `actions/habits.ts`, `actions/ai.ts`. The owner's walkable garden keeps every W1-W3 feature exactly as it works today; the flat `/visit` grid keeps working exactly as it does today as the fallback.
- No new npm dependencies.

## 7. Out of scope (later, if ever)

- Extending sharing to include the notice board, shed, or coach; each would need its own explicit decision about what becomes public, not assumed here.
- Any proximity-gated or logging interaction for visitors.
- Removing the flat `/visit` grid; it remains the non-WebGL fallback, matching the owner page's own precedent.

## 8. Testing

- `components/GardenWalk.tsx`'s extraction is the highest-risk change in this increment (it touches the previously-fragile camera-follow logic); verification is a careful line-for-line comparison against the pre-extraction code (not just "it compiles"), plus the full existing test suite and a `tsc`/`build` pass, since this project's Three.js/React Three Fiber files have never carried dedicated unit tests.
- `VisitGarden3D.tsx`/`VisitGarden3DLoader.tsx` get no dedicated unit test, consistent with every other rendering file in this project. Verification is `tsc --noEmit` + `npm run build` + `npm test`, plus an explicit grep-based check (part of every task review in this increment) that `VisitGarden3D.tsx` contains no import of `HabitStat`, `Habit`, `setLogAction`, `GardenPanel`, or any of the three W3 structure/panel files.
- As with every increment in this arc, the visitor's actual in-browser feel could not be verified live in this environment.
