import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import {
  isRecordNotFoundError,
  isUniqueConstraintError,
} from "@/lib/prisma-errors";
import { productSchema } from "@/lib/validations";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function PATCH(req: NextRequest, { params }: RouteParams) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const { id } = await params;
    const parsed = productSchema.partial().safeParse(await req.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos invalidos." },
        { status: 400 }
      );
    }

    try {
      const product = await prisma.product.update({ where: { id }, data: parsed.data });
      return NextResponse.json({ product });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json(
          { error: "Ya existe un producto con ese SKU." },
          { status: 409 }
        );
      }
      if (isRecordNotFoundError(error)) {
        return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
      }
      throw error;
    }
  });
}

export async function DELETE(req: NextRequest, { params }: RouteParams) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const { id } = await params;
    const saleItemsCount = await prisma.saleItem.count({ where: { productId: id } });

    if (saleItemsCount > 0) {
      const product = await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      return NextResponse.json({
        product,
        message: "El producto se desactivo porque ya tiene ventas historicas.",
      });
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  });
}
