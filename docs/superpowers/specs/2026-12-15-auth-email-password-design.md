# Habit Garden: Email/Password + Open Signup (Design Increment)

**Date:** 2026-12-15
**Status:** Approved (design), builds on the v1 app on branch `build/v1`
**Depends on:** 2026-12-15-habit-tracker-design.md

## 1. Summary

Add email/password authentication alongside the existing Google sign-in, and
open the app to public signup. This brings forward the "multi-user later" phase.
Data is already isolated per `userId` on every habit and log, so the model
already supports many users; this increment adds the auth and signup surface.

## 2. Access model change

- Public signup: anyone can create an account with email + password.
- The `ALLOWED_EMAILS` allow-list gate is REMOVED, so both Google and
  email/password sign-in are open to anyone.
- Consequence: the deployed app is genuinely public, and the (reused) MongoDB
  cluster will hold other users' habit data, isolated per user.

## 3. Stack

Stay on Auth.js v5. Add its Credentials provider next to the Google provider.
Passwords hashed with `bcryptjs` (pure JS, serverless-safe). Sessions remain
JWT (already configured, required for the Credentials provider with an adapter).

## 4. Data model

Credentials users live in the SAME `users` collection the Auth.js MongoDB
adapter manages, so Google users and credentials users coexist and a domain
`userId` is always the user document `_id` (unchanged from v1).

- A loose Mongoose `User` model mapped to collection `users`, with the fields we
  use: `email` (lowercased, unique), `name`, `passwordHash`, `image?`. The loose
  schema avoids clobbering adapter-managed fields.
- A unique index on `email` prevents duplicate accounts.

## 5. Flows

### Signup (`/signup`)
A public page (name, email, password). A server action:
1. Validates: email format, password at least 8 characters, name present.
2. Rejects if the email is already registered.
3. Hashes the password with bcryptjs, creates the user document.
4. Signs the user in via `signIn("credentials", ...)`.

### Login (`/login`)
Gains an email/password form, keeps the "Continue with Google" button, and links
to `/signup`. Invalid credentials show an inline error.

### Credentials provider (`auth.ts`, Node side only)
`authorize()` lowercases the email, loads the user by email, and verifies the
bcrypt hash. Returns `{ id, email, name }` on success (id = user `_id`), else
null. It lives in `auth.ts` (Node), never in the edge-safe `auth.config.ts`,
because it imports bcrypt and the database.

## 6. Defaults (confirmed)

- No email verification in this increment (no email provider configured); later
  hardening, along with signup rate-limiting/abuse protection.
- One account per email. Full cross-provider account linking (same email via
  Google and password) is not built now; collisions are handled gracefully
  (signup rejects an already-registered email).

## 7. Boundaries

- `lib/password.ts`: pure `hashPassword` / `verifyPassword` (bcryptjs). No I/O
  beyond hashing. Unit-tested.
- `lib/users.ts`: `User` model + `createCredentialsUser`, `getUserByEmail`. The
  only code touching the users collection for credentials. Tested against
  in-memory Mongo.
- `lib/validation.ts` (or inline): pure `validateSignup(input)` returning field
  errors. Unit-tested.
- `actions/auth.ts`: `signUpAction` server action composing validation + users +
  hashing + sign-in.
- `auth.ts`: adds the Credentials provider; removes the allow-list from the
  `signIn` callback.
- `app/signup/page.tsx`, `app/login/page.tsx`: the UI.

The edge/Node auth split from v1 is preserved: the Credentials provider and all
bcrypt/db imports stay in `auth.ts`; `middleware.ts` keeps using the provider-free
`auth.config.ts`.

## 8. Testing

- Unit: `hashPassword`/`verifyPassword` (hash differs from input, verify true for
  correct and false for wrong); `validateSignup` (bad email, short password,
  missing name, valid input).
- Data-layer (in-memory Mongo): `createCredentialsUser` then `getUserByEmail`
  returns it; duplicate email is rejected (unique index).
- Live (deferred to owner): sign up, log out, log in with email/password, and
  confirm Google still works, each user sees only their own habits.

## 9. Out of scope (later)

- Email verification and password reset.
- Signup rate-limiting / bot protection.
- Cross-provider account linking.
- Re-closing the app (optional allow-list) if ever wanted.
