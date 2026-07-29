import { NextRequest, NextResponse } from "next/server";
import { requireRole, withApiSession } from "@/lib/auth";
import { roundMoney } from "@/lib/format";
import { createQuotationPdf } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { quotationSchema } from "@/lib/validations";

function quotationFolio() {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replaceAll("-", "");
  const time = now.toISOString().slice(11, 19).replaceAll(":", "");
  return `COT-${date}-${time}`;
}

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN", "SELLER"]);
    const parsed = quotationSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Datos invalidos." }, { status: 400 });
    }

    const quantities = new Map<string, number>();
    const order = new Map<string, number>();
    parsed.data.items.forEach((item, index) => {
      quantities.set(item.productId, (quantities.get(item.productId) || 0) + item.quantity);
      if (!order.has(item.productId)) order.set(item.productId, index);
    });

    const products = await prisma.product.findMany({
      where: { id: { in: Array.from(quantities.keys()) }, isActive: true },
      select: { id: true, name: true, sku: true, unit: true, salePrice: true, stock: true },
    });

    if (products.length !== quantities.size) {
      return NextResponse.json({ error: "Uno o mas productos ya no existen o estan inactivos." }, { status: 400 });
    }

    const productWithoutPrice = products.find((product) => product.salePrice <= 0);
    if (productWithoutPrice) {
      return NextResponse.json(
        { error: `${productWithoutPrice.name} aun no tiene precio de venta.` },
        { status: 400 }
      );
    }

    const items = products
      .sort((a, b) => (order.get(a.id) || 0) - (order.get(b.id) || 0))
      .map((product) => {
        const quantity = quantities.get(product.id) || 0;
        return {
          name: product.name,
          sku: product.sku,
          unit: product.unit,
          quantity,
          unitPrice: product.salePrice,
          subtotal: roundMoney(product.salePrice * quantity),
          available: product.stock >= quantity,
        };
      });
    const total = roundMoney(items.reduce((sum, item) => sum + item.subtotal, 0));
    const folio = quotationFolio();
    const pdf = await createQuotationPdf({
      folio,
      customerName: parsed.data.customerName,
      notes: parsed.data.notes,
      sellerName: session.user.name,
      createdAt: new Date(),
      items,
      total,
    });

    return new NextResponse(pdf, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="cotizacion-${folio}.pdf"`,
        "Cache-Control": "no-store",
        "X-Quotation-Folio": folio,
      },
    });
  });
}
