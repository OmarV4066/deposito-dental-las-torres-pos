import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withApiSession } from "@/lib/auth";

type RouteParams = {
  params: Promise<{ id: string }>;
};

export async function GET(req: NextRequest, { params }: RouteParams) {
  return withApiSession(req, async (session) => {
    const { id } = await params;
    const sale = await prisma.sale.findFirst({
      where: {
        id,
        ...(session.user.role === "SELLER" ? { sellerId: session.user.id } : {}),
      },
      include: {
        seller: { select: { id: true, name: true, email: true } },
        items: true,
      },
    });

    if (!sale) {
      return NextResponse.json({ error: "Venta no encontrada." }, { status: 404 });
    }

    return NextResponse.json({ sale });
  });
}
