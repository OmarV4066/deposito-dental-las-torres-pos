import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import {
  createUserSession,
  sanitizeUser,
  setSessionCookie,
} from "@/lib/session";

function normalizeIdentifier(value: unknown) {
  return String(value || "").trim();
}

const userSelect = {
  id: true,
  name: true,
  email: true,
  passwordHash: true,
  role: true,
  isActive: true,
  imageUrl: true,
} as const;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Escribe tu correo o nombre de usuario y tu contraseña." },
        { status: 400 }
      );
    }
    const identifier = normalizeIdentifier(body.identifier || body.email);
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Escribe tu correo o nombre de usuario y tu contraseña." },
        { status: 400 }
      );
    }

    let user = await prisma.user.findUnique({
      where: { email: identifier.toLowerCase() },
      select: userSelect,
    });

    if (!user) {
      const users = await prisma.user.findMany({ select: userSelect });
      const normalizedName = identifier.toLocaleLowerCase("es-MX");
      user =
        users.find(
          (candidate) =>
            candidate.name.trim().toLocaleLowerCase("es-MX") === normalizedName
        ) || null;
    }

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json(
        { error: "No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          error:
            "Tu cuenta está desactivada. Solicita ayuda a la persona administradora.",
        },
        { status: 403 }
      );
    }

    const { token, expiresAt } = await createUserSession(user.id);
    const response = NextResponse.json({
      ok: true,
      user: sanitizeUser(user),
      redirectTo: user.role === "SELLER" ? "/ventas" : "/dashboard",
    });

    setSessionCookie(response, token, expiresAt);
    return response;
  } catch (error) {
    console.error("Error al iniciar sesion:", error);
    return NextResponse.json(
      {
        error:
          "No fue posible conectarse con el sistema. Verifica que esté encendido e inténtalo de nuevo.",
      },
      { status: 500 }
    );
  }
}
