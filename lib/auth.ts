import { NextRequest, NextResponse } from "next/server";
import {
  getCurrentSessionFromRequest,
  type CurrentSession,
} from "@/lib/session";

export class AuthError extends Error {
  status = 401;

  constructor(message = "Debes iniciar sesion para continuar.") {
    super(message);
    this.name = "AuthError";
  }
}

export class PermissionError extends Error {
  status = 403;

  constructor(message = "No tienes permisos para realizar esta accion.") {
    super(message);
    this.name = "PermissionError";
  }
}

export function authErrorResponse(error: unknown) {
  const status =
    error instanceof PermissionError ? 403 : error instanceof AuthError ? 401 : 500;
  const message =
    error instanceof Error
      ? error.message
      : "No se pudo completar la solicitud.";

  return NextResponse.json({ error: message }, { status });
}

export async function requireApiSession(req: NextRequest) {
  const session = await getCurrentSessionFromRequest(req);
  if (!session) throw new AuthError();
  return session;
}

export async function withApiSession<T>(
  req: NextRequest,
  handler: (session: CurrentSession) => Promise<T>
) {
  try {
    const session = await requireApiSession(req);
    return await handler(session);
  } catch (error) {
    if (error instanceof AuthError || error instanceof PermissionError) {
      return authErrorResponse(error);
    }
    throw error;
  }
}

export function requireRole(
  session: CurrentSession,
  roles: CurrentSession["user"]["role"][]
) {
  if (!roles.includes(session.user.role)) {
    throw new PermissionError();
  }
}
