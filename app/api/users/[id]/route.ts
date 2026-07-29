import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { requireRole, withApiSession } from "@/lib/auth";
import {
  isRecordNotFoundError,
  isUniqueConstraintError,
} from "@/lib/prisma-errors";
import { userUpdateSchema } from "@/lib/validations";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const { id } = await params;
    const parsed = userUpdateSchema.safeParse(await req.json());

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

    let user;
    try {
      user = await prisma.user.update({
        where: { id },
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
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json(
          { error: "Ya existe un usuario con ese correo." },
          { status: 409 }
        );
      }
      if (isRecordNotFoundError(error)) {
        return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
      }
      throw error;
    }

    if (parsed.data.isActive === false) {
      await prisma.userSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return NextResponse.json({ user });
  });
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const { id } = await params;

    const salesCount = await prisma.sale.count({ where: { sellerId: id } });
    if (salesCount > 0 || id === session.user.id) {
      const user = await prisma.user.update({
        where: { id },
        data: { isActive: false },
        select: { id: true, isActive: true },
      });
      return NextResponse.json({
        user,
        message: "El usuario se desactivo para conservar integridad historica.",
      });
    }

    await prisma.user.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  });
}
