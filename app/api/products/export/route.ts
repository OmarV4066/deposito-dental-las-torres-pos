import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import { createInventoryPdf } from "@/lib/pdf";

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);

    const products = await prisma.product.findMany({
      orderBy: { name: "asc" },
      select: {
        name: true,
        sku: true,
        unit: true,
        stock: true,
        salePrice: true,
        isActive: true,
      },
    });

    const pdf = await createInventoryPdf(products);
    return new NextResponse(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="inventario-las-torres.pdf"',
      },
    });
  });
}
