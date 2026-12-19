# Habit Garden: 3D Garden Phase B, Ambient Effects (Design Increment)

**Date:** 2026-12-20
**Status:** Approved (design). Builds on `main` (post Phase A, tip 378c8eb).

## 1. Summary

Phase B of the 4-phase visual overhaul (A: richer plants, done; B: ambient effects, this one; C: lighting/shadows/post-processing; D: full environment) adds two ambient touches to the 3D garden scene, both confirmed buildable against the exact installed package versions via a build spike before this spec was written:

- **Wind sway**: every plant gently rotates on a continuous sine wave, so the garden feels alive even when nobody is interacting with it.
- **Click-triggered sparkles**: selecting a plant (the same click that already opens its detail card) also surrounds it with a small particle sparkle, for as long as it stays selected.

An original idea, a particle burst that plays when a plant "levels up," was explicitly dropped for this phase: `/garden` is a fresh server page load on every visit, so there is no live moment during a session where a plant's growth actually changes in front of the owner to animate against. The owner chose to scope the particle effect to click only instead.

## 2. Wind sway

- Implemented once, centrally, in `components/Garden3D.tsx`. No change to `components/PlantMesh.tsx` or any of the 7 species files in `components/plants/`; the sway rotates each plant's existing wrapping `<group>` (the one that already carries position and the click handler), not anything inside the species geometry itself.
- Confirmed via spike: `useFrame` (from `@react-three/fiber`) is the correct hook for per-frame animation, writing to a `ref`'s `rotation.z` on each tick based on `state.clock.elapsedTime`.
- Each plant sways on `Math.sin(elapsedTime * speed + phase) * amplitude`, where `phase` is derived from the plant's position in the list (so neighboring plants aren't swaying in lockstep) and `amplitude` depends on whether the plant is dormant: thriving plants (`sprout`/`leaf`/`flower`) sway at a normal, clearly visible amplitude; dormant plants (`seed`/`wilted`) sway at a much smaller amplitude, reinforcing the existing "this one isn't thriving" signal rather than looking identically alive.
- This requires restructuring the per-plant JSX (currently inline inside `Garden3D`'s `.map()`) into its own small component, since a `useFrame` call needs one hook instance per rendered plant, not one for the whole list. This component stays inside `Garden3D.tsx` (not a new file), matching this file's existing convention of keeping its own small helpers (`positionFor`) local rather than extracted.

## 3. Click-triggered sparkles

- Confirmed via spike: `@react-three/drei`'s `Sparkles` component (present and typed in the installed `10.7.9`) is the correct, idiomatic way to render a lightweight particle effect without hand-rolling a particle system.
- A `Sparkles` cluster renders inside a plant's group only while that plant is the current `selectedId` (the same state the detail card already reads), using the plant's own color. No new state, no timers: the sparkle's lifetime is exactly the detail card's lifetime, appearing on click and disappearing the instant the card is dismissed.

## 4. Boundaries

- Modify: `components/Garden3D.tsx` only.
- No changes to: `components/PlantMesh.tsx`, any file in `components/plants/`, `lib/gardenPlants.ts`, `components/Garden3DLoader.tsx`, `components/PlantGarden.tsx` (the 2D flat grid, unchanged), `app/garden/page.tsx`, `app/visit/[token]/page.tsx`.
- No new npm dependencies; `@react-three/drei`'s `Sparkles` and `@react-three/fiber`'s `useFrame` are both already-installed APIs, confirmed present by reading their type declarations directly (not assumed from training knowledge) and by a passing build spike.

## 5. Out of scope (later phases, already agreed)

- A particle burst tied to an actual "leveled up" moment; deferred until (if ever) a future increment adds a live, in-page way to see a habit's growth change without a full page reload.
- Real shadow mapping, richer lighting, post-processing bloom/vignette/ambient occlusion (Phase C).
- A full environment: ground texture/grass, decorative trees, the owner's house, atmosphere (Phase D).
- Any change to the 2D flat grid's visual design or behavior.

## 6. Testing

- `components/Garden3D.tsx` has no dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project (WebGL does not exist in this project's Vitest/jsdom setup). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the sway math (amplitude by dormant/thriving, phase offset per plant) and the sparkle's conditional-render logic (tied to `selectedId`, using the plant's own color, no leaked state) for correctness, the same rigor already applied to every 3D component in this project so far.
- No change to any pure, testable file (`lib/gardenPlants.ts` is untouched), so no new test files are expected in this increment.
