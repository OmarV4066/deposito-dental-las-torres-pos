import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { requireRole, withApiSession } from "@/lib/auth";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { userCreateSchema } from "@/lib/validations";

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);

    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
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

    return NextResponse.json({ users });
  });
}

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const parsed = userCreateSchema.safeParse(await req.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos invalidos." },
        { status: 400 }
      );
    }

    try {
      const user = await prisma.user.create({
        data: {
          name: parsed.data.name,
          email: parsed.data.email,
          passwordHash: await hashPassword(parsed.data.password),
          role: parsed.data.role,
          imageUrl: parsed.data.imageUrl || null,
          isActive: parsed.data.isActive,
        },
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

      return NextResponse.json({ user }, { status: 201 });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json(
          { error: "Ya existe un usuario con ese correo." },
          { status: 409 }
        );
      }
      throw error;
    }
  });
}
