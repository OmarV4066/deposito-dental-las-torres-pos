import { NextRequest, NextResponse } from "next/server";
import { withApiSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildSalesHistoryWhere, getHistoryExportName } from "@/lib/sales-history";

function csvCell(value: string | number) {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

const csvDate = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "short",
  timeStyle: "medium",
  timeZone: process.env.TZ || "America/Mazatlan",
});
const EXPORT_BATCH_SIZE = 200;

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    const { searchParams } = new URL(req.url);
    const where = buildSalesHistoryWhere(searchParams, session);
    const rows: Array<Array<string | number>> = [
      [
        "Folio",
        "Fecha",
        "Vendedor",
        "Correo vendedor",
        "Estado",
        "Producto",
        "Cantidad",
        "Precio unitario",
        "Subtotal producto",
        "Total venta",
        "Pago recibido",
        "Cambio",
      ],
    ];

    for (let skip = 0; ; skip += EXPORT_BATCH_SIZE) {
      const sales = await prisma.sale.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          seller: { select: { name: true, email: true } },
          items: { orderBy: { createdAt: "asc" } },
        },
        skip,
        take: EXPORT_BATCH_SIZE,
      });

      if (sales.length === 0) break;

      for (const sale of sales) {
        for (const item of sale.items) {
          rows.push([
            sale.folio,
            csvDate.format(sale.createdAt),
            sale.seller.name,
            sale.seller.email,
            sale.status === "COMPLETED" ? "Completada" : "Cancelada",
            item.productName,
            item.quantity,
            item.unitPrice.toFixed(2),
            item.subtotal.toFixed(2),
            sale.total.toFixed(2),
            sale.amountPaid.toFixed(2),
            sale.change.toFixed(2),
          ]);
        }
      }
    }

    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${getHistoryExportName(searchParams)}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
