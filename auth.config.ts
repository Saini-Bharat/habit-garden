import type { NextAuthConfig } from "next-auth";

// Edge-safe auth config: no database adapter, no Node-only drivers.
// Used directly by middleware.ts (which runs in the Edge runtime) and
// extended by auth.ts (which runs in Node.js and adds the Mongo adapter
// + the Google provider) for everything else: route handlers, server
// components, and server actions.
export const authConfig = {
  providers: [],
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  callbacks: {
    authorized({ auth }) {
      return !!auth?.user;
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
} satisfies NextAuthConfig;
