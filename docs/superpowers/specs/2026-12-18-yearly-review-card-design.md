# Habit Garden: Yearly Review Share Card (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

A downloadable image summarizing the current calendar year (total days
logged, longest streak, top habit), generated on demand from the Review
page, for the user to share themselves (download the file, use their
phone's native share sheet, etc). This is the second of three related
increments in this sequence (visual garden, shareable cards, read-only
garden visits), scoped down from the original idea to just this one card;
a per-badge card is a deferred fast-follow using the same technique once
this is proven, and the shareable *link* (garden visits) is the next,
separate increment.

## 2. Access model (a deliberate scope boundary)

The generated image stays behind login. There is no new unauthenticated
endpoint in this increment: the user views or downloads the card while
signed in, then shares the downloaded file themselves. This keeps the
"who can see what without logging in" design question entirely for the
next increment (read-only garden visits), which already owns that
problem; building a public image URL here would mean designing authless
access twice.

Confirmed before writing this spec, by an actual build-and-request spike
(not assumed): this app's global `middleware.ts` matcher protects every
route except the explicit allowlist (`login`, `signup`, `forgot`, `reset`,
`verify`, static assets, `api/auth`), so a new route under `app/review/`
is already redirected to `/login` for an unauthenticated request before
it ever reaches application code. The route handler itself still calls
`ownerUserId()` explicitly, matching the defense-in-depth pattern already
used by every page and server action in this codebase (none of them rely
on middleware alone).

## 3. Technical approach

A Next.js Route Handler, `app/review/card/route.tsx`, with a `GET`
function that returns `new ImageResponse(...)` directly (imported from
`"next/og"`, the same import this codebase already corrected once before
for `app/icon.tsx`; `next/server`'s re-export is a deprecated stub that
throws). Confirmed by an actual build during this design pass: a Route
Handler file can use the `.tsx` extension and return an `ImageResponse`
directly from its `GET` export, producing a real image response at a
normal, requestable URL (distinct from the static `icon.tsx`/
`opengraph-image.tsx` file conventions, which are metadata-oriented and
don't fit an authenticated, session-dependent, on-demand image the way a
plain Route Handler does).

- Reads the same data the Review page already reads: `habitStats(userId,
  today)` then `buildYearlyReview(stats, year)`. Zero new database
  queries, zero new pure logic; this increment is purely a new
  presentation of data the Review increment already assembled.
- Renders a 1200x630 image (the standard social-card aspect ratio) in the
  app's existing palette: year, total days logged, longest streak (with
  its own unit, matching the Review page's existing "day"/"days"/
  "week"/"weeks" handling, never a raw cross-unit number), and the top
  habit's emoji and name.
- An unauthenticated `GET` (if middleware is ever bypassed, e.g. in a
  future test harness) returns a plain `401` response rather than
  attempting to redirect an image-shaped request.

## 4. UI

A single link on `app/review/page.tsx`, near the existing nav, pointing to
`/review/card` with a `download` attribute (same-origin downloads with a
suggested filename work reliably across current browsers via this
attribute, no server-side `Content-Disposition` header needed). No new
page, no new component beyond this one link.

## 5. Boundaries

- Create: `app/review/card/route.tsx`.
- Modify: `app/review/page.tsx` (one new link only).
- No changes to `lib/stats.ts`, `lib/yearlyReview.ts`, or any other
  previously-built logic.

## 6. Out of scope (later, flagged)

- A per-badge share card (deferred fast-follow, same technique).
- Any public, unauthenticated access to the card image (the next
  increment, read-only garden visits, owns this question).
- Native OS share-sheet integration (`navigator.share`). A plain
  `download` link is the simplest, most broadly compatible mechanism for
  v1; once the file is downloaded, the user's own OS share flow takes
  over, which needs no code from this app at all.
- Custom fonts in the generated image (plain system font stack, matching
  how `app/icon.tsx` was already built without a custom font).

## 7. Testing

`app/review/card/route.tsx` is a thin composition of two already-tested
functions (`habitStats`, `buildYearlyReview`) and a rendering call with no
logic of its own; verified by `tsc` + `build` (confirming the route
appears in the build output, as already spiked during this design pass)
plus live manual verification by the owner (actually downloading the
image and opening it), matching this project's established pattern for
UI/image-generation tasks that have no meaningful unit-test surface.
