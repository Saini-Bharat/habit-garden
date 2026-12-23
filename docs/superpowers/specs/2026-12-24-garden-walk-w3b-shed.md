# Habit Garden: Walkable Garden W3b, The Garden Shed (Design Increment)

**Date:** 2026-12-24
**Status:** Approved (design). Builds on `main` (post W3a, tip 35604ea).

## 1. Summary

W3b is the second of W3's three structures: a garden shed that opens habit management (add, edit, archive, reorder) inside the walkable garden, reusing the shared `GardenPanel` modal built in W3a. Unlike the notice board, which read existing data into a new display, the shed's content is entirely composed of components that already exist and already work on `/habits` (`QuickAdd`, `HabitForm`, `HabitAdminRow`) and the server actions they already call. This increment writes no new habit-management logic; it only gives the existing logic a second home.

## 2. Why reuse, not rebuild

The notice board (W3a) established the precedent of reusing existing display components (`BadgeRow`, `YearHeatmap`) inside a new panel rather than reimplementing them. The shed extends that same precedent to interactive components: `QuickAdd`, `HabitForm`, and `HabitAdminRow` are already client components calling server actions through plain HTML forms, so nesting them inside another client component (`ShedPanel`, itself nested inside the already-client `Garden3D`) works exactly as it already does on `/habits` has no new technical risk. This also means `/habits` and the shed panel share one implementation: a fix or change to habit management never needs to be made twice.

## 3. The shed's content

`components/ShedPanel.tsx`, opened via `GardenPanel`, renders in this order:

- `QuickAdd` (unmodified), the existing AI-assisted "describe a habit" text field.
- A `HabitForm` with `createHabitAction` (unmodified), the existing add form.
- A list of `HabitAdminRow` (unmodified), one per habit including archived ones, each wired to `updateHabitAction`/`archiveHabitAction`/`reorderHabitsAction` bound exactly as `app/habits/page.tsx` already binds them (same per-row up/down swap logic, computed the same way).

This is the full `/habits` page's functionality, rendered a second way. `ShedPanel` fetches nothing itself; `app/garden/page.tsx` already calls `listHabits` for other purposes, and will pass that same `habits` list to `Garden3D`, which forwards it to `ShedPanel`, identical in spirit to how `stats`/`overall`/`review` already flow to `NoticeBoardPanel`.

## 4. Keeping the garden in sync after an edit

`createHabitAction`, `updateHabitAction`, `archiveHabitAction`, and `reorderHabitsAction` currently call `revalidatePath("/")` and `revalidatePath("/habits")`, but not `revalidatePath("/garden")`. Without that, adding, archiving, or reordering a habit from inside the shed would leave the 3D garden's plant grid stale until a manual refresh. This increment adds `revalidatePath("/garden")` to all four actions, the same one-line fix already made for `setLogAction` in W2b for the identical reason.

## 5. The structure

A new, static, prop-less component (`components/ShedStructure.tsx`) renders the shed matching the mockup already approved: a lean-to roof (flatter and simpler than the house's), a single window, no chimney, visually distinct from `GardenHouse`. Built entirely from Three.js primitives, no external assets. Positioned at a fixed spot derived from `sceneRadius`, with its own collision radius added to the existing obstacle list.

## 6. Interaction

Click-to-open, identical to the notice board and the house: no proximity requirement. `Garden3D.tsx` gains a new `SHED_SELECTION_ID` sentinel alongside `HOUSE_SELECTION_ID` and `NOTICE_BOARD_SELECTION_ID`, checked in the existing overlay conditional (order among the three sentinel branches does not matter, since at most one is ever true), rendering `<GardenPanel><ShedPanel .../></GardenPanel>` for this case.

## 7. Boundaries

- Create: `components/ShedStructure.tsx`, `components/ShedPanel.tsx`.
- Modify: `components/Garden3D.tsx` (new structure, new selection sentinel, new overlay branch), `components/Garden3DLoader.tsx` (thread `habits` through), `app/garden/page.tsx` (fetch and pass `habits`), `actions/habits.ts` (add the one `revalidatePath("/garden")` line to all four actions).
- No changes to: `app/habits/page.tsx`, `components/HabitForm.tsx`, `components/HabitAdminRow.tsx`, `components/QuickAdd.tsx`, `components/GardenPanel.tsx`, `components/NoticeBoardPanel.tsx`, `components/NoticeBoardStructure.tsx`, `lib/habits.ts`, `lib/gardenPlants.ts`, `app/visit/[token]/page.tsx`. The existing `/habits` page and its nav link keep working exactly as today, unaffected.
- No new npm dependencies.

## 8. Out of scope (the rest of W3, or later)

- The coach prop (W3c); will also reuse `GardenPanel`.
- Removing the old nav links; explicitly decided against for this whole arc.
- Any proximity requirement on the shed.
- Any visual change to `QuickAdd`/`HabitForm`/`HabitAdminRow` themselves; they render inside the panel exactly as they render on `/habits` today.

## 9. Testing

- None of the new files get a dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file and simple composition panel in this project (matching W3a's `GardenPanel`/`NoticeBoardPanel` precedent). Verification is `tsc --noEmit` + `npm run build` + `npm test` (confirming the existing habit-action tests, if any, still pass after the `revalidatePath` addition).
- As with every increment in this arc, the shed's actual in-browser feel could not be verified live in this environment.
