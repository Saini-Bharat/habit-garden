# Habit Garden: Read-Only Garden Visits (Design Increment)

**Date:** 2026-12-18
**Status:** Approved (design). Builds on `main`.

## 1. Summary

A shareable link that lets anyone view a snapshot of a user's garden (the
same plant visualization already built) without an account. The owner
turns sharing on from their own `/garden` page, gets a link, and can turn
it off or issue a fresh one (invalidating the old link) at any time. This
is the third and final increment in this sequence (visual garden,
shareable cards, garden visits).

## 2. Scope decisions (from the owner)

- The visitor sees all of the owner's active habits; there is no
  per-habit visibility toggle in this version.
- The visitor sees the same streak numbers the owner's own `/garden` page
  shows ("12 days going"), not a numbers-stripped version.
- The share token is stored as a plain lookup value (like a Notion share
  slug), not hashed. This means the owner can view and re-copy their
  current link at any time from the Garden page, at the cost that a
  database compromise would expose every active share link directly. This
  is an explicit, informed tradeoff: a leaked garden link only shows
  habit names and streaks the owner already chose to make shareable, a
  meaningfully lower-stakes leak than a password-reset token (which
  proves identity for an account-takeover-adjacent action and is hashed
  for exactly that reason).

## 3. Data model

A new field on the existing, flexible (`strict: false`) `User` schema in
`lib/users.ts`: `gardenShareToken: string | null` (`null` when sharing is
off). A unique, sparse index on this field (`lib/users.ts`'s `UserSchema`
already has the same pattern for `email`), both for lookup performance and
as cheap insurance against a token collision, astronomically unlikely as
one already is given the token's entropy.

The token itself reuses `lib/tokens.ts`'s existing `generateToken()` (32
random bytes, base64url), the same high-entropy generator already used
for password reset and email verification, imported directly rather than
re-implemented. `lib/tokens.ts`'s `hashToken()` and its `Token`
collection/`consumeToken()` single-use flow are NOT used here: those solve
a different problem (one-time proof for a sensitive action), and this
token is a long-lived, repeatedly-valid, plainly-stored lookup key by the
decision in section 2.

## 4. Data layer and actions

`lib/users.ts` gains:
- `getGardenShareToken(userId): Promise<string | null>`
- `enableGardenShare(userId): Promise<string>`: idempotent. Returns the
  existing token if sharing is already on, rather than silently rotating
  it (which would break a link the owner already shared with someone).
- `disableGardenShare(userId): Promise<void>`
- `regenerateGardenShare(userId): Promise<string>`: always issues a fresh
  token, invalidating the old one for anyone who had it.
- `getUserByGardenShareToken(token): Promise<{ id: string; name?: string } | null>`:
  the public lookup. Returns `null` for any non-matching token, with no
  distinction between "malformed," "never existed," or "was valid once
  and since disabled" (never reveal partial-match information to an
  unauthenticated caller).

`actions/gardenShare.ts` (new): three thin, auth-gated server actions
(`enableGardenShareAction`, `disableGardenShareAction`,
`regenerateGardenShareAction`), following the exact `requireUser()`-then-
throw pattern already used by every other server action file in this
codebase.

## 5. A motivated refactor: shared plant-grid component

The plant-card grid currently lives inline inside `app/garden/page.tsx`.
Both the owner's own garden page and the new public visit page need to
render the exact same grid from a `HabitStat[]`, so it is extracted,
unchanged, into `components/PlantGarden.tsx`. This is a behavior-
preserving refactor in the same spirit as the `PlantIcon` extraction from
the visual garden increment: `app/garden/page.tsx`'s rendered grid output
must be identical before and after, which its task review must explicitly
verify. The empty-state message (shown when there are no habits) stays
in each page individually rather than moving into the shared component,
since the owner's and visitor's appropriate empty-state copy differ (the
owner's message links to `/habits` to add a first habit; a visitor has no
such page to link to).

## 6. UI

- `components/GardenShareControl.tsx` (new client component), mounted on
  `app/garden/page.tsx`: shows a single "Share my garden" button when
  sharing is off; once on, shows the current link (with a copy-to-
  clipboard button), a "Get a new link" action, and a "Turn off sharing"
  action.
- `app/visit/[token]/page.tsx` (new, public, no auth check): looks up the
  owner by token via `getUserByGardenShareToken`; calls Next's `notFound()`
  for any invalid token (a plain 404, not a redirect to login, and with no
  distinction from any other reason the token might not resolve, per
  section 4). If found, renders the owner's name as a header, the same
  `PlantGarden` grid the owner sees, and a closing line ("Grown with
  Habit Garden. Make your own.") linking to `/signup`, the one deliberate
  growth-loop touch in this increment. No navigation to any of the
  owner's other pages (Today, Stats, Habits, Review): those are
  auth-gated anyway, so a visitor clicking through would just be bounced
  to `/login`, which is not an experience worth offering someone who
  never asked to sign in.

## 7. A required infrastructure change

`middleware.ts`'s matcher currently protects every route by default,
except an explicit allowlist (`login`, `signup`, `forgot`, `reset`,
`verify`, static assets, `api/auth`). `visit` must be added to that
allowlist, or every anonymous visitor gets redirected to `/login` before
ever reaching the shared garden, silently breaking the entire feature.
Confirmed safe to add in the same style as the existing entries: no
current or planned route in this app is prefixed by the literal string
"visit" (the matcher's negative-lookahead entries are bare prefix
matches, a pre-existing characteristic of every entry already there, not
something newly introduced by this change).

Also confirmed by an actual spike during this design pass, since this app
has no prior example of a dynamic `[param]` route to copy from: a Server
Component page under a bracketed folder (`app/visit/[token]/page.tsx`)
receives `params` as a `Promise<{ token: string }>` in this Next.js
version, awaited inside the component, not a plain synchronous object.

## 8. Security notes

- The `token` path segment is always a plain string by the time it
  reaches application code (Next.js's router guarantees this for a
  dynamic segment), so passing it directly into
  `User.findOne({ gardenShareToken: token })` carries no NoSQL-injection
  risk the way an unsanitized JSON request body might (a client cannot
  smuggle a Mongo query operator through a URL path segment).
- No rate-limiting on the public `/visit/[token]` route in this
  increment. The token has 256 bits of entropy, making brute-force
  guessing infeasible; this mirrors the same deferral already accepted
  elsewhere in this app (the AI endpoints), not a new or different risk
  posture.

## 9. Boundaries

- Create: `actions/gardenShare.ts`, `components/PlantGarden.tsx`,
  `components/GardenShareControl.tsx`, `app/visit/[token]/page.tsx`.
- Modify: `lib/users.ts` (data layer additions), `app/garden/page.tsx`
  (swap in `PlantGarden`, add `GardenShareControl`), `middleware.ts` (the
  allowlist addition).
- No changes to `lib/stats.ts`, `lib/plantStage.ts`, `lib/badges.ts`,
  `components/PlantIcon.tsx`, `lib/tokens.ts`, or any other previously-
  built logic.

## 10. Testing

- Data layer (`lib/users.test.ts`): `enableGardenShare` is idempotent
  (calling it twice returns the same token); `regenerateGardenShare`
  always returns a different token and persists it; `disableGardenShare`
  clears the token; `getUserByGardenShareToken` finds the right user for
  a valid token and returns `null` for an unknown one.
- `PlantGarden`, `GardenShareControl`, and `app/visit/[token]/page.tsx`
  are presentational or browser-runtime behaviors with no logic of their
  own beyond what is already tested in `lib/`; verified by `tsc` +
  `build`, matching this project's established pattern. The `PlantGarden`
  extraction's task review must explicitly confirm the rendered output
  for `app/garden/page.tsx` is unchanged, the same rigor already applied
  to the `PlantIcon` extraction.
- Live verification (does a real share link actually work end to end in
  a browser, does disabling it actually 404) deferred to the owner,
  matching this project's established pattern for anything requiring a
  real browser session.
