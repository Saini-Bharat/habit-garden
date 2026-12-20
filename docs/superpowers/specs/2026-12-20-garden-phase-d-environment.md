# Habit Garden: 3D Garden Phase D, Full Environment (Design Increment)

**Date:** 2026-12-20
**Status:** Approved (design). Builds on `main` (post Phase C, tip 68ecce6).

## 1. Summary

Phase D, the last of the 4-phase visual overhaul (A: richer plants, B: ambient effects, C: lighting/post-processing, all done; D: full environment, this one), turns the scene from "a grid of plants floating over a bare circle" into something that reads as a real yard: sparse procedural grass blades on the ground, a handful of decorative trees framing the edges, and a small stylized cottage (with a chimney, chosen via mockup) as a backdrop. The habit-plant grid itself is untouched; everything here is additive scenery around it.

The owner also chose to make the house clickable: clicking it shows a small detail card with the garden's overall habit count and its single longest current streak, computed entirely from data already passed into the scene (`GardenPlant[]`), no new data fetching.

## 2. Scene composition

- The existing plant grid, lighting, shadows, sway, and post-processing (Phases A-C) are unchanged.
- Two radii: `groundRadius` (the existing `Math.max(4, plants.length * 0.9)`, unchanged, still used for the shadow-camera bounds so shadow quality around the plants isn't diluted) and a new `sceneRadius = groundRadius + 2.5`, used for the ground's own visual extent and for placing the backdrop. Keeping these separate means the backdrop can sit further out without spreading the shadow frustum thinner over the area that actually needs sharp shadows (the plants).
- The ground's `circleGeometry` radius changes from `groundRadius` to `sceneRadius`, so the grass visually extends under the backdrop instead of cutting off right at the plant grid's edge.
- `OrbitControls`'s `maxDistance` scales with `sceneRadius` (at least as large as the current fixed `14`, growing for bigger gardens) so the owner can always zoom out far enough to see the whole backdrop, not just the plants.

## 3. Grass

- A fixed, small set of thin blade shapes (not randomized per render, a literal array of positions, the same pattern already used for the shrub's bud positions and the grass species' stalk offsets) scattered sparsely across the ground plane.
- Built from the same simple Three.js primitives as everything else in this app (thin cones or cylinders); no textures, no external assets.
- Purely decorative: no interactivity, no sway (sway stays reserved for the habit plants themselves, so clicking and watching them remains the visually distinct, meaningful motion in the scene).

## 4. Decorative trees

- A handful of trees scattered at fixed positions around the scene's perimeter (derived from `sceneRadius`, so they scale outward as the garden grows), framing the plant grid without overlapping it or the house.
- These reuse the existing `TreeMesh` component (`components/plants/Tree.tsx`) directly, at a fixed full-grown look (`stage="flower"`, `growth=1`) and a fixed green color, rather than inventing new geometry. The user's habit-tied trees and the garden's decorative trees are visually the same species, just one is data-driven and these are static.
- Purely decorative: no click handling, no detail card. Whether they sway like the habit plants is an open visual call left to the implementer's judgment during this task (either is acceptable; the spec does not mandate one way).

## 5. The house

- A new, small, self-contained component (`components/GardenHouse.tsx`, new file, outside `components/plants/` since it is not a plant species) renders a static, stylized cottage: a box body, a triangular roof, a chimney, a door, and two windows, matching the "cottage with a chimney" mockup the owner picked. Built entirely from Three.js primitives, no external assets.
- Positioned as a backdrop behind the plant grid, near the back edge of the ground (derived from `sceneRadius`), roughly centered.
- Unlike the species components, `GardenHouse` takes no `stage`/`growth`/`color` props; it has exactly one look, since it isn't tied to any habit's data.
- Clicking the house (the click handler lives in `Garden3D.tsx`, wrapping `GardenHouse` in a `<group>`, the same pattern already used for each plant) selects it using the same selection state the plant detail card already uses, via a sentinel value (`"house"`) that can never collide with a real habit's MongoDB-generated id. The existing detail overlay becomes a small conditional: if the selection is the house sentinel, render the garden-stats card; otherwise render the existing per-plant card exactly as today.
- The house's detail card shows: the total habit count (`plants.length`) and the single longest current streak across all habits (the habit with the highest `current`, named, with its streak and unit, following the exact same pluralization pattern the per-plant card already uses: `"N day(s)/week(s)"`).

## 6. Boundaries

- Create: `components/GardenHouse.tsx`.
- Modify: `components/Garden3D.tsx` (grass blades, decorative trees via the existing `TreeMesh`, the house, the `sceneRadius`/`OrbitControls` adjustments, and the house-sentinel selection/detail-card logic).
- No changes to: `components/PlantMesh.tsx`, any of the 7 files in `components/plants/` (including `Tree.tsx`, which is imported and reused as-is, not edited), `lib/gardenPlants.ts`, `components/Garden3DLoader.tsx`, `components/PlantGarden.tsx` (the 2D flat grid, which has no environment concept and is unaffected), `app/garden/page.tsx`, `app/visit/[token]/page.tsx`.
- No new npm dependencies.

## 7. Out of scope (already agreed, no further phases planned after this)

- Any interactivity on the grass or decorative trees.
- A fully explorable/walkable house (it is a backdrop silhouette, not a building the camera can enter).
- Seasonal/weather variation, day/night cycles, or any other environmental state beyond the one static look chosen here.
- Any change to the 2D flat grid's visual design or behavior.

## 8. Testing

- `components/GardenHouse.tsx` and the environment additions to `components/Garden3D.tsx` have no dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project (WebGL does not exist in this project's Vitest/jsdom setup). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the house's geometry, the grass/tree placement math, the `sceneRadius`/`groundRadius` split, and the sentinel-based selection logic (confirming it can never collide with a real habit id and that the existing per-plant selection behavior is unchanged) for correctness.
- No change to any pure, testable file, so no new test files are expected in this increment.
