import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@prisma/client";
import { randomBytes, scrypt as scryptCallback } from "node:crypto";
import { promisify } from "node:util";

const baseUrl = process.env.HISTORY_BASE_URL || "http://127.0.0.1:3100";
const adminEmail = process.env.HISTORY_ADMIN_EMAIL || "admin@pruebas.local";
const adminPassword = process.env.HISTORY_ADMIN_PASSWORD || "Admin123*";
const years = Number.parseInt(process.env.HISTORY_YEARS || "4", 10);
const salesPerMonth = Number.parseInt(process.env.HISTORY_SALES_PER_MONTH || "40", 10);
const suffix = Date.now().toString(36);
const checks = [];
const scrypt = promisify(scryptCallback);
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LENGTH = 64;

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL es requerida para validar historico directamente contra SQLite.");
}

const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: databaseUrl }),
});

function check(name, passed, detail = "") {
  checks.push({ name, passed, detail });
  console.log(`${passed ? "OK" : "FAIL"} ${name}${detail ? ` - ${detail}` : ""}`);
}

function must(name, condition, detail = "") {
  check(name, condition, detail);
  if (!condition) throw new Error(`${name}: ${detail}`);
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.json !== undefined) headers.set("Content-Type", "application/json");

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || "GET",
    headers,
    body: options.json !== undefined ? JSON.stringify(options.json) : options.body,
    redirect: "manual",
  });
  const contentType = response.headers.get("content-type") || "";
  let data;
  if (contentType.includes("application/json")) data = await response.json();
  else if (contentType.includes("text/csv")) data = new Uint8Array(await response.arrayBuffer());
  else data = await response.text();
  return { response, data, status: response.status };
}

async function login(identifier, password) {
  const result = await request("/api/auth/login", {
    method: "POST",
    json: { identifier, password },
  });
  const setCookie = result.response.headers.get("set-cookie") || "";
  return { ...result, cookie: setCookie.split(";")[0] };
}

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_PARAMS);
  return ["scrypt", SCRYPT_PARAMS.N, SCRYPT_PARAMS.r, SCRYPT_PARAMS.p, salt, derivedKey.toString("hex")].join("$");
}

function addMonths(date, months) {
  return new Date(date.getFullYear(), date.getMonth() + months, 1, 10, 0, 0, 0);
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function csvText(bytes) {
  return Buffer.from(bytes).toString("utf8");
}

function csvRows(text) {
  return text.split(/\r?\n/);
}

try {
  const adminLogin = await login(adminEmail, adminPassword);
  must("Login administrador historico", adminLogin.status === 200 && adminLogin.cookie, `HTTP ${adminLogin.status}`);
  const adminCookie = adminLogin.cookie;

  const now = new Date();
  const createdAt = new Date(now.getTime() - 1000);
  const sellerA = await prisma.user.create({
    data: {
      name: "Vendedora Historico A",
      email: `historico.a.${suffix}@local.test`,
      passwordHash: await hashPassword("Seller123*"),
      role: "SELLER",
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    },
  });
  const sellerB = await prisma.user.create({
    data: {
      name: "Vendedora Historico B",
      email: `historico.b.${suffix}@local.test`,
      passwordHash: await hashPassword("Seller123*"),
      role: "SELLER",
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    },
  });

  const sellerALogin = await login(sellerA.email, "Seller123*");
  must("Login vendedora historico", sellerALogin.status === 200 && sellerALogin.cookie, `HTTP ${sellerALogin.status}`);

  const productA = await prisma.product.create({
    data: {
      name: "Producto historico A",
      description: "Producto temporal para validar historicos largos.",
      sku: `HIST-A-${suffix}`,
      category: "Pruebas",
      unit: "Pieza",
      salePrice: 25,
      costPrice: 0,
      stock: years * 12 * salesPerMonth * 3,
      minStock: 10,
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    },
  });
  const productB = await prisma.product.create({
    data: {
      name: "Producto historico B",
      description: "Producto temporal para validar exportacion CSV.",
      sku: `HIST-B-${suffix}`,
      category: "Pruebas",
      unit: "Pieza",
      salePrice: 40,
      costPrice: 0,
      stock: years * 12 * salesPerMonth * 3,
      minStock: 10,
      isActive: true,
      createdAt,
      updatedAt: createdAt,
    },
  });

  const start = new Date(now.getFullYear() - years + 1, 0, 1, 10, 0, 0, 0);
  const totalMonths = years * 12;
  const totalSales = totalMonths * salesPerMonth;
  const targetMonth = addMonths(start, Math.floor(totalMonths / 2));
  const targetMonthPrefix = monthKey(targetMonth);
  let expectedTargetMonthSales = 0;
  let expectedRangeSales = 0;
  let expectedSellerASales = 0;
  let expectedTotalSold = 0;
  let expectedQuantityA = 0;
  let expectedQuantityB = 0;

  for (let monthIndex = 0; monthIndex < totalMonths; monthIndex += 1) {
    const baseMonth = addMonths(start, monthIndex);
    for (let saleIndex = 0; saleIndex < salesPerMonth; saleIndex += 1) {
      const day = (saleIndex % 28) + 1;
      const hour = 9 + (saleIndex % 9);
      const created = new Date(baseMonth.getFullYear(), baseMonth.getMonth(), day, hour, saleIndex % 60, 0, 0);
      const seller = saleIndex % 2 === 0 ? sellerA : sellerB;
      const quantityA = (saleIndex % 3) + 1;
      const quantityB = saleIndex % 4 === 0 ? 2 : 1;
      const subtotalA = quantityA * productA.salePrice;
      const subtotalB = quantityB * productB.salePrice;
      const total = subtotalA + subtotalB;
      const folio = `HIST-${suffix}-${String(monthIndex + 1).padStart(2, "0")}-${String(saleIndex + 1).padStart(3, "0")}`;

      await prisma.sale.create({
        data: {
          folio,
          sellerId: seller.id,
          total,
          amountPaid: total + 5,
          change: 5,
          status: "COMPLETED",
          createdAt: created,
          updatedAt: created,
          items: {
            create: [
              {
                productId: productA.id,
                productName: productA.name,
                quantity: quantityA,
                unitPrice: productA.salePrice,
                subtotal: subtotalA,
                createdAt: created,
              },
              {
                productId: productB.id,
                productName: productB.name,
                quantity: quantityB,
                unitPrice: productB.salePrice,
                subtotal: subtotalB,
                createdAt: created,
              },
            ],
          },
        },
      });

      expectedTotalSold += total;
      expectedQuantityA += quantityA;
      expectedQuantityB += quantityB;
      if (seller.id === sellerA.id) expectedSellerASales += 1;
      if (monthKey(created) === targetMonthPrefix) expectedTargetMonthSales += 1;
      if (
        monthKey(created) === targetMonthPrefix &&
        created >= new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 10) &&
        created <= new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 15, 23, 59, 59, 999)
      ) {
        expectedRangeSales += 1;
      }
    }
  }

  await prisma.product.update({
    where: { id: productA.id },
    data: { stock: { decrement: expectedQuantityA } },
  });
  await prisma.product.update({
    where: { id: productB.id },
    data: { stock: { decrement: expectedQuantityB } },
  });

  check("Historico creado por varios anos", totalSales === years * 12 * salesPerMonth, `${totalSales} ventas`);

  const pageOne = await request("/api/sales?page=1", { cookie: adminCookie });
  const expectedPages = Math.ceil(totalSales / 50);
  check(
    "Paginacion de historico largo",
    pageOne.status === 200 &&
      pageOne.data.sales.length === 50 &&
      pageOne.data.pagination.totalItems === totalSales &&
      pageOne.data.pagination.totalPages === expectedPages,
    `${pageOne.data.pagination?.totalItems || 0} ventas / ${pageOne.data.pagination?.totalPages || 0} paginas`
  );

  const lastPage = await request(`/api/sales?page=${expectedPages}`, { cookie: adminCookie });
  check("Ultima pagina de historico accesible", lastPage.status === 200 && lastPage.data.sales.length > 0, `${lastPage.data.sales?.length || 0} ventas`);

  const monthFrom = `${targetMonthPrefix}-01`;
  const monthTo = `${targetMonthPrefix}-31`;
  const monthResult = await request(`/api/sales?from=${monthFrom}&to=${monthTo}`, { cookie: adminCookie });
  check(
    "Filtro mensual consistente",
    monthResult.status === 200 && monthResult.data.pagination.totalItems === expectedTargetMonthSales,
    `${monthResult.data.pagination?.totalItems || 0}/${expectedTargetMonthSales}`
  );

  const rangeResult = await request(
    `/api/sales?from=${targetMonthPrefix}-10&to=${targetMonthPrefix}-15`,
    { cookie: adminCookie }
  );
  check(
    "Filtro por rango de dias consistente",
    rangeResult.status === 200 && rangeResult.data.pagination.totalItems === expectedRangeSales,
    `${rangeResult.data.pagination?.totalItems || 0}/${expectedRangeSales}`
  );

  const sellerAResult = await request(`/api/sales?sellerId=${sellerA.id}`, { cookie: adminCookie });
  check(
    "Filtro administrador por vendedor",
    sellerAResult.status === 200 && sellerAResult.data.pagination.totalItems === expectedSellerASales,
    `${sellerAResult.data.pagination?.totalItems || 0}/${expectedSellerASales}`
  );

  const sellerOwnHistory = await request("/api/sales", { cookie: sellerALogin.cookie });
  check(
    "Vendedor solo ve sus ventas",
    sellerOwnHistory.status === 200 && sellerOwnHistory.data.pagination.totalItems === expectedSellerASales,
    `${sellerOwnHistory.data.pagination?.totalItems || 0}/${expectedSellerASales}`
  );

  const folioProbe = `HIST-${suffix}-01-001`;
  const folioResult = await request(`/api/sales?folio=${folioProbe}`, { cookie: adminCookie });
  check("Busqueda por folio historico", folioResult.status === 200 && folioResult.data.pagination.totalItems === 1);

  const csv = await request("/api/sales/export", { cookie: adminCookie });
  const csvBuffer = Buffer.from(csv.data);
  const csvBody = csvText(csv.data);
  const expectedCsvRows = totalSales * 2 + 1;
  check(
    "CSV completo de historico largo",
    csv.status === 200 &&
      csvBuffer.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) &&
      csvRows(csvBody).length === expectedCsvRows &&
      csvBody.includes(productA.name) &&
      csvBody.includes(productB.name),
    `${csvRows(csvBody).length}/${expectedCsvRows} filas`
  );

  const monthCsv = await request(`/api/sales/export?from=${monthFrom}&to=${monthTo}`, { cookie: adminCookie });
  const monthCsvRows = csvRows(csvText(monthCsv.data)).length;
  check(
    "CSV filtrado por mes",
    monthCsv.status === 200 && monthCsvRows === expectedTargetMonthSales * 2 + 1,
    `${monthCsvRows}/${expectedTargetMonthSales * 2 + 1} filas`
  );

  const dashboardStart = performance.now();
  const dashboard = await request("/api/dashboard", { cookie: adminCookie });
  const dashboardMs = Math.round(performance.now() - dashboardStart);
  check(
    "Dashboard responde con historico largo",
    dashboard.status === 200 &&
      dashboard.data.metrics.salesCount === totalSales &&
      dashboard.data.metrics.totalSold === expectedTotalSold &&
      dashboardMs < 5000,
    `${dashboard.data.metrics?.salesCount || 0} ventas / ${dashboardMs} ms`
  );

  const failed = checks.filter((item) => !item.passed);
  console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones de historico aprobadas.`);
  if (failed.length > 0) {
    console.log("Fallos:", failed.map((item) => item.name));
    process.exit(1);
  }
} finally {
  await prisma.$disconnect();
}
