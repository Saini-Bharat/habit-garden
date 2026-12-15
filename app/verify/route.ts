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
