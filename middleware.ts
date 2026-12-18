import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Deliberately built from the edge-safe authConfig rather than re-exported
// from "@/auth": that module also wires up the MongoDB adapter, and
// bundling it into middleware (which runs on the Edge runtime) pulls in
// Node-only APIs (crypto/net/tls) that crash at request time.
const { auth } = NextAuth(authConfig);

export const middleware = auth;

export const config = {
  matcher: ["/((?!api/auth|login|signup|forgot|reset|verify|visit|_next/static|_next/image|favicon.ico).*)"],
};
