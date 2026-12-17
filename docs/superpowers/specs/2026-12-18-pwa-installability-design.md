# Habit Garden: PWA Installability (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

Make the app installable to a home screen ("add to home screen" / desktop
install prompt) and give it a minimal offline-tolerant shell: a small,
hand-written service worker caches static assets and shows a plain offline
page instead of the browser's default error page when a navigation fails
with no network and nothing cached.

Push notification reminders are explicitly out of scope for this increment.
They need new infrastructure this app has never had (a subscription data
model, VAPID keys, and the app's first-ever scheduled/cron job) and are
deferred to their own future increment with its own design pass.

## 2. Current state

Confirmed by inspection before writing this spec: there is no `public/`
directory, no manifest, no service worker, and no custom icon beyond
Next.js's own default `app/favicon.ico`. This increment is entirely
greenfield.

## 3. Manifest and icon

- `app/manifest.ts`, using Next.js's built-in file convention (a function
  returning `MetadataRoute.Manifest`; Next serves it automatically, no
  manual `<link rel="manifest">` tag needed). Fields: `name`, `short_name`,
  `description` (reusing the existing copy from `app/layout.tsx`'s
  `metadata` export), `start_url: "/"`, `display: "standalone"`,
  `background_color` and `theme_color` pulled from the app's existing
  `--surface` and `--green` CSS custom properties' light-mode hex values
  (`app/globals.css`), and one `icons` entry.
- `app/icon.tsx`, using `ImageResponse` imported from `"next/og"` (NOT
  `"next/server"`, which re-exports a deprecated stub that throws at
  runtime in this Next.js version). Renders a 512x512 sprout motif, reusing
  the same SVG-path style and green palette already used for the 7-day
  streak badge icon in `components/BadgeRow.tsx`, so the installed app's
  icon visually matches the in-app badge the user already recognizes.
  Confirmed by an actual build during this design pass (not assumed): Next
  serves this file at the literal route `/icon`, with its `image/png`
  content type set via response metadata rather than a file extension in
  the URL, so the manifest's icon `src` is exactly `/icon`.
- One real, correctly-declared icon size (512x512) is sufficient for
  functional installability. Chasing pixel-perfect 192x192 and maskable
  variants through Next's single-icon file convention is a fragile
  multi-file dance not worth it for a v1; flagged as a possible later
  polish pass, not required now.

## 4. Offline shell

- `public/sw.js`, hand-written (no third-party PWA/Workbox library,
  consistent with this project's pattern of hand-building its own seams
  rather than pulling in a framework for something this small).
  - On `install`: precache a small, fixed list of static assets (the
    offline fallback page, the generated icon, the app's CSS bundle is
    not precached here since its build-hashed filename changes on every
    deploy and the service worker would need a build-time manifest to
    track it correctly, which is unnecessary complexity for this v1; the
    offline fallback page itself is plain, unstyled HTML, so it does not
    depend on the CSS bundle being cached).
  - On `fetch` for a navigation request (`event.request.mode ===
    "navigate"`): try the network first; if it rejects (genuinely
    offline), respond with the cached offline fallback page.
  - On `fetch` for same-origin static assets (the icon): cache-first,
    falling back to network.
  - Does not intercept or cache any data-fetching request (no page's
    server-rendered HTML beyond the navigation fallback above, no API
    routes). This app's pages are server components reading live MongoDB
    data on every request; there is no meaningful way to serve a stale
    cached copy of "today's habits" that would not also need its own
    staleness-indication UI, which is out of scope. The only goal here is
    replacing the browser's default ugly error page with the app's own
    plain offline page when the network is down.
- `public/offline.html`: a minimal, static (no React, no build step) HTML
  page in the app's voice ("You're offline. Habit Garden needs a
  connection to load your habits. Try again when you're back online."),
  styled with a small inline `<style>` block (not the app's main CSS
  bundle, per the precaching note above) using the same font stack and
  color palette so it does not look jarringly different from the real app.
- `components/ServiceWorkerRegister.tsx`: a client component, mirroring the
  existing `TimezoneSync` pattern already mounted in `app/layout.tsx`, that
  registers `/sw.js` on mount via `navigator.serviceWorker.register`,
  guarded by a `"serviceWorker" in navigator` feature check (older/unusual
  browsers without support simply get no service worker, no error).

## 5. Explicitly out of scope

- Push notification reminders (own future increment: subscription data
  model, VAPID keys, the app's first scheduled/cron job, opt-in UX).
- A custom "Install this app" button using the `beforeinstallprompt` event.
  The browser/OS's native install affordance (address bar icon on
  Chrome/Edge desktop, the share-sheet "Add to Home Screen" on iOS Safari,
  which does not fire `beforeinstallprompt` at all) is used instead;
  simpler, and works identically across platforms without extra
  client-side state.
- Genuine offline data access. Every page is server-rendered from live
  data; there is no "view your habits with no network" feature here, only
  a friendlier fallback than the browser's default error page.
- Additional icon sizes/maskable variants beyond the one 512x512 icon.
- Any change to `app/layout.tsx`'s existing `metadata` export beyond
  reading its copy for the manifest; no restructuring of that file's
  content.

## 6. Testing

Manifests, generated icons, and service workers are browser-runtime
behaviors with no meaningful way to unit-test in this project's existing
Vitest setup (consistent with how UI-only tasks have been handled
throughout this project). Verified by `tsc` + `build` (confirming the
manifest/icon routes exist in the build output, as already spiked during
this design pass) plus live, manual verification by the owner: an actual
Lighthouse PWA audit and/or installing the deployed app on a phone, both
deferred to the owner per the project's established pattern for anything
requiring a real browser/device.

## 7. Boundaries

- Create: `app/manifest.ts`, `app/icon.tsx`, `public/sw.js`,
  `public/offline.html`, `components/ServiceWorkerRegister.tsx`.
- Modify: `app/layout.tsx` (mount the new registration component, alongside
  the existing `TimezoneSync`).
- No changes to any existing page, any data-layer file, or any other
  previously-built component.
