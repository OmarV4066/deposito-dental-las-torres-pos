import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { SESSION_COOKIE_NAME } from "@/lib/session-constants";

const SESSION_DURATION_HOURS = 12;

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "SELLER";
  isActive: boolean;
  imageUrl: string | null;
};

export type CurrentSession = {
  id: string;
  expiresAt: Date;
  user: AuthenticatedUser;
};

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getSessionExpiry() {
  const expiresAt = new Date();
  expiresAt.setHours(expiresAt.getHours() + SESSION_DURATION_HOURS);
  return expiresAt;
}

function shouldUseSecureCookie() {
  return process.env.SESSION_COOKIE_SECURE === "true";
}

export async function createUserSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(token);
  const expiresAt = getSessionExpiry();

  await prisma.userSession.create({
    data: { userId, tokenHash, expiresAt },
  });

  return { token, expiresAt };
}

export function setSessionCookie(
  response: NextResponse,
  token: string,
  expiresAt: Date
) {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0,
  });
}

export async function revokeSessionToken(token: string | undefined | null) {
  if (!token) return;

  await prisma.userSession.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getSessionByToken(token: string | undefined | null) {
  if (!token) return null;

  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          imageUrl: true,
        },
      },
    },
  });

  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }

  if (!session.user.isActive) {
    await revokeSessionToken(token);
    return null;
  }

  return {
    id: session.id,
    expiresAt: session.expiresAt,
    user: session.user,
  } satisfies CurrentSession;
}

export async function getCurrentSessionFromRequest(req: NextRequest) {
  return getSessionByToken(req.cookies.get(SESSION_COOKIE_NAME)?.value);
}

export async function getCurrentSessionFromCookies() {
  const cookieStore = await cookies();
  return getSessionByToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

export function sanitizeUser(user: AuthenticatedUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
    imageUrl: user.imageUrl,
  };
}
