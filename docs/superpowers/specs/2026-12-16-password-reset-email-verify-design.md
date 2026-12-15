# Habit Garden: Password Reset + Email Verification (Design Increment)

**Date:** 2026-12-16
**Status:** Approved (design). Builds on the deployed app on `main`.
**Depends on:** 2026-12-15-auth-email-password-design.md

## 1. Summary

Add a forgot-password flow and soft email verification for email/password users.
Email is sent via Resend. Verification is non-blocking: a user can log habits
immediately after signup and sees a dismissible "verify your email" banner until
they click the link.

## 2. Email provider

Resend, isolated in `lib/email.ts` (`RESEND_API_KEY`, `EMAIL_FROM`). The client is
constructed lazily inside the send call, so a build without the key still
succeeds; only an actual send requires it. Absolute links in emails are built
from the incoming request host via `next/headers`, so the same code works on
localhost and the live URL.

Ops caveat (not a code concern): Resend test mode only delivers to the account
owner's address. Sending to arbitrary users requires verifying a domain in
Resend. Fine for the owner + testers now.

## 3. Tokens

A `Token` Mongoose model (collection `tokens`) plus pure helpers:
- `generateToken()`: a random URL-safe string (crypto).
- `hashToken(raw)`: sha256 hex. We store only the hash; the raw token travels in
  the email link.
- `createToken({ email, type, ttlMs })`: stores `{ hash, email, type, expiresAt }`,
  returns the raw token. `type` is `"verify" | "reset"`.
- `consumeToken(raw, type)`: looks up by hash, checks type + expiry, deletes it
  (single-use), returns `{ email }` or null.
TTL: verify 24h, reset 1h. A TTL index on `expiresAt` auto-expires stale rows.

## 4. Flows

### Email verification (soft)
- `signUpAction` additionally creates a `verify` token and emails a
  `/verify?token=...` link.
- `GET /verify` (route handler) consumes the token, sets the user's
  `emailVerified` (field already on the Auth.js user), and redirects to `/`.
- The dashboard renders a dismissible `VerifyBanner` when the signed-in user is
  not verified, with a "resend link" action (`requestVerification`). Never blocks.

### Password reset
- `/forgot`: enter email. `requestPasswordReset` ALWAYS returns the same message
  ("If that email exists, we sent a link") to avoid user enumeration; if the
  email maps to a credentials user, it emails a `/reset?token=...` link.
- `/reset?token=...`: new-password form (reuses the 8-character rule).
  `resetPassword` consumes the token, updates the bcrypt `passwordHash`, deletes
  the token, and sends the user to `/login`.
- `/login` gains a "Forgot password?" link.

## 5. Data-layer additions (`lib/users.ts`)

- `getUserById(id)`: for reading `emailVerified` from the session user id.
- `setEmailVerifiedByEmail(email)`: marks verified.
- `updatePasswordByEmail(email, passwordHash)`: for reset.

## 6. Boundaries

- `lib/tokens.ts`: pure `generateToken`/`hashToken` + the `Token` model +
  `createToken`/`consumeToken`. The only code touching the tokens collection.
- `lib/email.ts`: the Resend seam (lazy client). Nothing else imports Resend.
- `actions/auth.ts`: `requestPasswordReset`, `resetPassword`, `requestVerification`,
  and the `signUpAction` verify-email addition. Compose tokens + email + users.
- Pages/components: `app/forgot/page.tsx`, `app/reset/page.tsx`,
  `app/verify/route.ts`, `components/VerifyBanner.tsx`, `components/ForgotForm.tsx`,
  `components/ResetForm.tsx`.
- `middleware.ts`: `/forgot`, `/reset`, `/verify` must be reachable logged-out, so
  add them to the matcher exclusions (same class of fix as `/signup`).

## 7. Security

- Hashed, single-use, expiring tokens; raw token only in the email link.
- No user enumeration on `/forgot` (constant response).
- Reset updates the password only via a valid, unexpired `reset` token.
- Deferred: rate-limiting on request endpoints.

## 8. Testing

- Pure: `hashToken` deterministic and not equal to the raw; `generateToken`
  returns distinct values.
- Data-layer (in-memory Mongo): `createToken` then `consumeToken` returns the
  email; a wrong type, an expired token, and a second (reused) consume all return
  null.
- `lib/users.ts` additions: `getUserById`, `setEmailVerifiedByEmail`,
  `updatePasswordByEmail` round-trips.
- Email is behind the `lib/email.ts` seam; logic is tested without sending.
- Live email + the end-to-end reset/verify click are deferred to the owner.

## 9. Out of scope (later)

- Rate-limiting / abuse protection on `/forgot` and resend.
- Polished HTML email templates and a custom sending domain.
- Changing a password while logged in (separate from reset).
