import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, revokeSessionToken } from "@/lib/session";
import { SESSION_COOKIE_NAME } from "@/lib/session-constants";

export async function POST(req: NextRequest) {
  await revokeSessionToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response);
  return response;
}
