# Password Reset + Email Verification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Steps use checkbox syntax.

**Goal:** Forgot-password flow + soft email verification for email/password users, email via Resend, on top of `main`.

**Architecture:** Hashed single-use expiring tokens (`lib/tokens.ts` + `Token` model). Resend isolated in `lib/email.ts` (lazy client, build-safe). New server actions compose tokens + email + users. Verification is non-blocking (dismissible banner). Absolute email links built from the request host via `next/headers`.

**Tech Stack:** Next.js 16, Auth.js v5, Mongoose, Resend, bcryptjs, Vitest + mongodb-memory-server.

## Global Constraints

- No em-dashes; no vendor/AI branding; no `Co-Authored-By`/`Claude`/`Anthropic` commit trailers.
- Resend and `RESEND_API_KEY` must be referenced ONLY in `lib/email.ts`; the client is constructed lazily (inside the send call) so `npm run build` succeeds without the key.
- Tokens: store only the sha256 hash; raw token only in the email link; single-use (delete on consume); expiring (verify 24h, reset 1h) with a TTL index.
- `/forgot`, `/reset`, `/verify` must be reachable while logged out (add to the middleware matcher exclusions).
- No user enumeration: `/forgot` returns the same message whether or not the email exists.
- Install npm packages with `NPM_CONFIG_CACHE=/tmp/hg-npm-cache`.
- Verify with `npx tsc --noEmit` + `npm run build` (placeholder `.env.local` present). Live email deferred.

---

### Task P1: Tokens (pure helpers + model + data layer)

**Files:** Create `lib/tokens.ts`, `lib/tokens.test.ts`

**Interfaces:** `generateToken(): string`, `hashToken(raw): string`, `createToken({email,type,ttlMs}): Promise<string>` (returns raw), `consumeToken(raw, type): Promise<{email:string}|null>`, type `TokenType = "verify"|"reset"`, model `Token`.

- [ ] **Step 1: Failing test** (`lib/tokens.test.ts`)
```ts
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { generateToken, hashToken, createToken, consumeToken } from "@/lib/tokens";

describe("token helpers (pure)", () => {
  it("hashes deterministically and not equal to the raw", () => {
    const raw = generateToken();
    expect(hashToken(raw)).toBe(hashToken(raw));
    expect(hashToken(raw)).not.toBe(raw);
  });
  it("generates distinct tokens", () => {
    expect(generateToken()).not.toBe(generateToken());
  });
});

describe("token data layer", () => {
  beforeAll(startMongo);
  afterAll(stopMongo);
  afterEach(clearCollections);

  it("creates then consumes a reset token once", async () => {
    const raw = await createToken({ email: "A@b.com", type: "reset", ttlMs: 60_000 });
    expect(await consumeToken(raw, "reset")).toEqual({ email: "a@b.com" });
    expect(await consumeToken(raw, "reset")).toBeNull(); // single-use
  });
  it("rejects the wrong type", async () => {
    const raw = await createToken({ email: "a@b.com", type: "verify", ttlMs: 60_000 });
    expect(await consumeToken(raw, "reset")).toBeNull();
  });
  it("rejects an expired token", async () => {
    const raw = await createToken({ email: "a@b.com", type: "reset", ttlMs: -1000 });
    expect(await consumeToken(raw, "reset")).toBeNull();
  });
});
```

- [ ] **Step 2: Run (RED)** `npm test -- lib/tokens.test.ts` -> FAIL (module not found).

- [ ] **Step 3: Implement** (`lib/tokens.ts`)
```ts
import { createHash, randomBytes } from "crypto";
import { Schema, model, models, type Model } from "mongoose";
import { connectDb } from "./db";

export type TokenType = "verify" | "reset";

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

type TokenDoc = { hash: string; email: string; type: TokenType; expiresAt: Date };

const TokenSchema = new Schema<TokenDoc>(
  {
    hash: { type: String, required: true, index: true },
    email: { type: String, required: true },
    type: { type: String, enum: ["verify", "reset"], required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "tokens" }
);
TokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Token: Model<TokenDoc> =
  (models.Token as Model<TokenDoc>) || model<TokenDoc>("Token", TokenSchema);

export async function createToken(input: {
  email: string;
  type: TokenType;
  ttlMs: number;
}): Promise<string> {
  await connectDb();
  const raw = generateToken();
  await Token.create({
    hash: hashToken(raw),
    email: input.email.toLowerCase(),
    type: input.type,
    expiresAt: new Date(Date.now() + input.ttlMs),
  });
  return raw;
}

export async function consumeToken(
  raw: string,
  type: TokenType
): Promise<{ email: string } | null> {
  await connectDb();
  const doc = await Token.findOneAndDelete({ hash: hashToken(raw), type }).lean();
  if (!doc) return null;
  const d = doc as unknown as TokenDoc;
  if (d.expiresAt.getTime() < Date.now()) return null;
  return { email: d.email };
}
```

- [ ] **Step 4: Run (GREEN)** `npm test -- lib/tokens.test.ts` -> 5 tests pass.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: add single-use expiring token helpers"`

---

### Task P2: Email seam (Resend)

**Files:** Create `lib/email.ts`; Modify `package.json` (+ resend), `.env.local.example`

**Interfaces:** `sendEmail({ to, subject, html }): Promise<void>` (lazy Resend client).

- [ ] **Step 1: Install** `NPM_CONFIG_CACHE=/tmp/hg-npm-cache npm i resend`
- [ ] **Step 2: Implement** (`lib/email.ts`)
```ts
import { Resend } from "resend";

export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY is not set");
  const from = process.env.EMAIL_FROM || "Habit Garden <onboarding@resend.dev>";
  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({ from, to: input.to, subject: input.subject, html: input.html });
  if (error) throw new Error(`Email send failed: ${error.message}`);
}
```
- [ ] **Step 3: Env example** Append to `.env.local.example`:
```
# Resend (transactional email for password reset + verification)
RESEND_API_KEY=
EMAIL_FROM=Habit Garden <onboarding@resend.dev>
```
Also add placeholder values to the local `.env.local` (gitignored) so builds run: `RESEND_API_KEY=placeholder` and the EMAIL_FROM line.
- [ ] **Step 4: Verify** `npx tsc --noEmit` clean; `npm run build` clean (no key needed since the client is lazy).
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: add Resend email seam"`

---

### Task P3: User data-layer additions

**Files:** Modify `lib/users.ts`; Create/extend `lib/users.test.ts`

**Interfaces:**
- `getUserById(id): Promise<{ id: string; email: string; name?: string; emailVerified: boolean } | null>`
- `setEmailVerifiedByEmail(email: string): Promise<void>`
- `updatePasswordByEmail(email: string, passwordHash: string): Promise<void>`

- [ ] **Step 1: Failing test** (add to `lib/users.test.ts`)
```ts
import { getUserById, setEmailVerifiedByEmail, updatePasswordByEmail } from "@/lib/users";
// ... within the existing describe with startMongo/clearCollections:
it("reads a user by id with verified flag", async () => {
  const u = await createCredentialsUser({ name: "A", email: "byid@example.com", passwordHash: "h" });
  const got = await getUserById(u.id);
  expect(got?.email).toBe("byid@example.com");
  expect(got?.emailVerified).toBe(false);
});
it("marks a user verified and updates password", async () => {
  await createCredentialsUser({ name: "A", email: "v@example.com", passwordHash: "old" });
  await setEmailVerifiedByEmail("v@example.com");
  await updatePasswordByEmail("v@example.com", "new");
  const u = await getUserByEmail("v@example.com");
  expect(u?.passwordHash).toBe("new");
  const byId = await getUserById(u!.id);
  expect(byId?.emailVerified).toBe(true);
});
```

- [ ] **Step 2: Run (RED)** `npm test -- lib/users.test.ts` -> new tests FAIL.

- [ ] **Step 3: Implement** (append to `lib/users.ts`)
```ts
export async function getUserById(
  id: string
): Promise<{ id: string; email: string; name?: string; emailVerified: boolean } | null> {
  await connectDb();
  const doc = await User.findById(id).lean();
  if (!doc) return null;
  const d = doc as Record<string, unknown>;
  return {
    id: String(d._id),
    email: d.email as string,
    name: d.name as string | undefined,
    emailVerified: Boolean(d.emailVerified),
  };
}

export async function setEmailVerifiedByEmail(email: string): Promise<void> {
  await connectDb();
  await User.updateOne({ email: email.toLowerCase() }, { $set: { emailVerified: new Date() } });
}

export async function updatePasswordByEmail(email: string, passwordHash: string): Promise<void> {
  await connectDb();
  await User.updateOne({ email: email.toLowerCase() }, { $set: { passwordHash } });
}
```

- [ ] **Step 4: Run (GREEN)** `npm test -- lib/users.test.ts` -> all pass. Then `npm test` (full) green.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: add user lookup-by-id, verify, and password-update helpers"`

---

### Task P4: Auth actions (reset, verify-resend, signup email)

**Files:** Modify `actions/auth.ts`

**Interfaces:** add
- `requestPasswordReset(prev, formData): Promise<{ message: string }>`
- `resetPassword(prev, formData): Promise<{ error: string }>`
- `requestVerification(): Promise<{ message: string }>`
- modify `signUpAction` to send a verify email before `signIn`.

- [ ] **Step 1: Implement** (edit `actions/auth.ts`)
Add imports:
```ts
import { headers } from "next/headers";
import { auth } from "@/auth";
import { createToken } from "@/lib/tokens";
import { consumeToken } from "@/lib/tokens";
import { sendEmail } from "@/lib/email";
import { getUserByEmail, getUserById, updatePasswordByEmail } from "@/lib/users";
import { hashPassword } from "@/lib/password";
```
Add a base-URL helper and the actions:
```ts
async function baseUrl(): Promise<string> {
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function requestVerification(): Promise<{ message: string }> {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase();
  if (!email) return { message: "Not signed in" };
  const token = await createToken({ email, type: "verify", ttlMs: 24 * 60 * 60 * 1000 });
  const link = `${await baseUrl()}/verify?token=${token}`;
  await sendEmail({
    to: email,
    subject: "Verify your email for Habit Garden",
    html: `<p>Confirm your email by opening this link:</p><p><a href="${link}">${link}</a></p>`,
  });
  return { message: "Verification email sent" };
}

export async function requestPasswordReset(
  _prev: unknown,
  formData: FormData
): Promise<{ message: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const generic = { message: "If that email has an account, we sent a reset link." };
  if (!email) return generic;
  const user = await getUserByEmail(email);
  if (user?.passwordHash) {
    const token = await createToken({ email, type: "reset", ttlMs: 60 * 60 * 1000 });
    const link = `${await baseUrl()}/reset?token=${token}`;
    await sendEmail({
      to: email,
      subject: "Reset your Habit Garden password",
      html: `<p>Reset your password with this link (valid for 1 hour):</p><p><a href="${link}">${link}</a></p>`,
    });
  }
  return generic;
}

export async function resetPassword(
  _prev: unknown,
  formData: FormData
): Promise<{ error: string }> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return { error: "Password must be at least 8 characters" };
  const result = await consumeToken(token, "reset");
  if (!result) return { error: "This reset link is invalid or has expired." };
  await updatePasswordByEmail(result.email, await hashPassword(password));
  redirect("/login?reset=1");
}
```
Add `import { redirect } from "next/navigation";` at the top.
In `signUpAction`, AFTER `createCredentialsUser(...)` and BEFORE `signIn(...)`, send the verify email (best-effort; do not fail signup if email errors):
```ts
try {
  const token = await createToken({ email, type: "verify", ttlMs: 24 * 60 * 60 * 1000 });
  const link = `${await baseUrl()}/verify?token=${token}`;
  await sendEmail({
    to: email,
    subject: "Verify your email for Habit Garden",
    html: `<p>Welcome to Habit Garden. Confirm your email:</p><p><a href="${link}">${link}</a></p>`,
  });
} catch {
  // best-effort: signup should still succeed if email sending fails
}
```

- [ ] **Step 2: Verify** `npx tsc --noEmit` clean; `npm run build` clean.
- [ ] **Step 3: Commit** `git add -A && git commit -m "feat: add password-reset and email-verification actions"`

---

### Task P5: UI (forgot, reset, verify route, banner, login link, dashboard banner)

**Files:** Create `app/forgot/page.tsx`, `app/reset/page.tsx`, `app/verify/route.ts`, `components/ForgotForm.tsx`, `components/ResetForm.tsx`, `components/VerifyBanner.tsx`; Modify `app/login/page.tsx`, `app/page.tsx`, `middleware.ts`.

- [ ] **Step 1: `app/verify/route.ts`**
```ts
import { NextRequest, NextResponse } from "next/server";
import { consumeToken } from "@/lib/tokens";
import { setEmailVerifiedByEmail } from "@/lib/users";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (token) {
    const res = await consumeToken(token, "verify");
    if (res) await setEmailVerifiedByEmail(res.email);
  }
  return NextResponse.redirect(new URL("/?verified=1", req.url));
}
```

- [ ] **Step 2: `components/ForgotForm.tsx`** (client, useActionState -> `requestPasswordReset`)
```tsx
"use client";
import { useActionState } from "react";
import { requestPasswordReset } from "@/actions/auth";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, { message: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required placeholder="you@example.com" className="hg-field" />
      {state.message ? <p className="hg-muted text-sm">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="hg-btn-primary">
        {pending ? "Sending" : "Send reset link"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: `components/ResetForm.tsx`** (client; hidden token field)
```tsx
"use client";
import { useActionState } from "react";
import { resetPassword } from "@/actions/auth";

export function ResetForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="token" value={token} />
      <input name="password" type="password" required placeholder="New password (min 8 characters)" className="hg-field" />
      {state.error ? <p className="text-sm" style={{ color: "var(--ember)" }}>{state.error}</p> : null}
      <button type="submit" disabled={pending} className="hg-btn-primary">
        {pending ? "Saving" : "Set new password"}
      </button>
    </form>
  );
}
```

- [ ] **Step 4: `components/VerifyBanner.tsx`** (client, dismissible, resend)
```tsx
"use client";
import { useState } from "react";
import { requestVerification } from "@/actions/auth";

export function VerifyBanner() {
  const [dismissed, setDismissed] = useState(false);
  const [msg, setMsg] = useState("");
  if (dismissed) return null;
  return (
    <div className="hg-card-tight mb-6 flex items-center justify-between gap-4 px-4 py-3">
      <span className="text-sm">{msg || "Please verify your email to secure your account."}</span>
      <span className="flex gap-3">
        <button className="hg-link text-sm" onClick={async () => setMsg((await requestVerification()).message)}>Resend link</button>
        <button className="hg-link text-sm" onClick={() => setDismissed(true)}>Dismiss</button>
      </span>
    </div>
  );
}
```

- [ ] **Step 5: `app/forgot/page.tsx` and `app/reset/page.tsx`**
```tsx
// app/forgot/page.tsx
import Link from "next/link";
import { ForgotForm } from "@/components/ForgotForm";
export default function ForgotPage() {
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="hg-display text-3xl">Reset your password</h1>
        <ForgotForm />
        <p className="text-center text-sm"><Link className="hg-link" href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}
```
```tsx
// app/reset/page.tsx
import Link from "next/link";
import { ResetForm } from "@/components/ResetForm";
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="hg-display text-3xl">Choose a new password</h1>
        {token ? <ResetForm token={token} /> : <p className="hg-muted text-sm">This reset link is missing its token.</p>}
        <p className="text-center text-sm"><Link className="hg-link" href="/login">Back to sign in</Link></p>
      </div>
    </main>
  );
}
```

- [ ] **Step 6: Login link + dashboard banner**
In `app/login/page.tsx`, add under the form: `<p className="text-center text-sm"><Link className="hg-link" href="/forgot">Forgot password?</Link></p>` (ensure `Link` imported).
In `app/page.tsx`, import `getUserById` and `VerifyBanner`; after resolving `userId`, add:
```ts
const account = await getUserById(userId);
```
and render `{account && !account.emailVerified ? <VerifyBanner /> : null}` near the top of the main content.

- [ ] **Step 7: Middleware** In `middleware.ts`, extend the matcher negative lookahead to also exclude `forgot`, `reset`, `verify`:
`matcher: ["/((?!api/auth|login|signup|forgot|reset|verify|_next/static|_next/image|favicon.ico).*)"]`

- [ ] **Step 8: Verify** `npx tsc --noEmit` clean; `npm run build` clean (routes include `/forgot`, `/reset`, `/verify`).
- [ ] **Step 9: Commit** `git add -A && git commit -m "feat: add forgot/reset/verify pages, verify banner, and routing"`

---

### Task P6: Docs + full verification

**Files:** Modify `README.md`

- [ ] **Step 1:** Add a short README line: the app sends password-reset and verification email via Resend; set `RESEND_API_KEY` and `EMAIL_FROM`. No em-dashes.
- [ ] **Step 2: Full verification** `npm test && npx tsc --noEmit && npm run build` all green (tokens tests + users additions raise the suite total; build lists `/forgot`, `/reset`, `/verify`).
- [ ] **Step 3: Commit** `git add -A && git commit -m "docs: document email configuration"`

---

## Self-Review Notes
- Spec coverage: tokens (P1), email seam (P2), user helpers (P3), actions incl. no-enumeration + signup verify email (P4), UI + routing incl. logged-out access (P5), docs (P6).
- Build-safety: Resend client is lazy; token/data tests never import `lib/email.ts`.
- Edge split untouched (no auth provider changes). Verification is non-blocking (banner only).
- Deferred (spec section 9): rate-limiting, HTML templates, custom domain, logged-in password change.
