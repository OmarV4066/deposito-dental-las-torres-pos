import { randomUUID } from "node:crypto";

const baseUrl = process.env.STRESS_BASE_URL || "http://127.0.0.1:3100";
const adminEmail = process.env.STRESS_ADMIN_EMAIL || "admin@pruebas.local";
const adminPassword = process.env.STRESS_ADMIN_PASSWORD || "Admin123*";
const saleCount = Number.parseInt(process.env.STRESS_SALE_COUNT || "250", 10);
const batchSize = Number.parseInt(process.env.STRESS_BATCH_SIZE || "25", 10);
const duplicateRetryCount = Number.parseInt(process.env.STRESS_DUPLICATE_RETRIES || "15", 10);
const suffix = Date.now().toString(36);
const checks = [];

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
  const data = contentType.includes("application/json")
    ? await response.json()
    : await response.text();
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

async function getProduct(cookie, sku) {
  const result = await request(`/api/products?includeOutOfStock=true&q=${encodeURIComponent(sku)}`, { cookie });
  return result.data.products.find((product) => product.sku === sku);
}

const adminLogin = await login(adminEmail, adminPassword);
must("Login administrador", adminLogin.status === 200 && adminLogin.cookie, `HTTP ${adminLogin.status}`);
const adminCookie = adminLogin.cookie;

const sellerEmail = `stress.seller.${suffix}@local.test`;
const sellerPassword = "Seller123*";
const sellerCreate = await request("/api/users", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Vendedora Stress",
    email: sellerEmail,
    password: sellerPassword,
    role: "SELLER",
    imageUrl: null,
    isActive: true,
  },
});
must("Vendedora de stress creada", sellerCreate.status === 201, `HTTP ${sellerCreate.status}`);

const sellerLogin = await login(sellerEmail, sellerPassword);
must("Login vendedora stress", sellerLogin.status === 200 && sellerLogin.cookie, `HTTP ${sellerLogin.status}`);
const sellerCookie = sellerLogin.cookie;

const sku = `STRESS-SALES-${suffix}`;
const duplicateQuantity = 3;
const initialStock = saleCount + duplicateQuantity + 5;
const productCreate = await request("/api/products", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Producto stress ventas",
    description: "Producto temporal para prueba de carga de ventas.",
    sku,
    barcode: null,
    category: "Pruebas",
    unit: "Pieza",
    salePrice: 10,
    costPrice: 0,
    stock: initialStock,
    minStock: 1,
    isActive: true,
  },
});
must("Producto de stress creado", productCreate.status === 201, `HTTP ${productCreate.status}`);
const productId = productCreate.data.product.id;

const duplicateRequestId = randomUUID();
const duplicateResponses = await Promise.all(
  Array.from({ length: duplicateRetryCount }, () =>
    request("/api/sales", {
      method: "POST",
      cookie: sellerCookie,
      json: {
        requestId: duplicateRequestId,
        amountPaid: 30,
        items: [{ productId, quantity: duplicateQuantity }],
      },
    })
  )
);
must(
  "Tormenta de reintentos duplicados aceptada",
  duplicateResponses.every((sale) => sale.status === 201 || sale.status === 200),
  duplicateResponses.map((sale) => sale.status).join(", ")
);
const duplicateIds = duplicateResponses.map((sale) => sale.data.sale.id);
check("Reintentos duplicados apuntan a una sola venta", new Set(duplicateIds).size === 1);

const completedSales = [];
for (let offset = 0; offset < saleCount; offset += batchSize) {
  const currentBatchSize = Math.min(batchSize, saleCount - offset);
  const batch = await Promise.all(
    Array.from({ length: currentBatchSize }, () =>
      request("/api/sales", {
        method: "POST",
        cookie: sellerCookie,
        json: {
          requestId: randomUUID(),
          amountPaid: 10,
          items: [{ productId, quantity: 1 }],
        },
      })
    )
  );

  const failed = batch.filter((sale) => sale.status !== 201);
  must(
    `Lote de ventas ${offset + 1}-${offset + currentBatchSize}`,
    failed.length === 0,
    failed.map((sale) => sale.status).join(", ")
  );
  completedSales.push(...batch.map((sale) => sale.data.sale));
}

const folios = completedSales.map((sale) => sale.folio);
check("Folios unicos bajo carga", new Set(folios).size === saleCount, `${new Set(folios).size}/${saleCount}`);

const productAfterSales = await getProduct(adminCookie, sku);
const expectedStock = initialStock - duplicateQuantity - saleCount;
check("Stock final exacto bajo carga", productAfterSales?.stock === expectedStock, `stock ${productAfterSales?.stock}, esperado ${expectedStock}`);

const totalSold = completedSales.reduce((sum, sale) => sum + sale.total, 0);
check("Totales de ventas bajo carga", totalSold === saleCount * 10, `total ${totalSold}`);

const oversellSku = `STRESS-OVERSELL-${suffix}`;
const oversellStock = 10;
const oversellAttempts = 20;
const oversellProduct = await request("/api/products", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Producto stress sobreventa",
    description: "Producto temporal para validar bloqueo de sobreventa.",
    sku: oversellSku,
    barcode: null,
    category: "Pruebas",
    unit: "Pieza",
    salePrice: 7,
    costPrice: 0,
    stock: oversellStock,
    minStock: 1,
    isActive: true,
  },
});
must("Producto de sobreventa creado", oversellProduct.status === 201, `HTTP ${oversellProduct.status}`);

const oversellResponses = await Promise.all(
  Array.from({ length: oversellAttempts }, () =>
    request("/api/sales", {
      method: "POST",
      cookie: sellerCookie,
      json: {
        requestId: randomUUID(),
        amountPaid: 7,
        items: [{ productId: oversellProduct.data.product.id, quantity: 1 }],
      },
    })
  )
);
const oversellSuccesses = oversellResponses.filter((sale) => sale.status === 201);
const oversellBlocked = oversellResponses.filter((sale) => sale.status === 400);
check(
  "Sobreventa simultanea bloqueada exactamente",
  oversellSuccesses.length === oversellStock && oversellBlocked.length === oversellAttempts - oversellStock,
  `${oversellSuccesses.length} exitosas / ${oversellBlocked.length} bloqueadas`
);
const oversellProductAfter = await getProduct(adminCookie, oversellSku);
check("Stock nunca queda negativo", oversellProductAfter?.stock === 0, `stock ${oversellProductAfter?.stock}`);

const failed = checks.filter((item) => !item.passed);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones de stress aprobadas.`);
if (failed.length > 0) {
  console.log("Fallos:", failed.map((item) => item.name));
  process.exit(1);
}
