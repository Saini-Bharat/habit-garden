# Habit Garden: Walkable Garden, W1 Movement (Design Increment)

**Date:** 2026-12-20
**Status:** Approved (design). Builds on `main` (post 4-phase visual overhaul, tip ef63872).

## 1. Summary

This begins a new, larger arc: turning the 3D garden from a look-around diorama into a walkable space where every feature of the app (habit logging, stats, review, habit management, the AI coach, sharing) is reached by walking up to something in the world and interacting with it, not through the existing page navigation. This is explicitly bigger than the entire 4-phase visual overhaul that preceded it, so it is broken into its own sequence of increments: W1 (this one, movement only, no feature interactions yet), W2 (logging habits by walking up to plants), W3 (stats/review/habit-management/coach as walkable in-world structures), W4 (walkable garden visits for sharing). Sign-up and log-in are explicitly excluded from this whole arc and stay as the existing web forms, since there is no garden to walk around in before the owner is authenticated.

W1 adds: a walkable avatar (a small stylized gardener, chosen via mockup), keyboard and on-screen-joystick movement, a third-person camera that follows the avatar while still allowing free look-around, and solid collision with plants, decorative trees, and the house. Nothing functional changes yet: clicking a plant or the house still works exactly as it does today (Phases A-D), unaffected by the new ability to walk.

## 2. The avatar

A new, static, prop-less component (`components/GardenAvatar.tsx`, outside `components/plants/` since it is not a plant species, following the same pattern as `components/GardenHouse.tsx`) renders a small stylized gardener: a rounded body, a round head, a wide-brimmed sun hat, and simple stick arms and legs, matching the mockup the owner picked. Built entirely from Three.js primitives, no external assets, consistent with every other object in this scene.

## 3. Movement and camera

- Keyboard: WASD and arrow keys move the avatar on the ground plane. Movement is normalized (diagonal movement isn't faster than straight movement) and scaled by frame delta time, so speed is consistent regardless of frame rate.
- The avatar rotates to visibly face its current movement direction as it walks; it does not rotate when standing still.
- Camera: confirmed via a build spike that this works correctly with the installed `@react-three/drei` `OrbitControls`, by holding a ref to the controls instance and, every frame the avatar moves, shifting both the camera's position and the controls' orbit target by the exact same delta the avatar just moved. This preserves whatever angle and zoom the owner has already dragged/scrolled to (the camera-to-target offset is mathematically unchanged by an equal shift to both), while keeping the camera's view genuinely anchored to wherever the avatar currently stands, rather than a fixed point in space. Dragging to look around the avatar continues to work exactly as orbiting does today; it now orbits around the avatar instead of a fixed center.
- Mobile/touch: a small on-screen joystick (a new `components/MobileJoystick.tsx`, an HTML overlay positioned over the canvas, shown only on touch-capable devices, detected client-side the same way `Garden3DLoader.tsx` already detects WebGL support) that outputs a direction the avatar moves toward, feeding into the exact same movement logic as the keyboard, not a separate system.

## 4. Collision and boundaries

- The avatar cannot walk through plants, decorative trees, or the house; movement in a direction that would overlap one of these is simply not applied for that frame (the avatar stops at the obstacle's edge, it does not bounce or get pushed).
- The avatar also cannot walk past the edge of the ground (`sceneRadius`, from the full-environment Phase D), keeping it within the yard rather than wandering into the void beyond the visible grass.
- Collision uses simple circle-distance checks (an obstacle position and a radius per obstacle type: smaller for plants, larger for decorative trees, largest for the house), not full mesh collision, consistent with the stylized, non-physically-precise approach already used everywhere else in this scene.

## 5. Boundaries

- Create: `components/GardenAvatar.tsx`, `components/MobileJoystick.tsx`.
- Modify: `components/Garden3D.tsx` (the movement/camera/collision controller, and rendering the avatar).
- No changes to: `components/PlantMesh.tsx`, any file in `components/plants/`, `components/GardenHouse.tsx`, `lib/gardenPlants.ts`, `components/Garden3DLoader.tsx`, `components/PlantGarden.tsx` (the 2D flat grid, unaffected), `app/garden/page.tsx`, `app/visit/[token]/page.tsx`.
- No change to the existing click-to-select behavior on plants or the house; both continue to work exactly as they do today, independent of the new ability to walk. How walking and clicking relate to each other (if at all) is a question for W2, not this increment.
- No new npm dependencies.

## 6. Out of scope (later increments in this same arc, or explicitly never)

- Any interaction triggered by walking up to something (W2 and W3).
- Walkable garden visits for people viewing a shared garden (W4).
- Sign-up/log-in as an in-world interaction; these never move into the 3D world, for the reason given in section 1.
- Full mesh-accurate collision, physics, or jumping; this stays a simple top-down-style movement system.
- Any change to the 2D flat grid's visual design or behavior.

## 7. Testing

- None of the new or modified files have a dedicated unit test, consistent with every other Three.js/React Three Fiber rendering file in this project (WebGL does not exist in this project's Vitest/jsdom setup, and keyboard/touch input handling in this context has no meaningful headless test either). Verification is `tsc --noEmit` + `npm run build` only.
- This increment could not be visually/behaviorally verified live in a browser during design (the Claude-in-Chrome browser extension was not connected in this environment, the same limitation noted throughout this project's 3D work). The camera-follow math was verified by a passing build spike and by hand-tracing the delta-shift logic, but actual movement feel, collision tuning, and whether the follow camera feels right are genuinely unverified until the owner tries it live. This is flagged explicitly, not glossed over, given this increment has materially higher behavioral risk (an interactive control scheme, not a static visual) than anything shipped in the prior 4-phase overhaul.
