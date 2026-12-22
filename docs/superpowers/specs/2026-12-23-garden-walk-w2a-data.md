# Habit Garden: Walkable Garden W2a, Data for In-World Logging (Design Increment)

**Date:** 2026-12-23
**Status:** Approved (design). Builds on `main` (post W1, tip 600765e).

## 1. Summary

W2 (logging habits by walking up to plants) is split into W2a (this increment: the data the 3D buttons will need, with no new visuals) and W2b (the proximity detection and the actual 3D buttons). This split exists because W2 needs genuinely new data that the garden page has never fetched before, and that data-shaping work is a complete, independently testable concern on its own, the same way the original species/growth fields were added to `GardenPlant` in their own task before any geometry consumed them.

## 2. The data gap

The 3D garden's view model, `GardenPlant` (`lib/gardenPlants.ts`), currently carries only what is needed to render a plant's growth and species: name, emoji, color, stage, species, growth, current streak, and unit. Logging a habit requires three things it does not have: the habit's `type` (checkbox or quantity, which determines whether the button is a toggle or a stepper), its `goal` (quantity habits only), and `todayValue` (whether/how much has already been logged today, so the button reflects the right starting state). None of this previously existed anywhere in the 3D garden's data flow because nothing needed it before now.

## 3. The extension

`toGardenPlants` (`lib/gardenPlants.ts`) gains two new, optional parameters: `habits: Habit[]` and `todayLogs: LogEntry[]`, both defaulting to empty arrays. `GardenPlant` gains three new fields: `type`, `goal`, and `todayValue` (`boolean | number | null`, matching the shape already used by `HabitRow`'s own `todayValue` prop on the existing "Today" page). The function joins all three inputs by `habitId`, matching the pattern `app/page.tsx` already uses for its own `valueByHabit` map.

Defaulting `habits`/`todayLogs` to empty arrays, rather than making them required, is deliberate: `components/PlantGarden.tsx` (the 2D flat grid, used both as the WebGL-unsupported fallback and on the public `/visit/[token]` page) already calls `toGardenPlants(stats)` with a single argument, and must keep working exactly as it does today without being changed, since `PlantGarden.tsx` never reads these new fields in the first place. With the defaults, every existing call site keeps its exact current behavior; only `app/garden/page.tsx`'s own call site (the only one that will ever supply the owner's `habits`/`todayLogs`) gains the new data.

## 4. The privacy question, addressed directly

The original 3D garden privacy invariant is: the owner's full per-day completion history (`completedKeys`) must never reach a client that could be an anonymous visitor, because `components/Garden3D.tsx` and everything under it is a Client Component, and the public `/visit/[token]` page must stay safe to render for anyone with the link. Adding `todayValue`, a single day's value, does not touch that invariant: `Garden3D`/`Garden3DLoader`/`GardenPlant` are never rendered on `/visit/[token]` (that page renders `PlantGarden` directly, server-side, with the owner's full `HabitStat[]`, and that code path is untouched by this increment). `app/garden/page.tsx`, the only place that will ever call `toGardenPlants` with real `habits`/`todayLogs`, is already gated behind `ownerUserId()` exactly like every other authenticated page in this app. There is no new exposure here, only new data flowing to the one page that was always owner-only.

## 5. Boundaries

- Modify: `lib/gardenPlants.ts` (the new parameters, fields, and join logic), `lib/gardenPlants.test.ts` (new coverage), `app/garden/page.tsx` (fetch `listHabits`/`getLogsInRange`, pass them into `toGardenPlants`).
- No changes to: `components/Garden3D.tsx`, `components/Garden3DLoader.tsx`, `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/PlantGarden.tsx`, `app/visit/[token]/page.tsx`. This increment is data-only; nothing yet renders or uses the new fields. `today` (the day key string) is not threaded into any 3D component in this increment either, since nothing there would consume it yet; W2b adds it exactly where it becomes used, not ahead of need.

## 6. Out of scope (the next increment)

- Proximity detection (is the avatar near a given plant).
- The actual 3D buttons (checkmark toggle, quantity stepper) and billboarding.
- Calling `setLogAction` from the 3D scene, and the small fix that will require (`actions/logs.ts`'s `setLogAction` currently revalidates `/` and `/stats` but not `/garden`; that one-line addition belongs with W2b, where the action is actually invoked from this new context, not with this purely-data increment).

## 7. Testing

- `lib/gardenPlants.ts` is a pure, fully-testable file (unlike every 3D rendering file in this project). New tests cover: `type`/`goal` are correctly joined from the matching habit by `habitId`; `todayValue` is correctly joined from the matching log entry's `value`, or `null` when no log exists for that habit today; omitting `habits`/`todayLogs` (the `PlantGarden.tsx` call shape) produces the same backward-compatible defaults (`type: "checkbox"`, `goal: undefined`, `todayValue: null`) without needing any caller changes; the existing strict field-enumeration test (confirming the view model never grows an unintended field, especially never `completedKeys`) is updated to include the three new field names.
