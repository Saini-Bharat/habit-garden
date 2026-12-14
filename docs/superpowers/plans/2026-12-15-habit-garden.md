# Habit Garden Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a personal, publicly-deployed habit tracker where the owner defines habits (checkbox or quantity-with-goal), logs them daily, and watches streaks on a combined today + month-calendar + per-habit heatmap view, with a stats dashboard.

**Architecture:** Next.js App Router app on Vercel. Pure logic (day-keys, streaks) lives in dependency-free modules in `lib/`. A thin Mongoose data-access layer is the only code that touches MongoDB for domain data. Server Components read; Server Actions mutate. Auth.js (Google) gates access with an email allow-list. Every domain document carries `userId` so opening to multiple users later is a config change.

**Tech Stack:** Next.js (App Router) + TypeScript + Tailwind CSS; MongoDB Atlas + Mongoose; Auth.js (NextAuth v5) Google provider + `@auth/mongodb-adapter`; Vitest + `mongodb-memory-server` for tests; deployed on Vercel.

## Global Constraints

- No em-dashes anywhere in code, copy, comments, or commit messages. Use commas, semicolons, parens, or colons.
- No vendor/AI branding anywhere (code, comments, copy, commit messages, UI). No "Co-Authored-By" trailers.
- `userId` is required on every `Habit` and `Log` document from day one.
- Day boundaries use a `"YYYY-MM-DD"` day-key computed in the user's local timezone. Never compare raw `Date` objects for "same day".
- One `Log` per `(userId, habitId, date)`, enforced by a unique compound index; all writes are upserts.
- v1 scope is Phases 0 through 4. Rest-days/streak-freeze, reminders, and open multi-user are explicitly out of scope for this plan.
- Conventional commit messages (`feat:`, `test:`, `chore:`, `docs:`). Commit after every passing step cycle.

---

## File Structure

```
habit-garden/
  auth.ts                              # Auth.js config: Google provider + allow-list callback
  middleware.ts                        # Redirect unauthenticated users to /login
  app/
    layout.tsx                         # Root layout, fonts, global shell
    globals.css                        # Tailwind + theme tokens
    page.tsx                           # Home: Today + month calendar + heatmaps
    login/page.tsx                     # Google sign-in
    habits/page.tsx                    # Manage habits (CRUD)
    stats/page.tsx                     # Stats dashboard
    api/auth/[...nextauth]/route.ts    # Auth.js route handlers
  lib/
    db.ts                              # Cached Mongoose connection
    env.ts                             # Typed env access
    models/habit.ts                    # Habit schema/model
    models/log.ts                      # Log schema/model
    date.ts                            # Pure: toDayKey, addDays, diffDays, monthGrid
    streaks.ts                         # Pure: currentStreak, bestStreak
    habits.ts                          # Data access: habit CRUD
    logs.ts                            # Data access: computeCompleted, upsertLog, queries
    stats.ts                           # Data access: aggregate stats per habit
  actions/
    habits.ts                          # Server Actions: create/update/archive/reorder
    logs.ts                            # Server Actions: setLog
  components/
    HabitRow.tsx                       # One habit in the Today list (checkbox or stepper)
    QuantityStepper.tsx                # Number input with +/- and goal display
    MonthCalendar.tsx                  # Month grid, marks per day, click to backfill
    HeatmapStrip.tsx                   # Compact per-habit heatmap + streak chip
    StreakChip.tsx                     # Flame + number
    HabitForm.tsx                      # Create/edit habit form
    DayEditor.tsx                      # Backfill editor for a selected past day
  test/
    setup-mongo.ts                     # mongodb-memory-server lifecycle for Vitest
  lib/date.test.ts
  lib/streaks.test.ts
  lib/logs.test.ts
  lib/habits.test.ts
  lib/stats.test.ts
  vitest.config.ts
  .env.local.example
  .gitignore
```

---

# PHASE 0: Scaffold, tooling, auth

Goal: a deployable Next.js app on Vercel that only the owner can sign into.

## Task 0.1: Scaffold the Next.js app

**Files:**
- Create: entire Next.js scaffold in `~/habit-garden` (preserving existing `docs/` and `.git/`).

**Interfaces:**
- Produces: a runnable `npm run dev` app; `app/`, `tsconfig.json`, `tailwind` config, `package.json`.

- [ ] **Step 1: Scaffold into the existing directory**

Run from `~/habit-garden`:
```bash
npx create-next-app@latest . \
  --ts --app --tailwind --eslint --src-dir=false \
  --import-alias "@/*" --use-npm --no-turbopack --yes
```
If it refuses because the directory is not empty, scaffold in a temp dir and copy:
```bash
npx create-next-app@latest /tmp/hg --ts --app --tailwind --eslint \
  --src-dir=false --import-alias "@/*" --use-npm --no-turbopack --yes
cp -R /tmp/hg/. ~/habit-garden/ && rm -rf /tmp/hg ~/habit-garden/.git-tmp
```
(The existing `.git/` and `docs/` must remain. Do not overwrite them.)

- [ ] **Step 2: Verify it runs**

Run: `cd ~/habit-garden && npm run dev` (then stop it with Ctrl-C after it boots)
Expected: dev server boots at `http://localhost:3000` with no errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: scaffold Next.js app with TypeScript and Tailwind"
```

## Task 0.2: Testing setup (Vitest + in-memory Mongo)

**Files:**
- Create: `vitest.config.ts`, `test/setup-mongo.ts`
- Modify: `package.json` (scripts + devDeps)

**Interfaces:**
- Produces: `npm test` runs Vitest; `test/setup-mongo.ts` exports `startMongo()`/`stopMongo()` returning a connection URI for data-layer tests.

- [ ] **Step 1: Install dev dependencies**

```bash
npm i -D vitest @vitest/coverage-v8 mongodb-memory-server
```

- [ ] **Step 2: Create `vitest.config.ts`**

```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    globals: true,
    testTimeout: 30000,
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
});
```

- [ ] **Step 3: Create `test/setup-mongo.ts`**

```ts
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongod: MongoMemoryServer | null = null;

export async function startMongo(): Promise<void> {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
}

export async function stopMongo(): Promise<void> {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
  mongod = null;
}

export async function clearCollections(): Promise<void> {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}
```

- [ ] **Step 4: Add test script to `package.json`**

Add under `"scripts"`:
```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 5: Verify Vitest runs (no tests yet is OK)**

Run: `npm test`
Expected: Vitest runs and reports "No test files found" (exit without error is acceptable) or passes zero tests.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: add Vitest and in-memory Mongo test harness"
```

## Task 0.3: Env, gitignore, and typed env access

**Files:**
- Create: `.env.local.example`, `lib/env.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `lib/env.ts` exporting `env` with typed getters `env.mongodbUri`, `env.allowedEmails` (string[]).

- [ ] **Step 1: Ensure `.gitignore` excludes secrets and build output**

Confirm `.gitignore` contains (append if missing):
```
.env
.env.local
.env*.local
node_modules
.next
coverage
```

- [ ] **Step 2: Create `.env.local.example`**

```
# MongoDB Atlas connection string
MONGODB_URI=

# Auth.js
AUTH_SECRET=
AUTH_URL=http://localhost:3000

# Google OAuth credentials
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

# Comma-separated list of emails allowed to sign in (v1 = just the owner)
ALLOWED_EMAILS=
```

- [ ] **Step 3: Create `lib/env.ts`**

```ts
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var: ${name}`);
  return value;
}

export const env = {
  get mongodbUri(): string {
    return required("MONGODB_URI");
  },
  get allowedEmails(): string[] {
    return (process.env.ALLOWED_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  },
};
```

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: add env example, gitignore rules, typed env access"
```

## Task 0.4: OWNER SETUP (MongoDB Atlas + Google OAuth)

This task is manual and requires the owner's accounts. The implementer pauses and gives the owner these exact instructions, then waits for the values.

- [ ] **Step 1: MongoDB Atlas**
  1. Create a free M0 cluster at https://cloud.mongodb.com.
  2. Database Access: create a db user with a password.
  3. Network Access: allow `0.0.0.0/0` (or Vercel egress ranges).
  4. Copy the connection string (SRV) and append a db name, for example `/habitgarden`.
  5. Put it in `.env.local` as `MONGODB_URI`.

- [ ] **Step 2: Google OAuth**
  1. Go to https://console.cloud.google.com → APIs & Services → Credentials.
  2. Configure the OAuth consent screen (External; add your email as a test user).
  3. Create an OAuth client ID (type: Web application).
  4. Authorized redirect URI (local): `http://localhost:3000/api/auth/callback/google`.
  5. Copy client id/secret into `.env.local` as `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.

- [ ] **Step 3: Auth secret and allow-list**

```bash
cd ~/habit-garden && npx auth secret
```
Copy the printed value into `.env.local` as `AUTH_SECRET`, and set `ALLOWED_EMAILS` to the owner's Google email.

- [ ] **Step 4: Confirm `.env.local` is complete**

Expected: `MONGODB_URI`, `AUTH_SECRET`, `AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `ALLOWED_EMAILS` all set. No commit (the file is gitignored).

## Task 0.5: Auth.js with Google and allow-list

**Files:**
- Create: `auth.ts`, `app/api/auth/[...nextauth]/route.ts`, `middleware.ts`, `app/login/page.tsx`
- Modify: `package.json` (deps)

**Interfaces:**
- Produces: `auth()` (server session getter), `signIn`/`signOut`, exported from `auth.ts`. `ownerUserId()` helper returns the signed-in user id for data queries.

- [ ] **Step 1: Install auth deps**

```bash
npm i next-auth@beta @auth/mongodb-adapter mongodb mongoose
```

- [ ] **Step 2: Create a MongoClient promise for the adapter in `lib/db.ts`**

```ts
import mongoose from "mongoose";
import { MongoClient } from "mongodb";
import { env } from "./env";

type Cached = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
const globalCache = globalThis as unknown as { _mongoose?: Cached; _mongoClient?: Promise<MongoClient> };

export async function connectDb(): Promise<typeof mongoose> {
  const cache = globalCache._mongoose ?? (globalCache._mongoose = { conn: null, promise: null });
  if (cache.conn) return cache.conn;
  if (!cache.promise) cache.promise = mongoose.connect(env.mongodbUri);
  cache.conn = await cache.promise;
  return cache.conn;
}

export function mongoClientPromise(): Promise<MongoClient> {
  if (!globalCache._mongoClient) {
    globalCache._mongoClient = new MongoClient(env.mongodbUri).connect();
  }
  return globalCache._mongoClient;
}
```

- [ ] **Step 3: Create `auth.ts`**

```ts
import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { mongoClientPromise } from "@/lib/db";
import { env } from "@/lib/env";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: MongoDBAdapter(mongoClientPromise()),
  providers: [Google],
  session: { strategy: "jwt" },
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user;
    },
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      return !!email && env.allowedEmails.includes(email);
    },
    async jwt({ token, user }) {
      if (user) token.uid = user.id;
      return token;
    },
    async session({ session, token }) {
      if (token.uid) (session.user as { id?: string }).id = token.uid as string;
      return session;
    },
  },
  pages: { signIn: "/login" },
});

export async function ownerUserId(): Promise<string | null> {
  const session = await auth();
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}
```

- [ ] **Step 4: Create `app/api/auth/[...nextauth]/route.ts`**

```ts
import { handlers } from "@/auth";
export const { GET, POST } = handlers;
```

- [ ] **Step 5: Create `middleware.ts`**

```ts
export { auth as middleware } from "@/auth";

export const config = {
  matcher: ["/((?!api/auth|login|_next/static|_next/image|favicon.ico).*)"],
};
```

- [ ] **Step 6: Create `app/login/page.tsx`**

```tsx
import { signIn, auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/");
  return (
    <main className="min-h-dvh grid place-items-center p-8">
      <form
        action={async () => {
          "use server";
          await signIn("google", { redirectTo: "/" });
        }}
      >
        <button className="rounded-xl border px-6 py-3 text-lg" type="submit">
          Sign in with Google
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 7: Manual verification**

Run `npm run dev`, open `http://localhost:3000`. Expected: redirected to `/login`. Sign in with the allow-listed Google account succeeds and lands on `/`. Signing in with a non-allow-listed account is rejected.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: add Google auth with email allow-list and route protection"
```

## Task 0.6: OWNER SETUP (GitHub repo + Vercel)

Manual. Pause and give the owner these steps.

- [ ] **Step 1: Create the public GitHub repo and push**

```bash
cd ~/habit-garden
gh repo create habit-garden --public --source=. --remote=origin --push
```

- [ ] **Step 2: Create the Vercel project**

```bash
npx vercel@latest link
npx vercel@latest env add MONGODB_URI
npx vercel@latest env add AUTH_SECRET
npx vercel@latest env add GOOGLE_CLIENT_ID
npx vercel@latest env add GOOGLE_CLIENT_SECRET
npx vercel@latest env add ALLOWED_EMAILS
```
(Set each for Production and Preview. `AUTH_URL` on Vercel should be the deployment URL; Auth.js v5 infers it from `VERCEL_URL` in most cases, so leave it unset there unless sign-in callback fails.)

- [ ] **Step 3: Add the production redirect URI to Google**

In the Google OAuth client, add `https://<your-vercel-domain>/api/auth/callback/google`.

- [ ] **Step 4: Deploy and verify**

```bash
npx vercel@latest --prod
```
Expected: the deployed URL redirects to `/login` and the owner can sign in.

---

# PHASE 1: Habit CRUD

Goal: create, edit, archive, and reorder habits of both types.

## Task 1.1: Habit model

**Files:**
- Create: `lib/models/habit.ts`

**Interfaces:**
- Produces: `Habit` Mongoose model with fields `userId, name, emoji?, color?, type, unit?, goal?, order, archived` plus timestamps. `HabitDoc` type.

- [ ] **Step 1: Create `lib/models/habit.ts`**

```ts
import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const HabitSchema = new Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true },
    emoji: { type: String },
    color: { type: String },
    type: { type: String, enum: ["checkbox", "quantity"], required: true },
    unit: { type: String },
    goal: { type: Number, min: 0 },
    order: { type: Number, default: 0 },
    archived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export type HabitDoc = InferSchemaType<typeof HabitSchema> & { _id: string };
export const Habit: Model<HabitDoc> =
  (models.Habit as Model<HabitDoc>) || model<HabitDoc>("Habit", HabitSchema);
```

- [ ] **Step 2: Commit**

```bash
git add -A
git commit -m "feat: add Habit model"
```

## Task 1.2: Habit data-access layer (TDD)

**Files:**
- Create: `lib/habits.ts`, `lib/habits.test.ts`

**Interfaces:**
- Produces:
  - `createHabit(input: NewHabit): Promise<Habit>` where `NewHabit = { userId: string; name: string; type: "checkbox" | "quantity"; emoji?: string; color?: string; unit?: string; goal?: number }`
  - `listHabits(userId: string, opts?: { includeArchived?: boolean }): Promise<Habit[]>` sorted by `order` then `createdAt`
  - `updateHabit(userId: string, id: string, patch: Partial<NewHabit>): Promise<Habit | null>`
  - `setArchived(userId: string, id: string, archived: boolean): Promise<Habit | null>`
  - `reorderHabits(userId: string, orderedIds: string[]): Promise<void>`
  - `Habit` plain-object type (serialized, `_id` as string)

- [ ] **Step 1: Write the failing test**

`lib/habits.test.ts`:
```ts
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { createHabit, listHabits, updateHabit, setArchived, reorderHabits } from "@/lib/habits";

const USER = "u1";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("habits data layer", () => {
  it("creates and lists habits for a user", async () => {
    await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await createHabit({ userId: USER, name: "Flute", type: "quantity", unit: "min", goal: 20 });
    const list = await listHabits(USER);
    expect(list.map((h) => h.name)).toEqual(["German", "Flute"]);
    expect(list[1].goal).toBe(20);
  });

  it("isolates habits by user", async () => {
    await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await createHabit({ userId: "u2", name: "Other", type: "checkbox" });
    const list = await listHabits(USER);
    expect(list).toHaveLength(1);
  });

  it("updates a habit only for its owner", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    const updated = await updateHabit(USER, h._id, { name: "German A1" });
    expect(updated?.name).toBe("German A1");
    const wrongOwner = await updateHabit("u2", h._id, { name: "hijack" });
    expect(wrongOwner).toBeNull();
  });

  it("archives and hides by default", async () => {
    const h = await createHabit({ userId: USER, name: "German", type: "checkbox" });
    await setArchived(USER, h._id, true);
    expect(await listHabits(USER)).toHaveLength(0);
    expect(await listHabits(USER, { includeArchived: true })).toHaveLength(1);
  });

  it("reorders habits", async () => {
    const a = await createHabit({ userId: USER, name: "A", type: "checkbox" });
    const b = await createHabit({ userId: USER, name: "B", type: "checkbox" });
    await reorderHabits(USER, [b._id, a._id]);
    const list = await listHabits(USER);
    expect(list.map((h) => h.name)).toEqual(["B", "A"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/habits.test.ts`
Expected: FAIL (module `@/lib/habits` not found).

- [ ] **Step 3: Implement `lib/habits.ts`**

```ts
import { connectDb } from "./db";
import { Habit as HabitModel } from "./models/habit";

export type HabitType = "checkbox" | "quantity";

export type NewHabit = {
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
};

export type Habit = {
  _id: string;
  userId: string;
  name: string;
  type: HabitType;
  emoji?: string;
  color?: string;
  unit?: string;
  goal?: number;
  order: number;
  archived: boolean;
};

function serialize(doc: Record<string, unknown>): Habit {
  return {
    _id: String(doc._id),
    userId: String(doc.userId),
    name: doc.name as string,
    type: doc.type as HabitType,
    emoji: doc.emoji as string | undefined,
    color: doc.color as string | undefined,
    unit: doc.unit as string | undefined,
    goal: doc.goal as number | undefined,
    order: (doc.order as number) ?? 0,
    archived: Boolean(doc.archived),
  };
}

export async function createHabit(input: NewHabit): Promise<Habit> {
  await connectDb();
  const count = await HabitModel.countDocuments({ userId: input.userId });
  const doc = await HabitModel.create({ ...input, order: count });
  return serialize(doc.toObject());
}

export async function listHabits(
  userId: string,
  opts: { includeArchived?: boolean } = {}
): Promise<Habit[]> {
  await connectDb();
  const filter: Record<string, unknown> = { userId };
  if (!opts.includeArchived) filter.archived = { $ne: true };
  const docs = await HabitModel.find(filter).sort({ order: 1, createdAt: 1 }).lean();
  return docs.map((d) => serialize(d as Record<string, unknown>));
}

export async function updateHabit(
  userId: string,
  id: string,
  patch: Partial<NewHabit>
): Promise<Habit | null> {
  await connectDb();
  const safe: Partial<NewHabit> = { ...patch };
  delete (safe as { userId?: string }).userId;
  if (Object.keys(safe).length === 0) {
    const current = await HabitModel.findOne({ _id: id, userId }).lean();
    return current ? serialize(current as Record<string, unknown>) : null;
  }
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: safe },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function setArchived(
  userId: string,
  id: string,
  archived: boolean
): Promise<Habit | null> {
  await connectDb();
  const doc = await HabitModel.findOneAndUpdate(
    { _id: id, userId },
    { $set: { archived } },
    { new: true }
  ).lean();
  return doc ? serialize(doc as Record<string, unknown>) : null;
}

export async function reorderHabits(userId: string, orderedIds: string[]): Promise<void> {
  await connectDb();
  await Promise.all(
    orderedIds.map((id, index) =>
      HabitModel.updateOne({ _id: id, userId }, { $set: { order: index } })
    )
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- lib/habits.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add habit data-access layer with user isolation"
```

## Task 1.3: Habit Server Actions

**Files:**
- Create: `actions/habits.ts`

**Interfaces:**
- Consumes: `ownerUserId()` from `@/auth`; `createHabit/updateHabit/setArchived/reorderHabits` from `@/lib/habits`.
- Produces: Server Actions `createHabitAction(formData)`, `updateHabitAction(id, formData)`, `archiveHabitAction(id, archived)`, `reorderHabitsAction(orderedIds)`. Each calls `revalidatePath("/")` and `revalidatePath("/habits")`.

- [ ] **Step 1: Implement `actions/habits.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { ownerUserId } from "@/auth";
import { createHabit, updateHabit, setArchived, reorderHabits, type HabitType } from "@/lib/habits";

async function requireUser(): Promise<string> {
  const uid = await ownerUserId();
  if (!uid) throw new Error("Not authenticated");
  return uid;
}

function parseHabit(formData: FormData) {
  const type = String(formData.get("type")) as HabitType;
  const goalRaw = formData.get("goal");
  return {
    name: String(formData.get("name") ?? "").trim(),
    type,
    emoji: (formData.get("emoji") as string) || undefined,
    color: (formData.get("color") as string) || undefined,
    unit: type === "quantity" ? (formData.get("unit") as string) || undefined : undefined,
    goal: type === "quantity" && goalRaw ? Number(goalRaw) : undefined,
  };
}

export async function createHabitAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const input = parseHabit(formData);
  if (!input.name) throw new Error("Name is required");
  await createHabit({ userId, ...input });
  revalidatePath("/");
  revalidatePath("/habits");
}

export async function updateHabitAction(id: string, formData: FormData): Promise<void> {
  const userId = await requireUser();
  await updateHabit(userId, id, parseHabit(formData));
  revalidatePath("/");
  revalidatePath("/habits");
}

export async function archiveHabitAction(id: string, archived: boolean): Promise<void> {
  const userId = await requireUser();
  await setArchived(userId, id, archived);
  revalidatePath("/");
  revalidatePath("/habits");
}

export async function reorderHabitsAction(orderedIds: string[]): Promise<void> {
  const userId = await requireUser();
  await reorderHabits(userId, orderedIds);
  revalidatePath("/");
  revalidatePath("/habits");
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add habit server actions"
```

## Task 1.4: Habit form + manage page

**Files:**
- Create: `components/HabitForm.tsx`, `app/habits/page.tsx`

**Interfaces:**
- Consumes: `listHabits` from `@/lib/habits`; actions from `@/actions/habits`.
- Produces: `/habits` renders the habit list with create/edit/archive controls. `HabitForm` toggles unit/goal fields when type is `quantity`.

- [ ] **Step 1: Implement `components/HabitForm.tsx`**

```tsx
"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";

export function HabitForm({
  action,
  initial,
  submitLabel,
}: {
  action: (formData: FormData) => void;
  initial?: Partial<Habit>;
  submitLabel: string;
}) {
  const [type, setType] = useState(initial?.type ?? "checkbox");
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input name="emoji" defaultValue={initial?.emoji ?? ""} placeholder="emoji" className="w-16 rounded-lg border px-2 py-2" />
      <input name="name" defaultValue={initial?.name ?? ""} placeholder="Habit name" required className="min-w-48 flex-1 rounded-lg border px-3 py-2" />
      <select name="type" value={type} onChange={(e) => setType(e.target.value as Habit["type"])} className="rounded-lg border px-3 py-2">
        <option value="checkbox">Checkbox</option>
        <option value="quantity">Quantity</option>
      </select>
      {type === "quantity" && (
        <>
          <input name="unit" defaultValue={initial?.unit ?? ""} placeholder="unit (min, reps)" className="w-32 rounded-lg border px-3 py-2" />
          <input name="goal" type="number" min={0} defaultValue={initial?.goal ?? ""} placeholder="daily goal" className="w-28 rounded-lg border px-3 py-2" />
        </>
      )}
      <input name="color" type="color" defaultValue={initial?.color ?? "#7c9c6a"} className="h-10 w-12 rounded-lg border" />
      <button type="submit" className="rounded-lg border px-4 py-2 font-medium">{submitLabel}</button>
    </form>
  );
}
```

- [ ] **Step 2: Implement `app/habits/page.tsx`**

```tsx
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { createHabitAction, archiveHabitAction } from "@/actions/habits";
import { HabitForm } from "@/components/HabitForm";
import { redirect } from "next/navigation";

export default async function HabitsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");
  const habits = await listHabits(userId, { includeArchived: true });

  return (
    <main className="mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-2xl font-bold">Your habits</h1>
      <section className="mb-8 rounded-2xl border p-4">
        <h2 className="mb-3 font-semibold">Add a habit</h2>
        <HabitForm action={createHabitAction} submitLabel="Add" />
      </section>
      <ul className="space-y-2">
        {habits.map((h) => (
          <li key={h._id} className="flex items-center justify-between rounded-xl border px-4 py-3" style={{ opacity: h.archived ? 0.5 : 1 }}>
            <span>{h.emoji} {h.name} {h.type === "quantity" && <em className="text-sm opacity-70">({h.goal ?? "no"} {h.unit})</em>}</span>
            <form action={archiveHabitAction.bind(null, h._id, !h.archived)}>
              <button className="text-sm underline" type="submit">{h.archived ? "Unarchive" : "Archive"}</button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

- [ ] **Step 3: Manual verification**

Run `npm run dev`, sign in, visit `/habits`. Expected: add a checkbox habit and a quantity habit (unit/goal fields appear); both show in the list; archive toggles them.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add habit management page and form"
```

---

# PHASE 2: Today logging + streaks

Goal: log today's habits (check or quantity) and see current/best streaks.

## Task 2.1: Date helpers (TDD)

**Files:**
- Create: `lib/date.ts`, `lib/date.test.ts`

**Interfaces:**
- Produces:
  - `toDayKey(date: Date): string` returns `"YYYY-MM-DD"` from local date parts
  - `addDays(key: string, n: number): string`
  - `diffDays(a: string, b: string): number` (b minus a, in days)
  - `monthGrid(year: number, month1to12: number): (string | null)[][]` rows of 7, Sunday-first, nulls for padding

- [ ] **Step 1: Write the failing test**

`lib/date.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { toDayKey, addDays, diffDays, monthGrid } from "@/lib/date";

describe("date helpers", () => {
  it("formats a day key from local parts", () => {
    expect(toDayKey(new Date(2026, 11, 15))).toBe("2026-12-15");
    expect(toDayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("adds and subtracts days across month boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("computes day differences", () => {
    expect(diffDays("2026-12-15", "2026-12-18")).toBe(3);
    expect(diffDays("2026-12-18", "2026-12-15")).toBe(-3);
  });

  it("builds a Sunday-first month grid with padding", () => {
    const grid = monthGrid(2026, 12); // Dec 1 2026 is a Tuesday
    expect(grid[0].slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
    expect(grid[0]).toHaveLength(7);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/date.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/date.ts`**

```ts
export function toDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + n);
  return toDayKey(dt);
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const da = Date.UTC(ay, am - 1, ad);
  const db = Date.UTC(by, bm - 1, bd);
  return Math.round((db - da) / 86_400_000);
}

export function monthGrid(year: number, month1to12: number): (string | null)[][] {
  const first = new Date(year, month1to12 - 1, 1);
  const daysInMonth = new Date(year, month1to12, 0).getDate();
  const lead = first.getDay(); // 0 = Sunday
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toDayKey(new Date(year, month1to12 - 1, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- lib/date.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add pure date helpers"
```

## Task 2.2: Streak logic (TDD)

**Files:**
- Create: `lib/streaks.ts`, `lib/streaks.test.ts`

**Interfaces:**
- Consumes: `addDays` from `@/lib/date`.
- Produces:
  - `currentStreak(completedKeys: string[], todayKey: string): number` (today not yet done does not break the streak; counts back from yesterday in that case)
  - `bestStreak(completedKeys: string[]): number`

- [ ] **Step 1: Write the failing test**

`lib/streaks.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { currentStreak, bestStreak } from "@/lib/streaks";

describe("streaks", () => {
  it("counts a current streak ending today", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14", "2026-12-15"], "2026-12-15")).toBe(3);
  });

  it("does not break today's streak when today is not yet logged", () => {
    expect(currentStreak(["2026-12-13", "2026-12-14"], "2026-12-15")).toBe(2);
  });

  it("returns 0 when the last completed day is older than yesterday", () => {
    expect(currentStreak(["2026-12-10"], "2026-12-15")).toBe(0);
  });

  it("ignores duplicate keys", () => {
    expect(currentStreak(["2026-12-15", "2026-12-15", "2026-12-14"], "2026-12-15")).toBe(2);
  });

  it("finds the best streak across gaps", () => {
    expect(bestStreak(["2026-12-01", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-07"])).toBe(3);
  });

  it("returns 0 for no data", () => {
    expect(bestStreak([])).toBe(0);
    expect(currentStreak([], "2026-12-15")).toBe(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/streaks.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/streaks.ts`**

```ts
import { addDays } from "./date";

export function bestStreak(completedKeys: string[]): number {
  const sorted = [...new Set(completedKeys)].sort();
  if (sorted.length === 0) return 0;
  let best = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = addDays(sorted[i - 1], 1) === sorted[i] ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

export function currentStreak(completedKeys: string[], todayKey: string): number {
  const set = new Set(completedKeys);
  let cursor = set.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- lib/streaks.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add streak computation"
```

## Task 2.3: Log model and data layer (TDD)

**Files:**
- Create: `lib/models/log.ts`, `lib/logs.ts`, `lib/logs.test.ts`

**Interfaces:**
- Produces:
  - `computeCompleted(type: "checkbox" | "quantity", value: boolean | number, goal?: number): boolean` (pure)
  - `setLog(input: { userId: string; habitId: string; date: string; type: "checkbox" | "quantity"; value: boolean | number; goal?: number }): Promise<LogEntry>` (upsert)
  - `getLogsInRange(userId: string, from: string, to: string): Promise<LogEntry[]>`
  - `getCompletedKeys(userId: string, habitId: string): Promise<string[]>`
  - `LogEntry = { _id: string; habitId: string; date: string; value: boolean | number; completed: boolean }`

- [ ] **Step 1: Create `lib/models/log.ts`**

```ts
import { Schema, model, models, type Model } from "mongoose";

export type LogDoc = {
  _id: string;
  userId: string;
  habitId: string;
  date: string;
  value: boolean | number;
  completed: boolean;
};

const LogSchema = new Schema(
  {
    userId: { type: String, required: true },
    habitId: { type: String, required: true, index: true },
    date: { type: String, required: true },
    value: { type: Schema.Types.Mixed, required: true },
    completed: { type: Boolean, required: true },
  },
  { timestamps: true }
);

LogSchema.index({ userId: 1, habitId: 1, date: 1 }, { unique: true });

export const Log: Model<LogDoc> =
  (models.Log as Model<LogDoc>) || model<LogDoc>("Log", LogSchema);
```

- [ ] **Step 2: Write the failing test**

`lib/logs.test.ts`:
```ts
import { beforeAll, afterAll, afterEach, describe, expect, it } from "vitest";
import { startMongo, stopMongo, clearCollections } from "@/test/setup-mongo";
import { computeCompleted, setLog, getLogsInRange, getCompletedKeys } from "@/lib/logs";

const U = "u1";
const H = "h1";

beforeAll(startMongo);
afterAll(stopMongo);
afterEach(clearCollections);

describe("computeCompleted", () => {
  it("checkbox is completed only when true", () => {
    expect(computeCompleted("checkbox", true)).toBe(true);
    expect(computeCompleted("checkbox", false)).toBe(false);
  });
  it("quantity with goal needs to meet the goal", () => {
    expect(computeCompleted("quantity", 20, 20)).toBe(true);
    expect(computeCompleted("quantity", 19, 20)).toBe(false);
  });
  it("quantity without goal is completed when above zero", () => {
    expect(computeCompleted("quantity", 1)).toBe(true);
    expect(computeCompleted("quantity", 0)).toBe(false);
  });
});

describe("logs data layer", () => {
  it("upserts one log per habit per day", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: true });
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: false });
    const logs = await getLogsInRange(U, "2026-12-01", "2026-12-31");
    expect(logs).toHaveLength(1);
    expect(logs[0].completed).toBe(false);
  });

  it("stores quantity completion against the goal", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "quantity", value: 25, goal: 20 });
    const [log] = await getLogsInRange(U, "2026-12-15", "2026-12-15");
    expect(log.value).toBe(25);
    expect(log.completed).toBe(true);
  });

  it("returns only completed day keys for a habit", async () => {
    await setLog({ userId: U, habitId: H, date: "2026-12-14", type: "checkbox", value: true });
    await setLog({ userId: U, habitId: H, date: "2026-12-15", type: "checkbox", value: false });
    const keys = await getCompletedKeys(U, H);
    expect(keys).toEqual(["2026-12-14"]);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `npm test -- lib/logs.test.ts`
Expected: FAIL (module `@/lib/logs` not found).

- [ ] **Step 4: Implement `lib/logs.ts`**

```ts
import { connectDb } from "./db";
import { Log } from "./models/log";
import type { HabitType } from "./habits";

export type LogEntry = {
  _id: string;
  habitId: string;
  date: string;
  value: boolean | number;
  completed: boolean;
};

export function computeCompleted(
  type: HabitType,
  value: boolean | number,
  goal?: number
): boolean {
  if (type === "checkbox") return value === true;
  const amount = Number(value) || 0;
  return goal ? amount >= goal : amount > 0;
}

function serialize(doc: Record<string, unknown>): LogEntry {
  return {
    _id: String(doc._id),
    habitId: String(doc.habitId),
    date: doc.date as string,
    value: doc.value as boolean | number,
    completed: Boolean(doc.completed),
  };
}

export async function setLog(input: {
  userId: string;
  habitId: string;
  date: string;
  type: HabitType;
  value: boolean | number;
  goal?: number;
}): Promise<LogEntry> {
  await connectDb();
  const completed = computeCompleted(input.type, input.value, input.goal);
  const doc = await Log.findOneAndUpdate(
    { userId: input.userId, habitId: input.habitId, date: input.date },
    { $set: { value: input.value, completed } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();
  return serialize(doc as Record<string, unknown>);
}

export async function getLogsInRange(
  userId: string,
  from: string,
  to: string
): Promise<LogEntry[]> {
  await connectDb();
  const docs = await Log.find({ userId, date: { $gte: from, $lte: to } }).lean();
  return docs.map((d) => serialize(d as Record<string, unknown>));
}

export async function getCompletedKeys(userId: string, habitId: string): Promise<string[]> {
  await connectDb();
  const docs = await Log.find({ userId, habitId, completed: true }).select("date").sort({ date: 1 }).lean();
  return docs.map((d) => (d as { date: string }).date);
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- lib/logs.test.ts`
Expected: PASS (6 tests).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add Log model and logging data layer"
```

## Task 2.4: Log Server Action

**Files:**
- Create: `actions/logs.ts`

**Interfaces:**
- Consumes: `ownerUserId()`; `setLog` from `@/lib/logs`.
- Produces: `setLogAction(input: { habitId: string; date: string; type: HabitType; value: boolean | number; goal?: number }): Promise<void>` that revalidates `/` and `/stats`.

- [ ] **Step 1: Implement `actions/logs.ts`**

```ts
"use server";

import { revalidatePath } from "next/cache";
import { ownerUserId } from "@/auth";
import { setLog } from "@/lib/logs";
import type { HabitType } from "@/lib/habits";

export async function setLogAction(input: {
  habitId: string;
  date: string;
  type: HabitType;
  value: boolean | number;
  goal?: number;
}): Promise<void> {
  const userId = await ownerUserId();
  if (!userId) throw new Error("Not authenticated");
  await setLog({ userId, ...input });
  revalidatePath("/");
  revalidatePath("/stats");
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add log server action"
```

## Task 2.5: Today list with inline controls

**Files:**
- Create: `components/StreakChip.tsx`, `components/QuantityStepper.tsx`, `components/HabitRow.tsx`
- Modify: `app/page.tsx` (replace scaffold content)

**Interfaces:**
- Consumes: `listHabits`, `getLogsInRange`, `getCompletedKeys`, `currentStreak`, `toDayKey`, `setLogAction`.
- Produces: Home page listing today's habits. `HabitRow` renders a toggle (checkbox) or `QuantityStepper` (quantity) and calls `setLogAction`; shows a `StreakChip`.

- [ ] **Step 1: Implement `components/StreakChip.tsx`**

```tsx
export function StreakChip({ days }: { days: number }) {
  if (days <= 0) return <span className="text-sm opacity-50">no streak yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold" title="current streak">
      <span aria-hidden>🔥</span>
      {days}
    </span>
  );
}
```

- [ ] **Step 2: Implement `components/QuantityStepper.tsx`**

```tsx
"use client";

import { useState, useTransition } from "react";

export function QuantityStepper({
  value,
  goal,
  unit,
  onChange,
}: {
  value: number;
  goal?: number;
  unit?: string;
  onChange: (next: number) => Promise<void>;
}) {
  const [amount, setAmount] = useState(value);
  const [pending, startTransition] = useTransition();

  function commit(next: number) {
    const clamped = Math.max(0, next);
    setAmount(clamped);
    startTransition(() => {
      void onChange(clamped);
    });
  }

  const hit = goal ? amount >= goal : amount > 0;
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label="decrease" className="h-8 w-8 rounded-lg border" onClick={() => commit(amount - 1)}>-</button>
      <span className={`min-w-16 text-center ${hit ? "font-semibold" : ""}`}>
        {amount}{goal ? ` / ${goal}` : ""} {unit}
      </span>
      <button type="button" aria-label="increase" className="h-8 w-8 rounded-lg border" onClick={() => commit(amount + 1)}>+</button>
      {pending && <span className="text-xs opacity-50">saving</span>}
    </div>
  );
}
```

- [ ] **Step 3: Implement `components/HabitRow.tsx`**

```tsx
"use client";

import { useTransition } from "react";
import type { Habit } from "@/lib/habits";
import { setLogAction } from "@/actions/logs";
import { QuantityStepper } from "./QuantityStepper";
import { StreakChip } from "./StreakChip";

export function HabitRow({
  habit,
  date,
  todayValue,
  streak,
}: {
  habit: Habit;
  date: string;
  todayValue: boolean | number | null;
  streak: number;
}) {
  const [pending, startTransition] = useTransition();

  function save(value: boolean | number) {
    startTransition(() => {
      void setLogAction({ habitId: habit._id, date, type: habit.type, value, goal: habit.goal });
    });
  }

  return (
    <li className="flex items-center justify-between rounded-2xl border px-4 py-3" style={{ borderColor: habit.color ?? undefined }}>
      <div className="flex items-center gap-3">
        <span className="text-xl">{habit.emoji}</span>
        <span className="font-medium">{habit.name}</span>
      </div>
      <div className="flex items-center gap-4">
        <StreakChip days={streak} />
        {habit.type === "checkbox" ? (
          <button
            type="button"
            aria-pressed={todayValue === true}
            className={`h-9 w-9 rounded-full border text-lg ${todayValue === true ? "bg-black text-white" : ""}`}
            disabled={pending}
            onClick={() => save(todayValue === true ? false : true)}
          >
            ✓
          </button>
        ) : (
          <QuantityStepper
            value={typeof todayValue === "number" ? todayValue : 0}
            goal={habit.goal}
            unit={habit.unit}
            onChange={async (next) => save(next)}
          />
        )}
      </div>
    </li>
  );
}
```

- [ ] **Step 4: Implement `app/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { getLogsInRange, getCompletedKeys } from "@/lib/logs";
import { currentStreak } from "@/lib/streaks";
import { toDayKey } from "@/lib/date";
import { HabitRow } from "@/components/HabitRow";

export default async function HomePage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const today = toDayKey(new Date());
  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));

  const streaks = await Promise.all(
    habits.map(async (h) => [h._id, currentStreak(await getCompletedKeys(userId, h._id), today)] as const)
  );
  const streakByHabit = new Map(streaks);

  return (
    <main className="mx-auto max-w-2xl p-6">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Today</h1>
        <nav className="flex gap-4 text-sm underline">
          <Link href="/stats">Stats</Link>
          <Link href="/habits">Habits</Link>
        </nav>
      </header>
      {habits.length === 0 ? (
        <p className="opacity-70">No habits yet. <Link className="underline" href="/habits">Add your first one.</Link></p>
      ) : (
        <ul className="space-y-3">
          {habits.map((h) => (
            <HabitRow
              key={h._id}
              habit={h}
              date={today}
              todayValue={valueByHabit.get(h._id) ?? null}
              streak={streakByHabit.get(h._id) ?? 0}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
```

- [ ] **Step 5: Manual verification**

Run `npm run dev`, sign in. Expected: today's habits list; checking a checkbox persists after refresh; the quantity stepper saves; streak chip shows 1 after first completion, then grows on consecutive days (test by temporarily backfilling once Phase 3 lands, or trust the unit tests for now).

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: add today list with checkbox and quantity logging"
```

---

# PHASE 3: Calendar, heatmap, backfill

Goal: a month calendar and per-habit heatmap on the home page, with click-to-edit any past day.

## Task 3.1: Month calendar component

**Files:**
- Create: `components/MonthCalendar.tsx`

**Interfaces:**
- Consumes: `monthGrid` from `@/lib/date`.
- Produces: `MonthCalendar({ year, month, completedByDay, onPick })` where `completedByDay: Record<string, number>` maps a day-key to how many habits were completed that day; `onPick(dayKey)` fires on cell click.

- [ ] **Step 1: Implement `components/MonthCalendar.tsx`**

```tsx
"use client";

import { monthGrid } from "@/lib/date";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function MonthCalendar({
  year,
  month,
  completedByDay,
  total,
  onPick,
}: {
  year: number;
  month: number;
  completedByDay: Record<string, number>;
  total: number;
  onPick: (dayKey: string) => void;
}) {
  const grid = monthGrid(year, month);
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-2 grid grid-cols-7 text-center text-xs opacity-60">
        {WEEKDAYS.map((d, i) => <div key={i}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {grid.flat().map((key, i) =>
          key === null ? (
            <div key={i} />
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              className="aspect-square rounded-lg border text-xs"
              style={{
                opacity: 0.35 + 0.65 * (total ? (completedByDay[key] ?? 0) / total : 0),
                background: (completedByDay[key] ?? 0) > 0 ? "#7c9c6a" : "transparent",
              }}
              title={`${key}: ${completedByDay[key] ?? 0}/${total}`}
            >
              {Number(key.slice(-2))}
            </button>
          )
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add month calendar component"
```

## Task 3.2: Heatmap strip component

**Files:**
- Create: `components/HeatmapStrip.tsx`

**Interfaces:**
- Consumes: `addDays`, `toDayKey` from `@/lib/date`; `StreakChip`.
- Produces: `HeatmapStrip({ habitName, color, completedKeys, days })` showing the last `days` cells (default 30) ending today, filled when completed, plus the current streak.

- [ ] **Step 1: Implement `components/HeatmapStrip.tsx`**

```tsx
import { addDays, toDayKey } from "@/lib/date";
import { currentStreak } from "@/lib/streaks";
import { StreakChip } from "./StreakChip";

export function HeatmapStrip({
  habitName,
  color,
  completedKeys,
  days = 30,
}: {
  habitName: string;
  color?: string;
  completedKeys: string[];
  days?: number;
}) {
  const today = toDayKey(new Date());
  const done = new Set(completedKeys);
  const cells = Array.from({ length: days }, (_, i) => addDays(today, -(days - 1 - i)));
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="w-28 truncate text-sm">{habitName}</span>
      <div className="flex flex-1 gap-0.5">
        {cells.map((key) => (
          <span
            key={key}
            className="h-4 flex-1 rounded-sm border"
            title={key}
            style={{ background: done.has(key) ? (color ?? "#7c9c6a") : "transparent" }}
          />
        ))}
      </div>
      <StreakChip days={currentStreak(completedKeys, today)} />
    </div>
  );
}
```

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no type errors.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "feat: add per-habit heatmap strip"
```

## Task 3.3: Day editor (backfill) and home integration

**Files:**
- Create: `components/DayEditor.tsx`
- Modify: `app/page.tsx` (add calendar + heatmaps + month data), `components/HabitRow.tsx` (reuse for a given date is already date-parameterized)

**Interfaces:**
- Consumes: `setLogAction`; habit list and logs for the visible month.
- Produces: `DayEditor({ date, habits, valuesByHabit, onClose })` client component rendering a `HabitRow`-like editor for the chosen day. Home passes the current month's `completedByDay` to `MonthCalendar` and a `HeatmapStrip` per habit.

- [ ] **Step 1: Implement `components/DayEditor.tsx`**

```tsx
"use client";

import type { Habit } from "@/lib/habits";
import { HabitRow } from "./HabitRow";

export function DayEditor({
  date,
  habits,
  valuesByHabit,
  onClose,
}: {
  date: string;
  habits: Habit[];
  valuesByHabit: Record<string, boolean | number>;
  onClose: () => void;
}) {
  return (
    <div className="rounded-2xl border p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-semibold">Editing {date}</h3>
        <button type="button" className="text-sm underline" onClick={onClose}>Close</button>
      </div>
      <ul className="space-y-3">
        {habits.map((h) => (
          <HabitRow key={h._id} habit={h} date={date} todayValue={valuesByHabit[h._id] ?? null} streak={0} />
        ))}
      </ul>
    </div>
  );
}
```

- [ ] **Step 2: Create a client wrapper for the calendar section**

Create `components/CalendarSection.tsx`:
```tsx
"use client";

import { useState } from "react";
import type { Habit } from "@/lib/habits";
import { MonthCalendar } from "./MonthCalendar";
import { DayEditor } from "./DayEditor";

export function CalendarSection({
  year,
  month,
  total,
  completedByDay,
  habits,
  valuesByDay,
}: {
  year: number;
  month: number;
  total: number;
  completedByDay: Record<string, number>;
  habits: Habit[];
  valuesByDay: Record<string, Record<string, boolean | number>>;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="space-y-4">
      <MonthCalendar year={year} month={month} total={total} completedByDay={completedByDay} onPick={setPicked} />
      {picked && (
        <DayEditor
          date={picked}
          habits={habits}
          valuesByHabit={valuesByDay[picked] ?? {}}
          onClose={() => setPicked(null)}
        />
      )}
    </div>
  );
}
```

- [ ] **Step 3: Extend `app/page.tsx` to load month data and render calendar + heatmaps**

Replace `app/page.tsx` with:
```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { listHabits } from "@/lib/habits";
import { getLogsInRange, getCompletedKeys } from "@/lib/logs";
import { currentStreak } from "@/lib/streaks";
import { toDayKey } from "@/lib/date";
import { HabitRow } from "@/components/HabitRow";
import { CalendarSection } from "@/components/CalendarSection";
import { HeatmapStrip } from "@/components/HeatmapStrip";

export default async function HomePage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const now = new Date();
  const today = toDayKey(now);
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthFrom = toDayKey(new Date(year, month - 1, 1));
  const monthTo = toDayKey(new Date(year, month, 0));

  const habits = await listHabits(userId);
  const todayLogs = await getLogsInRange(userId, today, today);
  const monthLogs = await getLogsInRange(userId, monthFrom, monthTo);

  const valueByHabit = new Map(todayLogs.map((l) => [l.habitId, l.value]));

  const completedByDay: Record<string, number> = {};
  const valuesByDay: Record<string, Record<string, boolean | number>> = {};
  for (const l of monthLogs) {
    valuesByDay[l.date] = valuesByDay[l.date] ?? {};
    valuesByDay[l.date][l.habitId] = l.value;
    if (l.completed) completedByDay[l.date] = (completedByDay[l.date] ?? 0) + 1;
  }

  const completedKeysByHabit = new Map<string, string[]>();
  for (const h of habits) completedKeysByHabit.set(h._id, await getCompletedKeys(userId, h._id));

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Today</h1>
        <nav className="flex gap-4 text-sm underline">
          <Link href="/stats">Stats</Link>
          <Link href="/habits">Habits</Link>
        </nav>
      </header>

      {habits.length === 0 ? (
        <p className="opacity-70">No habits yet. <Link className="underline" href="/habits">Add your first one.</Link></p>
      ) : (
        <>
          <ul className="space-y-3">
            {habits.map((h) => (
              <HabitRow key={h._id} habit={h} date={today} todayValue={valueByHabit.get(h._id) ?? null} streak={currentStreak(completedKeysByHabit.get(h._id) ?? [], today)} />
            ))}
          </ul>

          <section>
            <h2 className="mb-3 text-lg font-semibold">This month</h2>
            <CalendarSection
              year={year}
              month={month}
              total={habits.length}
              completedByDay={completedByDay}
              habits={habits}
              valuesByDay={valuesByDay}
            />
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Last 30 days</h2>
            <div className="rounded-2xl border p-4">
              {habits.map((h) => (
                <HeatmapStrip key={h._id} habitName={h.name} color={h.color} completedKeys={completedKeysByHabit.get(h._id) ?? []} />
              ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
```

- [ ] **Step 4: Manual verification**

Run `npm run dev`. Expected: the month calendar renders; clicking a past day opens the editor and logging that day persists (refresh to confirm); the calendar cell darkens; heatmap strips reflect completions and streaks.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add month calendar, heatmaps, and backfill editor"
```

---

# PHASE 4: Stats dashboard (v1 ships here)

Goal: a stats page with totals, completion percentage, and current/best streaks per habit.

## Task 4.1: Stats aggregation (TDD)

**Files:**
- Create: `lib/stats.ts`, `lib/stats.test.ts`

**Interfaces:**
- Consumes: `listHabits`, `getCompletedKeys`, `getLogsInRange`; `currentStreak`, `bestStreak`; `toDayKey`, `diffDays`.
- Produces: `habitStats(userId: string, todayKey: string): Promise<HabitStat[]>` where `HabitStat = { habitId: string; name: string; emoji?: string; totalCompleted: number; current: number; best: number }`. Also `overallStats(stats: HabitStat[]): { habits: number; totalCompleted: number; bestOverall: number }` (pure, testable without DB).

- [ ] **Step 1: Write the failing test (pure part)**

`lib/stats.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { overallStats, type HabitStat } from "@/lib/stats";

describe("overallStats", () => {
  it("aggregates across habits", () => {
    const stats: HabitStat[] = [
      { habitId: "a", name: "A", totalCompleted: 5, current: 2, best: 4 },
      { habitId: "b", name: "B", totalCompleted: 3, current: 0, best: 6 },
    ];
    expect(overallStats(stats)).toEqual({ habits: 2, totalCompleted: 8, bestOverall: 6 });
  });

  it("handles empty input", () => {
    expect(overallStats([])).toEqual({ habits: 0, totalCompleted: 0, bestOverall: 0 });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- lib/stats.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `lib/stats.ts`**

```ts
import { listHabits } from "./habits";
import { getCompletedKeys } from "./logs";
import { currentStreak, bestStreak } from "./streaks";

export type HabitStat = {
  habitId: string;
  name: string;
  emoji?: string;
  totalCompleted: number;
  current: number;
  best: number;
};

export function overallStats(stats: HabitStat[]): {
  habits: number;
  totalCompleted: number;
  bestOverall: number;
} {
  return {
    habits: stats.length,
    totalCompleted: stats.reduce((sum, s) => sum + s.totalCompleted, 0),
    bestOverall: stats.reduce((max, s) => Math.max(max, s.best), 0),
  };
}

export async function habitStats(userId: string, todayKey: string): Promise<HabitStat[]> {
  const habits = await listHabits(userId);
  return Promise.all(
    habits.map(async (h) => {
      const keys = await getCompletedKeys(userId, h._id);
      return {
        habitId: h._id,
        name: h.name,
        emoji: h.emoji,
        totalCompleted: keys.length,
        current: currentStreak(keys, todayKey),
        best: bestStreak(keys),
      };
    })
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- lib/stats.test.ts`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: add stats aggregation"
```

## Task 4.2: Stats page

**Files:**
- Create: `app/stats/page.tsx`

**Interfaces:**
- Consumes: `habitStats`, `overallStats`, `toDayKey`, `ownerUserId`.
- Produces: `/stats` showing overall tiles and a per-habit table.

- [ ] **Step 1: Implement `app/stats/page.tsx`**

```tsx
import { redirect } from "next/navigation";
import Link from "next/link";
import { ownerUserId } from "@/auth";
import { habitStats, overallStats } from "@/lib/stats";
import { toDayKey } from "@/lib/date";

export default async function StatsPage() {
  const userId = await ownerUserId();
  if (!userId) redirect("/login");

  const stats = await habitStats(userId, toDayKey(new Date()));
  const overall = overallStats(stats);

  return (
    <main className="mx-auto max-w-2xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Stats</h1>
        <Link href="/" className="text-sm underline">Today</Link>
      </header>

      <div className="grid grid-cols-3 gap-3">
        <Tile label="Habits" value={overall.habits} />
        <Tile label="Days completed" value={overall.totalCompleted} />
        <Tile label="Best streak" value={overall.bestOverall} />
      </div>

      <table className="w-full text-left">
        <thead>
          <tr className="border-b text-sm opacity-70">
            <th className="py-2">Habit</th>
            <th className="py-2">Done</th>
            <th className="py-2">Current</th>
            <th className="py-2">Best</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s.habitId} className="border-b">
              <td className="py-2">{s.emoji} {s.name}</td>
              <td className="py-2">{s.totalCompleted}</td>
              <td className="py-2">{s.current > 0 ? `🔥 ${s.current}` : "0"}</td>
              <td className="py-2">{s.best}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border p-4 text-center">
      <div className="text-3xl font-bold">{value}</div>
      <div className="text-xs opacity-70">{label}</div>
    </div>
  );
}
```

- [ ] **Step 2: Manual verification**

Run `npm run dev`, visit `/stats`. Expected: tiles show habit count, total completed days, and best streak; the table lists each habit with its totals and streaks.

- [ ] **Step 3: Full test run + typecheck + build**

Run:
```bash
npm test && npx tsc --noEmit && npm run build
```
Expected: all tests pass, no type errors, production build succeeds.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add stats dashboard"
```

## Task 4.3: Visual pass (hand-made aesthetic)

**Files:**
- Modify: `app/globals.css`, `app/layout.tsx`, and component class names.

**Interfaces:**
- Produces: the bullet-journal look from the spec (handwritten display font, warm paper tones, hand-drawn marks). No behavior change.

- [ ] **Step 1: Apply the aesthetic**

This task runs under the `frontend-design:frontend-design` skill (invoke it at execution time). Target: warm off-white paper background, a handwritten-style display font for headings (self-hosted via `next/font/google`, for example "Caveat" or "Gloria Hallelujah") paired with a clean body font, hand-drawn check marks, a sketched flame for `StreakChip`, slightly irregular card borders. No vendor/AI branding. Keep contrast accessible.

- [ ] **Step 2: Manual verification**

Run `npm run dev` and review every page (`/`, `/habits`, `/stats`, `/login`) in light and dark. Expected: cohesive hand-made look, readable, no layout breakage.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "style: apply hand-made bullet-journal aesthetic"
```

## Task 4.4: Deploy v1

- [ ] **Step 1: Push and deploy**

```bash
git push
npx vercel@latest --prod
```

- [ ] **Step 2: Verify production**

Open the production URL. Expected: sign in with the allow-listed Google account; add a habit; log today; see it on the calendar/heatmap; stats update. v1 is live.

---

## Out of scope (future plans, not this one)

- Rest-days / streak-freeze (scheduled off-days that do not break streaks).
- Reminders / notifications (cron + email or push).
- Open multi-user sign-up (remove or widen the allow-list, add per-user onboarding).
