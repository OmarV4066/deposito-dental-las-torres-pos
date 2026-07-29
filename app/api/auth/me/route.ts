import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getCurrentSessionFromRequest,
  sanitizeUser,
} from "@/lib/session";

export async function GET(req: NextRequest) {
  const session = await getCurrentSessionFromRequest(req);

  if (!session) {
    const response = NextResponse.json(
      { error: "No hay sesion activa." },
      { status: 401 }
    );
    clearSessionCookie(response);
    return response;
  }

  return NextResponse.json({
    user: sanitizeUser(session.user),
    expiresAt: session.expiresAt.toISOString(),
  });
}
