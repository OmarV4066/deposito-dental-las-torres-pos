import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { withApiSession } from "@/lib/auth";
import { profileUpdateSchema } from "@/lib/validations";

export async function PATCH(req: NextRequest) {
  return withApiSession(req, async (session) => {
    const parsed = profileUpdateSchema.safeParse(await req.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos invalidos." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.password) {
      data.passwordHash = await hashPassword(parsed.data.password);
      delete data.password;
    }

    try {
      const user = await prisma.user.update({
        where: { id: session.user.id },
        data,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          imageUrl: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return NextResponse.json({ user });
    } catch {
      return NextResponse.json(
        { error: "No se pudo actualizar el perfil. Revisa que el correo no este duplicado." },
        { status: 400 }
      );
    }
  });
}
