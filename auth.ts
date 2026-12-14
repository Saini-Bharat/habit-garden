import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { mongoClientPromise } from "@/lib/db";
import { authConfig } from "@/auth.config";
import { getUserByEmail } from "@/lib/users";
import { verifyPassword } from "@/lib/password";

// Full config: Node.js only (route handlers, server components, server
// actions). Adds the Mongo adapter and the Google provider on top of the
// edge-safe authConfig. Must NOT be imported by middleware.ts, otherwise
// the Edge bundle pulls in mongodb/mongoose, which require Node's
// `crypto`/`net`/`tls` and crash at the edge runtime boundary.
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: MongoDBAdapter(mongoClientPromise()),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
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
  ],
});

export async function ownerUserId(): Promise<string | null> {
  const session = await auth();
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}
