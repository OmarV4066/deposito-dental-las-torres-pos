import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import { roundMoney } from "@/lib/format";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { buildSalesHistoryWhere } from "@/lib/sales-history";
import { saleSchema } from "@/lib/validations";

const SALES_PAGE_SIZE = 50;
const SALE_CREATE_RETRIES = 5;
const saleInclude = {
  seller: { select: { id: true, name: true, email: true } },
  items: true,
} as const;

function pad(value: number, size = 2) {
  return String(value).padStart(size, "0");
}

function createFolio(attempt = 0) {
  const now = new Date();
  const dateKey = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timeKey = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}${pad(
    now.getMilliseconds(),
    3
  )}`;
  const entropy = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  const retrySuffix = attempt > 0 ? `-${attempt + 1}` : "";
  return `LT-${dateKey}-${timeKey}-${entropy}${retrySuffix}`;
}

async function findSaleByRequestKey(requestKey: string) {
  const saleRequest = await prisma.saleRequest.findUnique({
    where: { requestKey },
    include: { sale: { include: saleInclude } },
  });

  return saleRequest?.sale || null;
}

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    const { searchParams } = new URL(req.url);
    const requestedPage = Number.parseInt(searchParams.get("page") || "1", 10);
    const page = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;
    const isAdmin = session.user.role === "ADMIN";
    const where = buildSalesHistoryWhere(searchParams, session);

    const [sales, totalSales, salesTotals, itemTotals, sellers] = await Promise.all([
      prisma.sale.findMany({
        where,
        orderBy: { createdAt: "desc" },
        include: {
          seller: { select: { id: true, name: true, email: true } },
          items: { orderBy: { createdAt: "asc" } },
        },
        skip: (page - 1) * SALES_PAGE_SIZE,
        take: SALES_PAGE_SIZE,
      }),
      prisma.sale.count({ where }),
      prisma.sale.aggregate({ where, _sum: { total: true } }),
      prisma.saleItem.aggregate({ where: { sale: where }, _sum: { quantity: true } }),
      isAdmin
        ? prisma.user.findMany({
            where: { sales: { some: {} } },
            orderBy: { name: "asc" },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({
      sales,
      sellers,
      summary: {
        salesCount: totalSales,
        productsSold: itemTotals._sum.quantity || 0,
        totalSold: roundMoney(salesTotals._sum.total || 0),
      },
      pagination: {
        page,
        pageSize: SALES_PAGE_SIZE,
        totalItems: totalSales,
        totalPages: Math.max(1, Math.ceil(totalSales / SALES_PAGE_SIZE)),
      },
    });
  });
}

export async function POST(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN", "SELLER"]);
    const parsed = saleSchema.safeParse(await req.json());

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Datos invalidos." },
        { status: 400 }
      );
    }

    const grouped = new Map<string, number>();
    for (const item of parsed.data.items) {
      grouped.set(item.productId, (grouped.get(item.productId) || 0) + item.quantity);
    }

    const requestKey = parsed.data.requestId
      ? `${session.user.id}:${parsed.data.requestId}`
      : null;
    let lastError: unknown;

    for (let attempt = 0; attempt < SALE_CREATE_RETRIES; attempt += 1) {
      try {
        const sale = await prisma.$transaction(async (tx) => {
          if (requestKey) {
            const existingRequest = await tx.saleRequest.findUnique({
              where: { requestKey },
              include: { sale: { include: saleInclude } },
            });

            if (existingRequest?.sale) return existingRequest.sale;

            await tx.saleRequest.create({
              data: {
                requestKey,
                sellerId: session.user.id,
              },
            });
          }

          const products = await tx.product.findMany({
            where: { id: { in: Array.from(grouped.keys()) } },
          });

          if (products.length !== grouped.size) {
            throw new Error("Uno o mas productos ya no existen.");
          }

          const items = products.map((product) => {
            const quantity = grouped.get(product.id) || 0;
            if (!product.isActive) throw new Error(`${product.name} esta inactivo.`);
            if (product.salePrice <= 0) {
              throw new Error(`${product.name} aun no tiene precio de venta.`);
            }
            if (quantity > product.stock) {
              throw new Error(`Stock insuficiente para ${product.name}. Disponible: ${product.stock}.`);
            }

            return {
              product,
              quantity,
              subtotal: roundMoney(quantity * product.salePrice),
            };
          });

          const total = roundMoney(items.reduce((sum, item) => sum + item.subtotal, 0));
          const amountPaid = roundMoney(parsed.data.amountPaid);
          if (amountPaid < total) {
            throw new Error("El pago recibido es menor al total de la venta.");
          }

          const createdSale = await tx.sale.create({
            data: {
              folio: createFolio(attempt),
              sellerId: session.user.id,
              total,
              amountPaid,
              change: roundMoney(amountPaid - total),
              items: {
                create: items.map(({ product, quantity, subtotal }) => ({
                  productId: product.id,
                  productName: product.name,
                  quantity,
                  unitPrice: product.salePrice,
                  subtotal,
                })),
              },
            },
            include: saleInclude,
          });

          if (requestKey) {
            await tx.saleRequest.update({
              where: { requestKey },
              data: { saleId: createdSale.id },
            });
          }

          for (const { product, quantity } of items) {
            const updated = await tx.product.updateMany({
              where: { id: product.id, stock: { gte: quantity }, isActive: true },
              data: { stock: { decrement: quantity } },
            });

            if (updated.count !== 1) {
              throw new Error(`No se pudo descontar inventario de ${product.name}.`);
            }
          }

          return createdSale;
        });

        return NextResponse.json({ sale }, { status: 201 });
      } catch (error) {
        lastError = error;
        if (isUniqueConstraintError(error) && attempt < SALE_CREATE_RETRIES - 1) {
          if (requestKey) {
            const existingSale = await findSaleByRequestKey(requestKey);
            if (existingSale) return NextResponse.json({ sale: existingSale, reused: true }, { status: 200 });
          }
          continue;
        }
        break;
      }
    }

    if (isUniqueConstraintError(lastError)) {
      if (requestKey) {
        const existingSale = await findSaleByRequestKey(requestKey);
        if (existingSale) return NextResponse.json({ sale: existingSale, reused: true }, { status: 200 });
      }

      return NextResponse.json(
        { error: "No se pudo generar un folio unico. Intenta confirmar la venta nuevamente." },
        { status: 409 }
      );
    }

    {
      const message =
        lastError instanceof Error ? lastError.message : "No se pudo registrar la venta.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  });
}
