# Habit Garden: 3D Garden (Design Increment)

**Date:** 2026-12-19
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Replace the flat plant-icon grid on the owner's `/garden` page with a real,
interactive 3D scene: drag to orbit, scroll/pinch to zoom, click a plant to
see its details. This is the largest single increment in this project so
far, both in scope and in the fact that it introduces this app's first
genuinely heavy client-side dependency. Explored with the owner via the
visual brainstorming companion before this spec was written; three
navigation-shell directions and three "levels of wow" were shown as live
mockups, and the owner chose the biggest option (real WebGL 3D,
fully interactive) over two smaller alternatives (CSS-only dimensional
paper effects, a static hand-illustrated isometric scene).

## 2. Scope (decided by the owner)

- The 3D scene replaces the flat grid on the owner's own, authenticated
  `/garden` page only. The public, unauthenticated share page
  (`/visit/[token]`) keeps the existing flat `PlantGarden` render, so it
  stays fast and lightweight for anonymous visitors who may bounce quickly.
  Extending 3D there is an explicit future option, not part of this
  increment.
- Fully interactive: drag-to-orbit, scroll/pinch-to-zoom, and click-to-select
  a plant for a detail card. Not merely an ambient, auto-rotating backdrop.

## 3. Stack

`three` (the WebGL engine), `@react-three/fiber` (the idiomatic React
renderer for it), `@react-three/drei` (helper components, specifically
`OrbitControls`). This is the first genuinely heavy client-side dependency
this project has added; every prior dependency (Resend, NextAuth, Mongoose,
the Anthropic SDK) has been a thin, necessary backend seam. Confirmed
compatible with this project's installed React 19.3.1 before adding
(`@react-three/fiber@9.8.2` requires `react >=19 <19.4`; `@react-three/drei@10.7.9`
requires `react ^19` and `@react-three/fiber ^9.0.0`).

Verified by an actual spike during this design pass, not assumed: a minimal
real scene (a ground plane, a clickable cone, `OrbitControls`) was built,
installed, and run through a full `next build`, confirming the exact JSX
API (`<Canvas>`, `<mesh>`, `<coneGeometry>`, `<meshStandardMaterial>`,
`<ambientLight>`, `<directionalLight>`, `<OrbitControls>`, `onClick` on a
mesh) compiles correctly against the exact installed versions.

## 4. A required Next.js pattern, also verified by spike

`next/dynamic` with `ssr: false` cannot be called directly inside a Server
Component in this Next.js version; it throws a build error ("`ssr: false`
is not allowed with `next/dynamic` in Server Components"). Confirmed by
triggering the error directly, then confirming the fix: the `ssr: false`
dynamic import must live inside a Client Component wrapper, which the
Server Component page then renders normally. Also confirmed by spike: a
Server Component can pass another Server Component's JSX as a prop into
that Client Component wrapper (e.g. `<Loader fallback={<ServerFallback />} />`),
which is how the WebGL-unavailable fallback (section 7) stays server-rendered
even in the fallback path.

## 5. Data flow and the privacy invariant this must preserve

`components/PlantGarden.tsx` (built in the garden-visits increment) is
deliberately a Server Component because it is rendered on the public visit
page with the owner's full `HabitStat[]` as a prop, including
`completedKeys` (the owner's entire per-day completion history); only the
rendered HTML reaches an anonymous visitor's browser, never the raw data.
The 3D scene is necessarily a Client Component (WebGL requires a browser
canvas), so it must never receive that same full `HabitStat[]`.

A new pure function, `lib/gardenPlants.ts`'s `toGardenPlants`, derives a
minimal, privacy-safe view-model per habit: name, emoji, color, computed
`PlantStage`, current streak, and unit. No `completedKeys`, no raw log
history, nothing beyond what the flat 2D grid already displays as text.
This is the only data the 3D scene (or any future client-side consumer)
ever receives. `PlantGarden.tsx` itself is refactored to use this same
function (a motivated, behavior-preserving refactor, DRYing up the
per-habit threshold/stage computation that currently lives inline in it),
so both the 2D fallback and the 3D scene derive their display data from
one shared, already-tested source.

## 6. The 3D scene

- A ground plane (a flat circle, matching the app's paper/surface tone)
  with one procedurally-built plant per habit arranged in a grid.
- Each plant's geometry is built from simple Three.js primitives (cones,
  cylinders, spheres), one composition per `PlantStage`, deliberately
  mirroring the silhouette the existing flat `PlantIcon` SVGs already use
  for the same five stages (a bare mound for `seed`, a drooping bent stem
  for `wilted`, a short stem with two small leaves for `sprout`, a taller
  stem with fuller leaves for `leaf`, the tallest stem topped with a
  flower-like cluster of spheres for `flower`). No external 3D model files
  are sourced or created; every shape is hand-built directly in code, the
  same way every icon in this app has been built so far.
- Thriving stages (`sprout`, `leaf`, `flower`) are colored with the habit's
  own color (falling back to the app's green when unset, the same fallback
  already used everywhere else). Dormant stages (`seed`, `wilted`) use a
  single muted, neutral tone instead of the habit's color, mirroring the
  flat grid's existing "thriving vs dormant" grayscale treatment.
- Ambient + directional lighting gives the procedural shapes real shading
  and depth.
- `OrbitControls` provides drag-to-orbit and scroll/pinch-to-zoom, with
  sensible distance and polar-angle limits so a user cannot flip the
  camera upside down or end up below the ground plane.
- Clicking a plant (react-three-fiber's built-in pointer-event handling on
  a mesh, which performs the raycasting internally; no manual raycasting
  code is needed) selects it, showing a small detail card, styled with the
  app's existing card classes, with the habit's name, emoji, current
  streak, and stage. This is a plain HTML overlay positioned over the
  canvas, not a 3D-anchored in-scene label, so it reads exactly like every
  other card in the app rather than looking like part of the 3D scene.
- Plants are static otherwise: no idle swaying or breathing animation.
  That is a reasonable future polish, explicitly deferred, not part of
  this increment (section 9).

## 7. Loading and fallback

- The scene is code-split and lazy-loaded (`next/dynamic`, `ssr: false`,
  per the pattern confirmed in section 4), so its weight is only
  downloaded by someone who actually visits `/garden`, never bundled into
  any other page.
- A small Client Component wrapper (`components/Garden3DLoader.tsx`)
  feature-detects WebGL on mount (attempting to create a `webgl`/`webgl2`
  canvas context) and renders either the dynamically-imported 3D scene or
  the existing flat `PlantGarden` grid, passed in as a prop from the
  Server Component page per the pattern in section 4. This covers old
  browsers and unusual embedded webviews without a WebGL-capable canvas,
  degrading to the already-shipped, already-working 2D experience rather
  than a blank or broken canvas.
- The owner's Garden page shows nothing new when there are no habits at
  all; the existing plain-language empty state is untouched, and the 3D
  scene (and its WebGL check) is only rendered when there is at least one
  habit to show.

## 8. Boundaries

- Create: `lib/gardenPlants.ts`, `components/PlantMesh.tsx`,
  `components/Garden3D.tsx`, `components/Garden3DLoader.tsx`.
- Modify: `components/PlantGarden.tsx` (the motivated refactor),
  `app/garden/page.tsx` (swap in the loader), `package.json` /
  `package-lock.json` (the three new runtime dependencies, plus
  `@types/three` as a dev dependency, matching this project's existing
  convention of keeping type-only packages in `devDependencies`).
- No changes to `app/visit/[token]/page.tsx`, `lib/stats.ts`,
  `lib/plantStage.ts`, `lib/badges.ts`, or any other previously-built
  logic. `components/PlantIcon.tsx` (the flat SVG icons) is untouched;
  the 3D scene does not reuse it, since it needs genuinely 3D geometry,
  not a 2D icon rendered in a 3D scene.

## 9. Out of scope (later, flagged)

- Extending the 3D scene to the public `/visit/[token]` page.
- Idle animation (swaying, breathing) on the plants.
- A circular "garden bed" arrangement instead of a grid.
- Any texture/lighting polish beyond "looks reasonable and dimensional" on
  the first pass; this is explicitly a first version expected to need
  owner iteration after actually seeing it live, consistent with how
  every other visual/UI task in this project has been handled (built,
  verified by `tsc` + `build`, then judged live by the owner).

## 10. Testing

- Pure: `toGardenPlants` (`lib/gardenPlants.ts`), covering the same stage
  boundaries and weekly-vs-scheduled threshold selection already tested
  for `plantStage` itself, plus confirming the returned shape never
  includes `completedKeys` or any other field beyond the documented
  minimal view-model.
- `components/PlantMesh.tsx`, `components/Garden3D.tsx`, and
  `components/Garden3DLoader.tsx` are browser-runtime WebGL rendering code
  with no meaningful way to unit-test in this project's Vitest/jsdom
  setup (a WebGL context does not exist in that environment), consistent
  with this project's established pattern for browser-only code.
  Verified by `tsc` + `build` only. Because there is no automated test
  that could catch a visual mistake here, task review for these files
  must hand-trace the actual Three.js/React Three Fiber code for
  correctness (right primitives, right props, right component
  composition) rather than only confirming the diff matches the plan's
  text, and live visual verification (does it actually look right, does
  orbiting/zooming/clicking actually feel right) is deferred to the owner,
  the same as every other UI task in this project.
- The refactor of `components/PlantGarden.tsx` must be confirmed
  behavior-preserving for the 2D fallback path, with the same rigor
  already applied to this exact component's extraction in the visual
  garden increment.
