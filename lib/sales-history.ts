import type { Prisma } from "@prisma/client";
import type { CurrentSession } from "@/lib/session";

function parseDate(value: string | null, endOfDay = false) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function buildSalesHistoryWhere(
  searchParams: URLSearchParams,
  session: CurrentSession
): Prisma.SaleWhereInput {
  const folio = searchParams.get("folio")?.trim();
  const sellerId = searchParams.get("sellerId")?.trim();
  const from = parseDate(searchParams.get("from"));
  const to = parseDate(searchParams.get("to"), true);
  const isAdmin = session.user.role === "ADMIN";

  return {
    AND: [
      !isAdmin ? { sellerId: session.user.id } : {},
      folio ? { folio: { contains: folio } } : {},
      isAdmin && sellerId ? { sellerId } : {},
      from ? { createdAt: { gte: from } } : {},
      to ? { createdAt: { lte: to } } : {},
    ],
  };
}

export function getHistoryExportName(searchParams: URLSearchParams) {
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const suffix = from || to ? `-${from || "inicio"}-a-${to || "hoy"}` : "-completo";
  return `historico-ventas-las-torres${suffix}.csv`;
}
