import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { productSchema } from "@/lib/validations";

function buildWhere(req: NextRequest, admin = false) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim();
  const category = searchParams.get("category")?.trim();
  const status = searchParams.get("status");
  const includeOutOfStock = searchParams.get("includeOutOfStock") === "true";

  return {
    AND: [
      !admin
        ? {
            isActive: true,
            ...(includeOutOfStock ? {} : { stock: { gt: 0 } }),
          }
        : {},
      q
        ? {
            OR: [
              { name: { contains: q } },
              { sku: { contains: q } },
              { barcode: { contains: q } },
            ],
          }
        : {},
      category ? { category } : {},
      admin && status === "active" ? { isActive: true } : {},
      admin && status === "inactive" ? { isActive: false } : {},
    ],
  };
}

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    const isAdmin = session.user.role === "ADMIN";
    const { searchParams } = new URL(req.url);
    const sort = searchParams.get("sort") || "name";
    const orderBy =
      sort === "price"
        ? { salePrice: "asc" as const }
        : sort === "stock"
          ? { stock: "asc" as const }
          : sort === "createdAt"
            ? { createdAt: "desc" as const }
            : { name: "asc" as const };

    const products = await prisma.product.findMany({
      where: buildWhere(req, isAdmin),
      orderBy,
    });

    const lowStock = searchParams.get("lowStock") === "true";
    return NextResponse.json({
      products: lowStock
        ? products.filter((product) => product.stock <= product.minStock)
        : products,
    });
  });
}

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);
    const parsed = productSchema.safeParse(await req.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos invalidos." },
        { status: 400 }
      );
    }

    try {
      const product = await prisma.product.create({ data: parsed.data });
      return NextResponse.json({ product }, { status: 201 });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        return NextResponse.json(
          { error: "Ya existe un producto con ese SKU." },
          { status: 409 }
        );
      }
      throw error;
    }
  });
}
