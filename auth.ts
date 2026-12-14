import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { MongoDBAdapter } from "@auth/mongodb-adapter";
import { mongoClientPromise } from "@/lib/db";
import { env } from "@/lib/env";
import { authConfig } from "@/auth.config";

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
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user }) {
      const email = user.email?.toLowerCase();
      return !!email && env.allowedEmails.includes(email);
    },
  },
});

export async function ownerUserId(): Promise<string | null> {
  const session = await auth();
  return (session?.user as { id?: string } | undefined)?.id ?? null;
}
