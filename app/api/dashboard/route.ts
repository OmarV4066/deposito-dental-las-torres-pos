import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole, withApiSession } from "@/lib/auth";
import { roundMoney } from "@/lib/format";

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export async function GET(req: NextRequest) {
  return withApiSession(req, async (session) => {
    requireRole(session, ["ADMIN"]);

    const todayStart = startOfDay(new Date());
    const tomorrowStart = addDays(todayStart, 1);
    const weekStart = addDays(todayStart, -6);
    const monthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);

    const [
      todayTotals,
      weekSales,
      monthTotals,
      allTotals,
      products,
      lowStock,
      latestSales,
      topProductRows,
      sellerRows,
      sellers,
    ] = await Promise.all([
      prisma.sale.aggregate({
        where: { createdAt: { gte: todayStart, lt: tomorrowStart } },
        _sum: { total: true },
      }),
      prisma.sale.findMany({ where: { createdAt: { gte: weekStart } } }),
      prisma.sale.aggregate({
        where: { createdAt: { gte: monthStart } },
        _sum: { total: true },
      }),
      prisma.sale.aggregate({
        _sum: { total: true },
        _count: { _all: true },
      }),
      prisma.product.findMany(),
      prisma.product.findMany({ where: { isActive: true }, orderBy: { stock: "asc" } }),
      prisma.sale.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: { seller: { select: { name: true } } },
      }),
      prisma.saleItem.groupBy({
        by: ["productName"],
        _sum: { quantity: true, subtotal: true },
        orderBy: { _sum: { quantity: "desc" } },
        take: 8,
      }),
      prisma.sale.groupBy({
        by: ["sellerId"],
        _count: { _all: true },
        _sum: { total: true },
        orderBy: { _sum: { total: "desc" } },
      }),
      prisma.user.findMany({ select: { id: true, name: true, role: true } }),
    ]);

    const salesByDay = Array.from({ length: 7 }, (_, index) => {
      const day = addDays(weekStart, index);
      const nextDay = addDays(day, 1);
      const daySales = weekSales.filter(
        (sale) => sale.createdAt >= day && sale.createdAt < nextDay
      );
      return {
        day: day.toLocaleDateString("es-MX", { weekday: "short" }),
        total: roundMoney(daySales.reduce((sum, sale) => sum + sale.total, 0)),
      };
    });

    const topProducts = topProductRows.map((item) => ({
      name: item.productName,
      quantity: item._sum.quantity || 0,
      total: roundMoney(item._sum.subtotal || 0),
    }));

    const sellerStats = new Map(
      sellerRows.map((row) => [
        row.sellerId,
        {
          sales: row._count._all,
          total: roundMoney(row._sum.total || 0),
        },
      ])
    );

    const sellerActivity = sellers
      .filter((seller) => seller.role === "SELLER" || seller.role === "ADMIN")
      .map((seller) => {
        const stats = sellerStats.get(seller.id);
        return {
          seller: seller.name,
          sales: stats?.sales || 0,
          total: stats?.total || 0,
        };
      })
      .sort((a, b) => b.total - a.total);

    return NextResponse.json({
      metrics: {
        todayTotal: roundMoney(todayTotals._sum.total || 0),
        weekTotal: roundMoney(weekSales.reduce((sum, sale) => sum + sale.total, 0)),
        monthTotal: roundMoney(monthTotals._sum.total || 0),
        totalSold: roundMoney(allTotals._sum.total || 0),
        salesCount: allTotals._count._all,
        inventoryCount: products.reduce((sum, product) => sum + product.stock, 0),
        inventoryValue: roundMoney(
          products.reduce((sum, product) => sum + product.stock * product.salePrice, 0)
        ),
      },
      salesByDay,
      topProducts,
      lowStock: lowStock
        .filter((product) => product.stock <= product.minStock)
        .slice(0, 8),
      latestSales,
      sellerActivity,
    });
  });
}
