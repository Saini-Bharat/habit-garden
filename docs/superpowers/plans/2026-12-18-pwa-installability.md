# PWA Installability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the app installable (add to home screen / desktop install
prompt) with a minimal offline-tolerant shell.

**Architecture:** Two Next.js file-convention routes (`app/manifest.ts`,
`app/icon.tsx`) make the app installable with no manual `<link>` tags. A
hand-written service worker and a plain static offline page replace the
browser's default error page when a navigation fails offline. A small
client component, mirroring the existing `TimezoneSync` pattern, registers
the service worker.

**Tech Stack:** Next.js App Router file conventions, `next/og`'s
`ImageResponse`, a hand-written service worker (no third-party PWA
library), plain static HTML (no React) for the offline fallback page.

## Global Constraints

- No em-dashes anywhere: code, comments, commit messages, docs.
- No AI/Claude/Anthropic branding or attribution anywhere.
- `ImageResponse` must be imported from `"next/og"`, never `"next/server"`
  (that re-export is a deprecated stub that throws at runtime in this
  Next.js version).
- The service worker must not intercept or cache any data-fetching
  request. It only precaches the offline fallback page and the generated
  icon, and only overrides navigation requests that fail with no network.
  Every other request (API routes, page HTML from server components) is
  left to the network, unmodified.
- No third-party PWA/Workbox dependency. The service worker is hand-written
  and kept small.
- No changes to `app/layout.tsx`'s existing `metadata` export's content;
  only add the new component mount alongside the existing `TimezoneSync`.

---

### Task I1: Manifest and icon

**Files:**
- Create: `app/manifest.ts`, `app/icon.tsx`

**Interfaces:** none (both are Next.js file-convention routes with no
exports consumed by other application code; Next.js itself discovers and
serves them automatically).

- [ ] **Step 1: Create the manifest**

Create `app/manifest.ts`:

```ts
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Habit Garden",
    short_name: "Habit Garden",
    description: "A little garden for the habits you are growing.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf6ec",
    theme_color: "#4f6e39",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
```

- [ ] **Step 2: Create the icon**

Create `app/icon.tsx`:

```tsx
import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#fbf6ec",
        }}
      >
        <svg width="320" height="320" viewBox="0 0 24 24" fill="none">
          <path d="M12 21v-9" stroke="#4f6e39" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 12c-1-4-4-5-7-5 0 4 2 7 7 7" fill="#9bb87d" stroke="#4f6e39" strokeWidth="1.2" />
          <path d="M12 12c1-3 3-4 6-4 0 3-1 6-6 6" fill="#9bb87d" stroke="#4f6e39" strokeWidth="1.2" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit && npm run build`
Expected: both clean. In the build output's route table, confirm both
`/manifest.webmanifest` and `/icon` are listed as static routes (`○`),
alongside every existing route. (This exact combination, `ImageResponse`
imported from `next/og` with a static 512x512 size and no dynamic params,
was already spiked and confirmed to build and serve at `/icon` during this
feature's design pass, so this should build cleanly on the first attempt.)

- [ ] **Step 4: Commit**

```bash
git add app/manifest.ts app/icon.tsx
git commit -m "feat: add the web app manifest and a generated app icon"
```

---

### Task I2: Offline shell and service worker registration

**Files:**
- Create: `public/sw.js`, `public/offline.html`,
  `components/ServiceWorkerRegister.tsx`
- Modify: `app/layout.tsx`

**Interfaces:**
- Produces: `ServiceWorkerRegister` (a client component with no props,
  mounted once in the root layout, mirroring the existing `TimezoneSync`
  component already mounted there).

- [ ] **Step 1: Create the offline fallback page**

Create `public/offline.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Habit Garden</title>
<style>
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fbf6ec;
    color: #2a2620;
    font-family: Georgia, serif;
    text-align: center;
    padding: 2rem;
  }
  .card {
    max-width: 28rem;
  }
  h1 {
    font-size: 1.75rem;
    margin-bottom: 0.5rem;
  }
  p {
    font-family: Arial, Helvetica, sans-serif;
    color: #5c5648;
  }
</style>
</head>
<body>
  <div class="card">
    <h1>You're offline</h1>
    <p>Habit Garden needs a connection to load your habits. Try again when you're back online.</p>
  </div>
</body>
</html>
```

- [ ] **Step 2: Create the service worker**

Create `public/sw.js`:

```js
const CACHE_NAME = "habit-garden-v1";
const PRECACHE_URLS = ["/offline.html", "/icon"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline.html"))
    );
    return;
  }

  const url = new URL(request.url);
  if (request.method === "GET" && url.origin === self.location.origin && PRECACHE_URLS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request))
    );
  }
});
```

- [ ] **Step 3: Create the registration component**

Create `components/ServiceWorkerRegister.tsx`:

```tsx
"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
```

- [ ] **Step 4: Mount the registration component**

In `app/layout.tsx`, add the import and mount it alongside the existing
`TimezoneSync`:

```tsx
import { TimezoneSync } from "@/components/TimezoneSync";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
```

and in the body:

```tsx
      <body className="min-h-full flex flex-col">
        <TimezoneSync />
        <ServiceWorkerRegister />
        {children}
      </body>
```

- [ ] **Step 5: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all green. `npm test` passes every file (none of these new files
have a dedicated test, consistent with this project's established pattern
for browser-runtime-only code); `tsc` reports no errors; `next build`
compiles and generates every route successfully, with `/manifest.webmanifest`
and `/icon` present in the route table (from Task I1) and
`public/sw.js`/`public/offline.html` served as static files (Next.js serves
everything under `public/` verbatim at the site root, so no route-table
entry is expected for them; confirm instead that `npm run build` does not
report any error related to either file, and that both files exist in
`public/` and are readable).

- [ ] **Step 6: Commit**

```bash
git add public/sw.js public/offline.html components/ServiceWorkerRegister.tsx app/layout.tsx
git commit -m "feat: add an offline fallback shell via a service worker"
```

---

## Self-Review Notes

- Spec coverage: Task I1 covers spec section 3 (manifest and icon) in full,
  including the verified `next/og` import path and the verified `/icon`
  route. Task I2 covers spec section 4 (offline shell) in full.
- No placeholders: every step has complete, runnable code.
- Type consistency: `app/icon.tsx`'s `size` export (`{ width: 512, height:
  512 }`) matches the `sizes: "512x512"` string used in `app/manifest.ts`'s
  `icons` entry (Task I1); `public/sw.js`'s `PRECACHE_URLS` list (`Task
  I2`) includes `/icon`, the exact route Task I1 produces, so the
  precache step has a real URL to fetch.
- Both out-of-scope boundaries from the spec (no push notifications, no
  custom install-prompt button) have no corresponding task in this plan,
  confirming they were not accidentally included.
