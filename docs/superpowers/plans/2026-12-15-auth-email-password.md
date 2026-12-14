# Email/Password + Open Signup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add email/password auth alongside Google and open the app to public signup, on top of the v1 app on branch `build/v1`.

**Architecture:** Auth.js v5 Credentials provider (Node side only, in `auth.ts`) with bcryptjs hashing. Credentials users share the adapter's `users` collection via a loose Mongoose model. A public `/signup` flow validates, hashes, creates the user, and signs in. The `ALLOWED_EMAILS` gate is removed. The v1 edge/Node auth split is preserved.

**Tech Stack:** Next.js 16, Auth.js v5, Mongoose, bcryptjs, Vitest + mongodb-memory-server.

## Global Constraints

- No em-dashes anywhere; no vendor/AI branding; no `Co-Authored-By`/`Claude`/`Anthropic` trailers in commits.
- bcrypt library is `bcryptjs` (pure JS), never native `bcrypt`.
- The Credentials provider and all bcrypt/db imports live ONLY in `auth.ts` (Node), never `auth.config.ts` (edge). `middleware.ts` keeps using `auth.config.ts`.
- `userId` throughout stays the user document `_id`; credentials users go in the `users` collection.
- Passwords: minimum 8 characters. Emails stored and compared lowercased.
- Install npm packages with a scratch cache: `NPM_CONFIG_CACHE=/tmp/hg-npm-cache npm i ...` (shared global cache has root-owned files).
- Verify commands: `npx tsc --noEmit` and `npm run build` must pass; the placeholder `.env.local` lets builds succeed. Live auth checks are deferred to the owner.

---

## File Structure

```
lib/password.ts        # hashPassword / verifyPassword (bcryptjs)
lib/password.test.ts
lib/users.ts           # User model (collection "users") + createCredentialsUser / getUserByEmail
lib/users.test.ts
lib/validation.ts      # validateSignup (pure)
lib/validation.test.ts
actions/auth.ts        # signUpAction, loginAction (server actions)
auth.ts                # + Credentials provider; remove allow-list signIn gate
components/LoginForm.tsx   # client, useActionState (email/password)
components/SignupForm.tsx  # client, useActionState
app/login/page.tsx     # add LoginForm + keep Google + link to /signup
app/signup/page.tsx    # SignupForm + link to /login
.env.local.example     # remove ALLOWED_EMAILS
lib/env.ts             # remove allowedEmails getter
README.md              # signup note
```

---

### Task E1: Password hashing helper

**Files:** Create `lib/password.ts`, `lib/password.test.ts`

**Interfaces:**
- Produces: `hashPassword(plain: string): Promise<string>`, `verifyPassword(plain: string, hash: string): Promise<boolean>`.

- [ ] **Step 1: Install bcryptjs**

```bash
NPM_CONFIG_CACHE=/tmp/hg-npm-cache npm i bcryptjs && NPM_CONFIG_CACHE=/tmp/hg-npm-cache npm i -D @types/bcryptjs
```

- [ ] **Step 2: Write the failing test** (`lib/password.test.ts`)

```ts
import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password hashing", () => {
  it("hashes to something other than the input", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).not.toBe("correct horse");
    expect(hash.length).toBeGreaterThan(20);
  });
  it("verifies a correct password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse");
    expect(await verifyPassword("correct horse", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });
});
```

- [ ] **Step 3: Run test (RED)**

Run: `npm test -- lib/password.test.ts` ; Expected: FAIL (module not found).

- [ ] **Step 4: Implement** (`lib/password.ts`)

```ts
import bcrypt from "bcryptjs";

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
```

- [ ] **Step 5: Run test (GREEN)**

Run: `npm test -- lib/password.test.ts` ; Expected: PASS (2 tests).

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add bcrypt password hashing helper"
```

---

### Task E2: Users data layer

**Files:** Create `lib/users.ts`, `lib/users.test.ts`

**Interfaces:**
- Consumes: `connectDb` from `@/lib/db`.
- Produces:
  - `User` Mongoose model (collection `users`, loose schema).
  - `getUserByEmail(email: string): Promise<CredentialsUser | null>`
  - `createCredentialsUser(input: { name: string; email: string; passwordHash: string }): Promise<CredentialsUser>`
  - `CredentialsUser = { id: string; email: string; name?: string; passwordHash?: string }`

- [ ] **Step 1: Write the failing test** (`lib/users.test.ts`)

```ts
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { User, createCredentialsUser, getUserByEmail } from "@/lib/users";

beforeAll(async () => {
  await startMongo();
  await User.init(); // ensure the unique email index is built
});
afterAll(stopMongo);
afterEach(clearCollections);

describe("users data layer", () => {
  it("creates a credentials user and finds it by email (case-insensitive)", async () => {
    await createCredentialsUser({ name: "Bharat", email: "Me@Example.com", passwordHash: "h" });
    const found = await getUserByEmail("me@example.com");
    expect(found?.name).toBe("Bharat");
    expect(found?.passwordHash).toBe("h");
    expect(found?.email).toBe("me@example.com");
    expect(typeof found?.id).toBe("string");
  });

  it("returns null for an unknown email", async () => {
    expect(await getUserByEmail("nobody@example.com")).toBeNull();
  });

  it("rejects a duplicate email", async () => {
    await createCredentialsUser({ name: "A", email: "dup@example.com", passwordHash: "h" });
    await expect(
      createCredentialsUser({ name: "B", email: "dup@example.com", passwordHash: "h2" })
    ).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run test (RED)**

Run: `npm test -- lib/users.test.ts` ; Expected: FAIL (module not found).

- [ ] **Step 3: Implement** (`lib/users.ts`)

```ts
import { Schema, model, models, type Model } from "mongoose";
import { connectDb } from "./db";

export type CredentialsUser = {
  id: string;
  email: string;
  name?: string;
  passwordHash?: string;
};

const UserSchema = new Schema(
  {
    email: { type: String },
    name: { type: String },
    passwordHash: { type: String },
    image: { type: String },
  },
  { strict: false, collection: "users" }
);
UserSchema.index({ email: 1 }, { unique: true, sparse: true });

type UserDoc = { _id: unknown; email?: string; name?: string; passwordHash?: string };
export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) || model<UserDoc>("User", UserSchema);

function serialize(doc: Record<string, unknown>): CredentialsUser {
  return {
    id: String(doc._id),
    email: doc.email as string,
    name: doc.name as string | undefined,
    passwordHash: doc.passwordHash as string | undefined,
  };
}

export async function getUserByEmail(email: string): Promise<CredentialsUser | null> {
  await connectDb();
  const doc = await User.findOne({ email: email.toLowerCase() }).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function createCredentialsUser(input: {
  name: string;
  email: string;
  passwordHash: string;
}): Promise<CredentialsUser> {
  await connectDb();
  const doc = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash: input.passwordHash,
  });
  return serialize(doc.toObject());
}
```

- [ ] **Step 4: Run test (GREEN)**

Run: `npm test -- lib/users.test.ts` ; Expected: PASS (3 tests). If the duplicate test flakes because the index was not built yet, confirm `await User.init()` is in `beforeAll`.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add users data layer for credentials accounts"
```

---

### Task E3: Signup validation (pure)

**Files:** Create `lib/validation.ts`, `lib/validation.test.ts`

**Interfaces:**
- Produces: `validateSignup(input: { name?: string; email?: string; password?: string }): string[]` returning human-readable error messages (empty array = valid).

- [ ] **Step 1: Write the failing test** (`lib/validation.test.ts`)

```ts
import { describe, expect, it } from "vitest";
import { validateSignup } from "@/lib/validation";

describe("validateSignup", () => {
  it("accepts valid input", () => {
    expect(validateSignup({ name: "Bharat", email: "a@b.com", password: "longenough" })).toEqual([]);
  });
  it("flags a missing name", () => {
    expect(validateSignup({ name: " ", email: "a@b.com", password: "longenough" })).toContain("Name is required");
  });
  it("flags a bad email", () => {
    expect(validateSignup({ name: "X", email: "nope", password: "longenough" })).toContain("Enter a valid email");
  });
  it("flags a short password", () => {
    expect(validateSignup({ name: "X", email: "a@b.com", password: "short" })).toContain(
      "Password must be at least 8 characters"
    );
  });
});
```

- [ ] **Step 2: Run test (RED)**

Run: `npm test -- lib/validation.test.ts` ; Expected: FAIL (module not found).

- [ ] **Step 3: Implement** (`lib/validation.ts`)

```ts
export function validateSignup(input: {
  name?: string;
  email?: string;
  password?: string;
}): string[] {
  const errors: string[] = [];
  if (!input.name || !input.name.trim()) errors.push("Name is required");
  const email = (input.email ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Enter a valid email");
  if (!input.password || input.password.length < 8) {
    errors.push("Password must be at least 8 characters");
  }
  return errors;
}
```

- [ ] **Step 4: Run test (GREEN)**

Run: `npm test -- lib/validation.test.ts` ; Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: add signup validation"
```

---

### Task E4: Credentials provider + auth actions + open the gate

**Files:** Modify `auth.ts`; Create `actions/auth.ts`

**Interfaces:**
- Consumes: `getUserByEmail`, `createCredentialsUser` (`@/lib/users`); `hashPassword`, `verifyPassword` (`@/lib/password`); `validateSignup` (`@/lib/validation`); `signIn` (`@/auth`).
- Produces (server actions, `useActionState` shape `(prevState, formData)`):
  - `signUpAction(prev, formData): Promise<{ errors: string[] }>`
  - `loginAction(prev, formData): Promise<{ error: string }>`
- Modifies `auth.ts`: adds the Credentials provider to `providers`; removes the `signIn` allow-list callback.

- [ ] **Step 1: Add the Credentials provider and remove the allow-list in `auth.ts`**

In `auth.ts`, add imports:
```ts
import Credentials from "next-auth/providers/credentials";
import { getUserByEmail } from "@/lib/users";
import { verifyPassword } from "@/lib/password";
```
Add the Credentials provider to the `providers` array, next to `Google(...)`:
```ts
Credentials({
  credentials: { email: {}, password: {} },
  authorize: async (creds) => {
    const email = String(creds?.email ?? "").trim().toLowerCase();
    const password = String(creds?.password ?? "");
    if (!email || !password) return null;
    const user = await getUserByEmail(email);
    if (!user?.passwordHash) return null;
    const ok = await verifyPassword(password, user.passwordHash);
    if (!ok) return null;
    return { id: user.id, email: user.email, name: user.name ?? null };
  },
}),
```
Remove the `signIn` callback that checked `env.allowedEmails` (delete that callback entirely; keep `authorized`, `jwt`, `session`). Remove the now-unused `env` import from `auth.ts` if nothing else uses it.

- [ ] **Step 2: Implement `actions/auth.ts`**

```ts
"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { validateSignup } from "@/lib/validation";
import { getUserByEmail, createCredentialsUser } from "@/lib/users";
import { hashPassword } from "@/lib/password";

export async function signUpAction(
  _prev: unknown,
  formData: FormData
): Promise<{ errors: string[] }> {
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  const errors = validateSignup({ name, email, password });
  if (errors.length) return { errors };
  if (await getUserByEmail(email)) return { errors: ["That email is already registered"] };

  const passwordHash = await hashPassword(password);
  await createCredentialsUser({ name: name.trim(), email, passwordHash });

  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) return { errors: ["Could not sign in after signup"] };
    throw error; // redirect
  }
  return { errors: [] };
}

export async function loginAction(
  _prev: unknown,
  formData: FormData
): Promise<{ error: string }> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  try {
    await signIn("credentials", { email, password, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Invalid email or password" };
    throw error; // redirect
  }
  return { error: "" };
}
```

- [ ] **Step 3: Verify**

Run: `npx tsc --noEmit` (no errors) and `npm run build` (clean). Live sign-in deferred to the owner.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: add credentials provider and signup/login actions, open the gate"
```

---

### Task E5: Login and signup UI

**Files:** Create `components/LoginForm.tsx`, `components/SignupForm.tsx`, `app/signup/page.tsx`; Modify `app/login/page.tsx`

**Interfaces:**
- Consumes: `loginAction`, `signUpAction` (`@/actions/auth`); `signIn`, `auth` (`@/auth`).
- Produces: `/login` with email/password form + Google button + link to `/signup`; `/signup` with the signup form + link to `/login`.

- [ ] **Step 1: Implement `components/LoginForm.tsx`**

```tsx
"use client";

import { useActionState } from "react";
import { loginAction } from "@/actions/auth";

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, { error: "" });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="email" type="email" required placeholder="you@example.com" className="rounded-lg border px-3 py-2" />
      <input name="password" type="password" required placeholder="Password" className="rounded-lg border px-3 py-2" />
      {state.error ? <p className="text-sm text-red-600">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="rounded-lg border px-4 py-2 font-medium">
        {pending ? "Signing in" : "Sign in"}
      </button>
    </form>
  );
}
```

- [ ] **Step 2: Implement `components/SignupForm.tsx`**

```tsx
"use client";

import { useActionState } from "react";
import { signUpAction } from "@/actions/auth";

export function SignupForm() {
  const [state, action, pending] = useActionState(signUpAction, { errors: [] as string[] });
  return (
    <form action={action} className="flex flex-col gap-3">
      <input name="name" required placeholder="Your name" className="rounded-lg border px-3 py-2" />
      <input name="email" type="email" required placeholder="you@example.com" className="rounded-lg border px-3 py-2" />
      <input name="password" type="password" required placeholder="Password (min 8 characters)" className="rounded-lg border px-3 py-2" />
      {state.errors.length > 0 ? (
        <ul className="text-sm text-red-600">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      <button type="submit" disabled={pending} className="rounded-lg border px-4 py-2 font-medium">
        {pending ? "Creating account" : "Create account"}
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Update `app/login/page.tsx`**

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn, auth } from "@/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-2xl font-bold">Welcome back</h1>
        <LoginForm />
        <div className="text-center text-sm opacity-60">or</div>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className="w-full rounded-lg border px-4 py-2" type="submit">
            Continue with Google
          </button>
        </form>
        <p className="text-center text-sm">
          New here? <Link className="underline" href="/signup">Create an account</Link>
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Implement `app/signup/page.tsx`**

```tsx
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { SignupForm } from "@/components/SignupForm";

export default async function SignupPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <div className="w-full max-w-sm space-y-6">
        <h1 className="text-2xl font-bold">Create your account</h1>
        <SignupForm />
        <p className="text-center text-sm">
          Already have an account? <Link className="underline" href="/login">Sign in</Link>
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit` and `npm run build` (both clean; `/login` and `/signup` present). Live check deferred.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: add email/password login and signup pages"
```

---

### Task E6: Remove the allow-list env + docs + full verification

**Files:** Modify `.env.local.example`, `lib/env.ts`, `README.md`

**Interfaces:** None (cleanup + docs).

- [ ] **Step 1: Remove `ALLOWED_EMAILS`**

- In `.env.local.example`, delete the `ALLOWED_EMAILS` key and its comment.
- In `lib/env.ts`, remove the `allowedEmails` getter (confirm nothing imports it anymore: `grep -rn allowedEmails` should return no app code after `auth.ts` was updated in E4).

- [ ] **Step 2: README note**

In `README.md`, under the features/configuration, add a short line that the app supports Google and email/password sign-in with open signup at `/signup`. No em-dashes.

- [ ] **Step 3: Full verification**

Run: `npm test && npx tsc --noEmit && npm run build`
Expected: all tests pass (v1 26 + E1 2 + E2 3 + E3 4 = 35, minus any adjustments), tsc clean, build clean with `/login` and `/signup` routes.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "chore: remove allow-list, document open signup"
```

---

## Self-Review Notes

- Spec coverage: data model (E2), signup (E3, E4, E5), login (E4, E5), credentials provider Node-only (E4), remove allow-list (E4, E6), tests (E1, E2, E3). All covered.
- Edge safety: the Credentials provider and bcrypt/db imports are added only in `auth.ts`; `auth.config.ts` and `middleware.ts` are untouched, preserving the v1 split.
- Deferred (documented in spec section 9): email verification, password reset, rate-limiting, cross-provider account linking.
