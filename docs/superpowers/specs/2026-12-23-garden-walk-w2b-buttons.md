# Habit Garden: Walkable Garden W2b, In-World Logging (Design Increment)

**Date:** 2026-12-23
**Status:** Approved (design). Builds on `main` (post W2a, tip 874dae3).

## 1. Summary

W2b finishes W2: walking up to a plant now lets the owner actually log that habit, right there in the 3D scene, using real 3D-rendered controls (not an HTML overlay), per the owner's explicit choice. A checkbox habit gets a toggle button; a quantity habit gets a plus/minus stepper with a live number. Both are built entirely from Three.js primitives plus `@react-three/drei`'s already-installed `Billboard` and `Text` helpers (confirmed via a build spike, no new dependency).

## 2. Why `SwayingPlant` needs to be restructured, not just extended

The existing `SwayingPlant` is a single `<group>` that is both the position anchor and the thing that sways (its own `rotation.z` is animated each frame). A billboard needs to face the camera regardless of the plant's current sway angle; if it were nested inside the swaying group, its "face the camera" rotation would be computed relative to that group's own rotating local frame, and the buttons would visibly wobble with the plant instead of staying stable and legible.

The fix: `SwayingPlant` becomes a static outer `<group position={...}>` (still the thing carrying the click-to-select handler, so clicking anywhere near the plant selects it exactly as before) wrapping two independent children: an inner swaying `<group>` (unchanged content: `PlantMesh`, the click-triggered `Sparkles`) and, only when the avatar is in range, a `Billboard` holding the interactive controls. Neither sibling's transform affects the other.

## 3. Proximity

The avatar's current `x`/`z` position (already tracked in a ref inside the existing `WalkingAvatar`) is lifted to a ref shared at the `Garden3D` level, written by `WalkingAvatar` on every successful move and read by every `SwayingPlant` inside its own existing per-frame `useFrame` (the same one already driving sway). Each plant computes its own distance to the avatar and tracks a local `inRange` boolean, updated via `setState` only on an actual true/false transition (not every frame), so this adds no meaningful render overhead. The interaction radius is picked large enough that the avatar can actually reach it (it must exceed the existing collision radius plus the avatar's own radius, or the button would never be reachable) but kept otherwise modest; at the grid's default spacing, two neighboring plants' zones can briefly overlap in the space between them. This is accepted as a known, cosmetic first-pass rough edge, not fixed in this increment.

## 4. The controls

- **Checkbox habits**: a single toggle, a colored disc with a checkmark (two crossed thin boxes, the same hand-built-icon approach as every other glyph in this app) shown when done, a plainer disc when not. Clicking it calls the existing `setLogAction` with the habit's id, today's date, and the flipped boolean value.
- **Quantity habits**: a minus disc, a live number (and `/goal` if the habit has one, plus its `unit`) rendered with drei's `Text`, and a plus disc, mirroring `QuantityStepper.tsx`'s existing step-by-one-clamped-at-zero behavior on the "Today" page. Each click calls `setLogAction` with the new value.
- Both new components (`components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`) are presentational: they receive the current value and an `onChange`/`onToggle` callback, and know nothing about `setLogAction` or dates themselves. `SwayingPlant` owns the actual call.

## 5. The one necessary fix to existing code

`setLogAction` (`actions/logs.ts`) currently calls `revalidatePath("/")` and `revalidatePath("/stats")`, because it was built only for the "Today" page's checkbox/stepper. It needs `revalidatePath("/garden")` too, or logging a habit from the 3D scene would have no visible effect on the garden page until an unrelated navigation happened to refresh it. This is the only change to already-shipped, non-3D code in this entire arc so far.

## 6. Boundaries

- Create: `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`.
- Modify: `components/Garden3D.tsx` (the `SwayingPlant` restructuring, proximity, the two controls wired to `setLogAction`, accepting a new `today: string` prop), `components/Garden3DLoader.tsx` (thread `today` through), `app/garden/page.tsx` (pass `today` into `Garden3DLoader`), `actions/logs.ts` (the one-line revalidation fix).
- No changes to: `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`, `components/PlantGarden.tsx`, `lib/gardenPlants.ts` (already extended in W2a), `app/visit/[token]/page.tsx`.
- The house's existing click-for-stats interaction is untouched; proximity-gated controls are scoped to habit plants only in this increment.
- No new npm dependencies; `Billboard` and `Text` are both already part of the installed `@react-three/drei`.

## 7. Out of scope (later, already agreed)

- Resolving the overlapping-interaction-zone edge case between closely spaced plants.
- Any walkable interaction on the house beyond its existing click-for-stats behavior (a question for W3, which covers stats/review/habit-management/coach as walkable structures).
- Walkable garden visits for sharing (W4).

## 8. Testing

- `components/HabitToggleButton.tsx`, `components/HabitStepperButtons.tsx`, and the changes to `components/Garden3D.tsx`/`components/Garden3DLoader.tsx` have no dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project. Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the proximity math, the restructured `SwayingPlant` (confirming the billboard genuinely does not inherit sway rotation, and that click-to-select still works unchanged), and the `setLogAction` call sites (correct `habitId`/`date`/`type`/`value`/`goal`) for correctness.
- `actions/logs.ts`'s one-line fix has no existing test file to extend (this action has never had direct test coverage in this project; the "Today" page's own equivalent behavior is likewise untested at this layer), so no new test is added for it, consistent with that existing gap rather than introducing inconsistent coverage for one line.
- As with W1, this increment's actual feel (does walking up and clicking feel responsive, is the interaction radius well tuned, does the overlapping-zone edge case bother anyone in practice) could not be verified live in this environment.
