# Habit Garden: 3D Garden Phase A, Richer Plants (Design Increment)

**Date:** 2026-12-19
**Status:** Approved (design). Builds on `main` (post 3D Garden increment, tip 61c0159).

## 1. Summary

The first 3D garden increment shipped with every plant built from a handful of bare primitives (cones, cylinders, spheres), the same shape family regardless of which habit it represents, and only 5 fixed, instantly-popping looks per habit. This increment, Phase A of a larger 4-phase visual overhaul (A: richer plants, B: ambient effects, C: lighting/shadows/post-processing, D: full environment), replaces that with:

- **7 distinct plant species**, chosen and approved via visual mockup: flowering shrub, small tree, succulent, fern, ornamental grass/bamboo, trailing vine, bushy herb (lavender-like). Each habit is assigned one species, deterministically, so the same habit always looks the same species across visits.
- **Continuous, per-day growth** instead of 5 discrete buckets: a plant's size and fullness scale smoothly with its current streak, so day 12 looks visibly different from day 11, not just "still in the leaf bucket."
- **Distinct dormant (seed/wilted) looks per species**, not a single shared mound/droop shape.

Phases B-D (ambient wind sway, particle effects, real shadows/post-processing, and a full environment with grass/trees/a house) are separate, later increments and are explicitly out of scope here.

## 2. Growth model

The existing discrete `PlantStage` (`seed` | `wilted` | `sprout` | `leaf` | `flower`, from `lib/plantStage.ts`) is **not removed**. It still drives the 2D flat grid (`components/PlantGarden.tsx`, used on the public `/visit/[token]` page and as the WebGL-unsupported fallback) exactly as before, and it still distinguishes dormant (`seed`/`wilted`) from thriving (`sprout`/`leaf`/`flower`) in the 3D scene.

What's new is a continuous **growth fraction**, added to `GardenPlant` (`lib/gardenPlants.ts`) alongside the existing fields:

```
growth = clamp(current / thresholds[2], 0.08, 1)
```

using the same `BADGE_THRESHOLDS` / `WEEKLY_BADGE_THRESHOLDS` already selected for `plantStage` (so a daily habit's `thresholds[2]` is 100, a weekly habit's is 52), reusing exactly the thresholds the app already treats as "fully thriving" everywhere else. The `0.08` floor keeps a 1-day-old plant from rendering at an invisible size. `growth` is only meaningful (and only consumed by the 3D geometry) when `stage` is one of the thriving stages; the `seed`/`wilted` branches of each species' geometry ignore it entirely and render their own fixed dormant look instead.

## 3. Species assignment

A new field, `species`, is added to `GardenPlant`: one of `"shrub" | "tree" | "succulent" | "fern" | "grass" | "vine" | "herb"`, chosen via a deterministic hash of the habit's `habitId` modulo 7. Same habit, same species, every time, with no owner configuration and no attempt to infer a "fitting" species from the habit's emoji or name.

## 4. Per-species behavior

Every species renders three distinct looks: a `seed` look, a `wilted` look, and a continuous `growth`-driven look spanning everything from "just started" to "fully thriving." All seed/wilted looks across all 7 species share the single, already-established muted dormant color (only their *shapes* differ); thriving looks use the habit's own color (falling back to the existing default green) exactly as today.

- **Flowering shrub**. Seed: a small round bump. Wilted: a bent, bare stem with a few shriveled leaf shapes. Thriving: stem height and canopy radius scale continuously with growth; flower-bud count increases in steps as growth rises (none at low growth, several at growth 1), buds in the existing accent/ember tone.
- **Small tree**. Seed: a small acorn-like oval resting on the ground. Wilted: a bent, bare trunk with no canopy. Thriving: trunk height/thickness and canopy radius both scale continuously with growth; a second, smaller canopy lobe appears past roughly growth 0.6 for a fuller silhouette at high growth.
- **Succulent**. Seed: a cluster of two or three tiny round pebble shapes. Wilted: a single flattened, shriveled paddle. Thriving: paddle-lobe count increases in steps with growth (2 lobes at low growth up to 5 at growth 1); each lobe's height scales continuously with growth.
- **Fern**. Seed: a small tight-curled spiral nub. Wilted: a few limp, drooping curled fronds. Thriving: frond count increases in steps with growth (3 at low growth up to 7 at growth 1); each frond's length scales continuously with growth, fronds radiating outward from a central base.
- **Ornamental grass/bamboo**. Seed: a single short tuft poking straight up. Wilted: a couple of bent, broken thin stalks. Thriving: stalk count increases in steps with growth (2 at low growth up to 6 at growth 1); each stalk's height scales continuously with growth.
- **Trailing vine**. Seed: a small coiled nub lying flat. Wilted: a short, limp stem with no leaf clusters. Thriving: the coiling stem's length scales continuously with growth; leaf-cluster count along the stem increases in steps with growth (1 cluster at low growth up to 4 at growth 1).
- **Bushy herb**. Seed: a small cluster of two or three tiny buds. Wilted: a couple of bent, bare thin stems. Thriving: stem count increases in steps with growth (2 at low growth up to 5 at growth 1); each stem's flower-tuft size scales continuously with growth.

Every shape remains built from Three.js primitives in code, exactly like the first 3D garden increment; no external 3D model files are introduced.

## 5. File structure

`components/PlantMesh.tsx` becomes a thin dispatcher: it takes the same shape of props as today (now including `species` and `growth`) and renders the one sub-component matching `species`. Each species moves into its own file under a new `components/plants/` directory (`Shrub.tsx`, `Tree.tsx`, `Succulent.tsx`, `Fern.tsx`, `Grass.tsx`, `Vine.tsx`, `Herb.tsx`), each handling all three of its own looks (seed, wilted, continuous-thriving) and sharing one small prop-type definition (`components/plants/types.ts`). This keeps every file small, single-purpose, and independently reviewable, matching this project's existing one-responsibility-per-file convention.

`components/Garden3D.tsx` changes minimally: it already renders one `PlantMesh` per `GardenPlant`; it now also passes `species={plant.species}` and `growth={plant.growth}` alongside the existing `stage`/`color` props. Its grid layout, lighting, ground plane, `OrbitControls`, and click-to-select/detail-card logic are all unchanged.

## 6. Boundaries

- Create: `components/plants/types.ts`, `components/plants/Shrub.tsx`, `components/plants/Tree.tsx`, `components/plants/Succulent.tsx`, `components/plants/Fern.tsx`, `components/plants/Grass.tsx`, `components/plants/Vine.tsx`, `components/plants/Herb.tsx`.
- Modify: `lib/gardenPlants.ts` (add `species`/`growth` to `GardenPlant` and their derivation in `toGardenPlants`), `components/PlantMesh.tsx` (becomes the species dispatcher), `components/Garden3D.tsx` (passes the two new props through).
- No changes to: `lib/plantStage.ts`, `lib/badges.ts`, `lib/stats.ts`, `components/PlantIcon.tsx`, `components/PlantGarden.tsx` (the 2D flat grid, unchanged, still used on `/visit/[token]` and as the WebGL-unsupported fallback), `components/Garden3DLoader.tsx` (no signature change; it already passes `plants: GardenPlant[]` straight through, and `GardenPlant` gaining fields doesn't change that), `app/garden/page.tsx`, `app/visit/[token]/page.tsx`.

## 7. Out of scope (later phases, already agreed)

- Ambient wind sway, particle effects on growth/click (Phase B).
- Real shadow mapping, richer lighting, post-processing bloom/vignette/AO (Phase C).
- A full environment: ground texture/grass, decorative trees, the owner's house, atmosphere (Phase D).
- An owner-facing species picker; species stays deterministic and unconfigurable for now.
- Any change to the 2D flat grid's visual design; it keeps using the existing 5-stage `PlantIcon` SVGs unchanged.

## 8. Testing

- Pure: `toGardenPlants` (`lib/gardenPlants.ts`) gets new test coverage for `species` (same `habitId` always produces the same species across repeated calls; a reasonable spread of different `habitId`s produces more than one species, confirming the hash isn't degenerate) and `growth` (boundary cases: `current = 0` floors to `0.08`; `current = thresholds[2]` gives exactly `1`; `current` beyond `thresholds[2]` still clamps to `1`; values in between scale proportionally; the weekly threshold set is used for weekly-target habits, same pattern as the existing `plantStage` test coverage).
- The 7 new species components and the `PlantMesh` dispatcher have no meaningful automated test coverage, consistent with the rest of this project's Three.js/React Three Fiber code (WebGL doesn't exist in this project's Vitest/jsdom setup). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace each species' seed/wilted/thriving branches for correctness (right primitives, right continuous-vs-stepwise scaling, right color logic), the same rigor already applied to `PlantMesh.tsx` in the first 3D garden increment.
- The `Garden3D.tsx` prop-passing change is a 2-line, mechanical addition; no new test is needed beyond the existing `tsc`/`build` verification already used for that file.
