# Habit Garden: 3D Garden Phase C, Lighting and Post-Processing (Design Increment)

**Date:** 2026-12-20
**Status:** Approved (design). Builds on `main` (post Phase B, tip 6d27ec1).

## 1. Summary

Phase C of the 4-phase visual overhaul (A: richer plants, done; B: ambient effects, done; C: lighting/shadows/post-processing, this one; D: full environment) replaces the scene's flat, single-light look with real shadow mapping, a warmer two-light setup, and three post-processing effects: bloom, vignette, and ambient occlusion. All three post-processing effects are in scope, per the owner's explicit choice, including ambient occlusion despite it being the heaviest and most tuning-prone of the three.

`@react-three/postprocessing` (a new dependency; everything before this phase used only the three packages installed for the original 3D garden increment) was confirmed compatible with this project's installed versions before writing this spec: its own peer requirements (`react ^19.0.0`, `three >= 0.156.0`, `@react-three/fiber >= 9.7.0`) are satisfied, and its transitive `postprocessing` dependency (`^6.36.0`, resolved to `6.39.6`) requires `three >= 0.168.0 < 0.188.0`, which this project's installed `three@0.187.0` satisfies, just inside the upper bound. `n8ao` (the ambient occlusion implementation used) ships bundled as `@react-three/postprocessing`'s own dependency, not a separate peer install. Confirmed via an actual build spike, not assumed: a full `EffectComposer` with `N8AO`, `Bloom`, and `Vignette` together, plus real shadow mapping with a two-light setup, compiled and built cleanly against the exact installed versions.

## 2. Shadows and lighting

- `Canvas` gains the `shadows` prop, enabling shadow mapping for the whole scene.
- The existing single `directionalLight` becomes the warm "sun": its color shifts from pure white to a warm tone, its intensity increases slightly, and it gains `castShadow` plus shadow-camera bounds sized to comfortably cover the garden's grid (matching the existing ground-plane sizing logic). A second, dimmer, cooler-toned `directionalLight` from roughly the opposite direction acts as a fill light, softening the first light's shadows rather than leaving them pure black. `ambientLight`'s intensity drops slightly from its current value, since the two directional lights plus shadows now carry more of the scene's depth.
- The ground plane gains `receiveShadow`.
- Every plant needs `castShadow` (and, for soft inter-plant shadowing, `receiveShadow`) on its meshes. Rather than editing all 7 species files in `components/plants/` to add these props to every individual `<mesh>` (which would touch files this whole 4-phase overhaul has otherwise kept untouched since Phase A), each plant's existing wrapping group (already holding a `ref` for Phase B's sway) gets one `useEffect` that traverses its own children once after mount and sets `castShadow`/`receiveShadow` on every mesh found. Confirmed via spike: this is a standard, working technique for applying shadow properties to a subtree without annotating every individual JSX element, and keeps this phase's change confined to `components/Garden3D.tsx` alone, exactly like Phase B.

## 3. Post-processing

- An `EffectComposer` (from `@react-three/postprocessing`) is added as the last child inside `Canvas`, after the ground, the plants, and `OrbitControls`.
- **Bloom**: a soft glow on the scene's brightest areas (the sun-lit tops of plants, any bright accent colors like flower buds), tuned to a moderate luminance threshold so it highlights only genuinely bright spots rather than blooming the whole scene.
- **Vignette**: a subtle darkening at the frame's edges, drawing attention toward the garden's center.
- **Ambient occlusion (N8AO)**: soft contact shadows in the crevices between a plant's leaves, branches, and the ground, for real depth instead of flat-lit primitives. `EffectComposer` needs `enableNormalPass` for this to work, confirmed by spike.
- All three effects' exact tuning (thresholds, intensities, radii) is treated as an explicit first pass, like every other visual increment in this project; the owner iterates live after seeing it rendered.

## 4. Boundaries

- Modify: `components/Garden3D.tsx` only.
- Modify: `package.json` / `package-lock.json` (the new `@react-three/postprocessing` dependency, already installed and verified).
- No changes to: `components/PlantMesh.tsx`, any file in `components/plants/`, `lib/gardenPlants.ts`, `components/Garden3DLoader.tsx`, `components/PlantGarden.tsx` (the 2D flat grid, which has no shadows/lighting/post-processing concept and is unaffected), `app/garden/page.tsx`, `app/visit/[token]/page.tsx`.

## 5. Out of scope (later, already agreed)

- A full environment: ground texture/grass, decorative trees, the owner's house, atmosphere (Phase D).
- Any further post-processing effects beyond bloom, vignette, and ambient occlusion (e.g. depth of field, chromatic aberration, film grain).
- Shadow/lighting/post-processing changes to the 2D flat grid; it has no equivalent concept and stays as-is.

## 6. Testing

- `components/Garden3D.tsx` has no dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project (WebGL does not exist in this project's Vitest/jsdom setup). Verification is `tsc --noEmit` + `npm run build` only; task review must hand-trace the two-light setup, the shadow-casting `useEffect`/traverse logic, and the `EffectComposer`'s children/props for correctness, the same rigor already applied to every 3D component in this project so far.
- No change to any pure, testable file, so no new test files are expected in this increment.
