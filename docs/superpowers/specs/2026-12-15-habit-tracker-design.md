# Habit Garden: Design Spec

**Date:** 2026-12-15
**Status:** Approved (design), pending implementation plan
**Working name:** habit-garden

## 1. Summary

A personal, publicly-deployed web app for tracking hobbies and habits (German on
Duolingo, NeetCode problems, flute practice, and so on). The owner defines their
habits, marks them done each day, and watches streaks build on a combined
today/calendar/heatmap view. Built single-user for now, with a data model and
auth path that open to multiple users later with minimal change.

## 2. Goals and non-goals

### Goals
- Define habits of two kinds: a simple daily checkbox, or a quantity with an
  optional daily goal (for example "20 min flute", "3 NeetCode problems").
- Mark a habit done for the current day in one tap (or set its quantity).
- See a rich home view: today's habits, a month calendar, and a per-habit
  heatmap strip with current streak counts.
- Backfill or edit any past day (honest streaks need this).
- A stats dashboard: totals, completion percentage, current and best streaks.
- Deploy publicly on Vercel from a public GitHub repo, with access gated to the
  owner.

### Non-goals (v1)
- Rest days / streak freeze (scheduled off-days that do not break a streak).
- Reminders or notifications (email or push).
- Open public sign-up (multiple real users).

These are explicitly deferred to later phases, not dropped.

## 3. Users and access

Single-user for v1. The data model carries a `userId` on every domain document
from day one, so enabling multi-user later is a configuration change, not a
rewrite.

Access is gated by Google sign-in (Auth.js / NextAuth, Google provider). A
sign-in callback checks the authenticated email against an `ALLOWED_EMAILS`
allow-list env var. Opening the app to the public later means removing (or
widening) that allow-list check.

## 4. Stack

- **Next.js (App Router) + TypeScript** on **Vercel**.
- **Tailwind CSS** for styling.
- **MongoDB Atlas (free M0) + Mongoose** for data.
- **Auth.js (NextAuth)** with the Google provider and the MongoDB adapter for
  session/user persistence.
- **Server Actions** for mutations; **Server Components** for reads, keeping the
  API surface small.

## 5. Data model

Auth.js owns its own collections (`users`, `accounts`, `sessions`,
`verification_tokens`) via the MongoDB adapter. The domain collections below
reference the authenticated user by `userId`.

### Habit
| Field | Type | Notes |
| --- | --- | --- |
| `userId` | ObjectId | Owner. Present from day one for multi-user. |
| `name` | string | For example "German on Duolingo". |
| `emoji` | string? | Optional icon. |
| `color` | string? | Accent color for the heatmap. |
| `type` | `"checkbox"` \| `"quantity"` | Chosen at creation. |
| `unit` | string? | Quantity only (for example "min", "problems"). |
| `goal` | number? | Quantity only; optional daily target. |
| `order` | number | Display ordering. |
| `archived` | boolean | Retire a habit without deleting its history. |
| `createdAt` / `updatedAt` | Date | Timestamps. |

### Log
| Field | Type | Notes |
| --- | --- | --- |
| `userId` | ObjectId | Owner. |
| `habitId` | ObjectId | The habit this entry belongs to. |
| `date` | string | Normalized `"YYYY-MM-DD"` day-key, computed in the user's local timezone. Avoids timezone drift. |
| `value` | boolean \| number | `true` for a checked checkbox; the amount for a quantity. |
| `completed` | boolean | Checkbox state, or `amount >= goal` (or `amount > 0` when no goal). |
| `createdAt` / `updatedAt` | Date | Timestamps. |

**Unique compound index on `(userId, habitId, date)`.** Logging is an upsert:
one entry per habit per day. This index also makes the "did I do X today" lookup
trivial.

### Streaks
Computed from logs, not stored. Given a date-ordered list of completed day-keys
for a habit:
- **Current streak:** consecutive completed days ending today, or ending
  yesterday (so today does not read as "broken" until the day actually ends).
- **Best streak:** the longest run of consecutive completed days ever.

Data volumes are tiny, so on-the-fly computation stays fast. If it ever needs
caching, that is an additive change.

## 6. Timezone handling

A daily tracker needs a single consistent notion of "what day is it". The
day-key (`"YYYY-MM-DD"`) is computed on the client in the user's local timezone
and sent to the server. v1 uses the browser's local timezone; storing an explicit
per-user timezone is a later refinement.

## 7. Screens

1. **Home / Today** (the main combined view):
   - Today's active habits with inline controls: tap-to-check for checkbox
     habits, a `2 / 3` stepper/input for quantity habits.
   - A month calendar, each day marked by what was completed; clicking a day
     opens it for editing (backfill).
   - A compact per-habit heatmap strip with a current-streak count.
2. **Habits:** create, edit, archive, reorder. Pick type, emoji, color, unit,
   goal.
3. **Stats:** totals, completion percentage, current and best streaks, per-habit
   breakdown.
4. **Sign in:** Google button.

Backfill is not a separate screen; it is the day-detail editor reached by
clicking a calendar cell.

## 8. Look and feel

Deliberately hand-made rather than a templated SaaS dashboard: bullet-journal
energy, hand-drawn check marks, a small sketched flame for streaks, a
handwritten-style display font paired with a clean readable body font, warm
paper tones, organic per-habit color accents, and cards with a little
imperfection. No vendor branding anywhere. The detailed visual pass happens in
the design phase of implementation.

## 9. Architecture and boundaries

- **`lib/db`**: Mongoose connection (cached across hot reloads), model
  definitions.
- **`lib/streaks`**: pure functions: day-key computation, current/best streak
  from a list of completed days. No I/O, fully unit-testable.
- **`lib/habits`, `lib/logs`**: data-access layer: CRUD and the log upsert.
  The only code that touches the database for domain data.
- **`app/`**: route segments and Server Components for reads; Server Actions
  for mutations, calling into the data-access layer.
- **`auth`**: Auth.js config, Google provider, allow-list sign-in callback.

Each unit has one job and a clear interface, so it can be understood and tested
on its own.

## 10. Testing

- **Unit:** streak and day-key logic (highest value, pure functions).
- **Data-layer:** habit and log CRUD plus the upsert/unique-index behaviour,
  against an in-memory MongoDB (`mongodb-memory-server`).
- **Smoke (optional, later):** a single end-to-end pass of "log today, see the
  streak update".

## 11. Deployment

- Public GitHub repo created via `gh` under the owner's account.
- Vercel project linked to the repo.
- MongoDB Atlas free M0 cluster.
- Env vars: `MONGODB_URI`, `AUTH_SECRET`, `GOOGLE_CLIENT_ID`,
  `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS` (and `AUTH_URL` / `NEXTAUTH_URL` as
  the deploy needs).

### Owner setup touchpoints
These require the owner's accounts, so implementation pauses for each with
step-by-step guidance:
- Create the MongoDB Atlas cluster and connection string.
- Create the Google OAuth credentials (client id and secret, redirect URIs).
- Create the Vercel project and set env vars.
- Create the GitHub repo.

## 12. Phases

- **Phase 0**: Scaffold (Next.js, TypeScript, Tailwind, lint, CI), repo +
  Vercel + Atlas wiring, Google sign-in gated by the allow-list.
- **Phase 1**: Habit CRUD for both types.
- **Phase 2**: Today logging (checkbox + quantity) with live streak chips.
- **Phase 3**: Calendar + per-habit heatmap + backfill past days.
- **Phase 4**: Stats dashboard. **v1 ships here.**
- **Later**: rest-days / streak-freeze; reminders / notifications; open to
  multiple users.

Each phase is independently deployable to Vercel.
