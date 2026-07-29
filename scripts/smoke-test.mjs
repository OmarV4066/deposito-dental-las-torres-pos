import { randomUUID } from "node:crypto";

const baseUrl = process.env.SMOKE_BASE_URL || "http://127.0.0.1:3100";
const adminEmail = process.env.SMOKE_ADMIN_EMAIL || "admin@pruebas.local";
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD || "Admin123*";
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

function isCustomerSafeMessage(value) {
  return (
    typeof value === "string" &&
    value.length > 10 &&
    !/(prisma|constraint|database|sqlite|stack|invocation|exception)/i.test(value)
  );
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
  else if (
    contentType.includes("application/pdf") ||
    contentType.includes("image/") ||
    contentType.includes("text/csv")
  ) data = new Uint8Array(await response.arrayBuffer());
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

async function getProducts(cookie) {
  return request("/api/products?includeOutOfStock=true", { cookie });
}

const unauthorized = await request("/api/dashboard");
check("API privada rechaza solicitudes sin sesion", unauthorized.status === 401, `HTTP ${unauthorized.status}`);

const malformedLogin = await request("/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: "{",
});
check(
  "Login malformado responde con ayuda no tecnica",
  malformedLogin.status === 400 && isCustomerSafeMessage(malformedLogin.data.error),
  `HTTP ${malformedLogin.status}`
);

const missingLogin = await login("", "");
check(
  "Login incompleto explica los datos requeridos",
  missingLogin.status === 400 && isCustomerSafeMessage(missingLogin.data.error),
  `HTTP ${missingLogin.status}`
);

const invalidLogin = await login("usuario.inexistente@local.test", "Incorrecta123*");
check(
  "Credenciales incorrectas no exponen detalles internos",
  invalidLogin.status === 401 && isCustomerSafeMessage(invalidLogin.data.error),
  `HTTP ${invalidLogin.status}`
);

const adminLogin = await login(adminEmail, adminPassword);
must("Login de administrador por correo", adminLogin.status === 200 && adminLogin.cookie, `HTTP ${adminLogin.status}`);
const adminCookie = adminLogin.cookie;

const adminNameLogin = await login(adminLogin.data.user.name.toUpperCase(), adminPassword);
check("Login por nombre sin importar mayusculas", adminNameLogin.status === 200, `HTTP ${adminNameLogin.status}`);

const catalog = await getProducts(adminCookie);
must("Catalogo inicial completo", catalog.status === 200 && catalog.data.products.length === 492, `${catalog.data.products?.length || 0} productos`);

const pricedCandidate = catalog.data.products.find((product) => product.stock >= 2 && product.salePrice === 0);
const zeroPriceCandidate = catalog.data.products.find((product) => product.id !== pricedCandidate?.id && product.salePrice === 0);
must("Productos de prueba disponibles", Boolean(pricedCandidate && zeroPriceCandidate));

const zeroPriceSale = await request("/api/sales", {
  method: "POST",
  cookie: adminCookie,
  json: { amountPaid: 100, items: [{ productId: zeroPriceCandidate.id, quantity: 1 }] },
});
check("Venta bloqueada sin precio", zeroPriceSale.status === 400, `HTTP ${zeroPriceSale.status}`);

const priceUpdate = await request(`/api/products/${pricedCandidate.id}`, {
  method: "PATCH",
  cookie: adminCookie,
  json: { salePrice: 100, costPrice: 60, stock: 2, minStock: 1 },
});
must("Actualizacion de precio y stock", priceUpdate.status === 200 && priceUpdate.data.product.salePrice === 100);

const temporaryProduct = await request("/api/products", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Producto flujo completo smoke",
    description: "Alta inicial para recorrido automatizado",
    sku: `SMOKE-TEMP-${suffix}`,
    barcode: `9${String(Date.now()).slice(-11)}`,
    category: "Pruebas",
    unit: "Pieza",
    salePrice: 10,
    costPrice: 5,
    stock: 10,
    minStock: 2,
    isActive: true,
  },
});
must("Alta de producto", temporaryProduct.status === 201, `HTTP ${temporaryProduct.status}`);

const partialNameSearch = await request("/api/products?q=flujo", { cookie: adminCookie });
check(
  "Busqueda parcial encuentra por nombre",
  partialNameSearch.status === 200 &&
    partialNameSearch.data.products.some((product) => product.id === temporaryProduct.data.product.id)
);

const partialSkuSearch = await request(`/api/products?q=${encodeURIComponent(suffix.toUpperCase())}`, {
  cookie: adminCookie,
});
check(
  "Busqueda parcial encuentra por SKU",
  partialSkuSearch.status === 200 &&
    partialSkuSearch.data.products.some((product) => product.id === temporaryProduct.data.product.id)
);

const barcodeSearch = await request(
  `/api/products?q=${encodeURIComponent(temporaryProduct.data.product.barcode)}`,
  { cookie: adminCookie }
);
check(
  "Busqueda encuentra por codigo de barras",
  barcodeSearch.status === 200 &&
    barcodeSearch.data.products.some((product) => product.id === temporaryProduct.data.product.id)
);

const lifecycleProductUpdate = await request(`/api/products/${temporaryProduct.data.product.id}`, {
  method: "PATCH",
  cookie: adminCookie,
  json: {
    name: "Producto actualizado flujo completo",
    description: "Producto listo para venta de liberacion",
    salePrice: 25.25,
    costPrice: 12.5,
    stock: 10,
    minStock: 2,
  },
});
must(
  "Edicion carga y conserva los datos del producto",
  lifecycleProductUpdate.status === 200 &&
    lifecycleProductUpdate.data.product.name === "Producto actualizado flujo completo" &&
    lifecycleProductUpdate.data.product.salePrice === 25.25 &&
    lifecycleProductUpdate.data.product.stock === 10
);

const duplicateSku = await request("/api/products", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Producto SKU duplicado",
    sku: temporaryProduct.data.product.sku,
    category: "Pruebas",
    unit: "Pieza",
    salePrice: 10,
    costPrice: 5,
    stock: 1,
    minStock: 0,
    isActive: true,
  },
});
check("SKU duplicado devuelve conflicto controlado", duplicateSku.status === 409, `HTTP ${duplicateSku.status}`);

const sellerEmail = `vendedor.smoke.${suffix}@local.test`;
const sellerPassword = "Seller123*";
const sellerCreate = await request("/api/users", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Vendedora Smoke",
    email: sellerEmail,
    password: sellerPassword,
    role: "SELLER",
    imageUrl: null,
    isActive: true,
  },
});
must("Alta de vendedora", sellerCreate.status === 201, `HTTP ${sellerCreate.status}`);
const sellerId = sellerCreate.data.user.id;

const duplicateEmail = await request("/api/users", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Vendedora Duplicada",
    email: sellerEmail,
    password: sellerPassword,
    role: "SELLER",
    imageUrl: null,
    isActive: true,
  },
});
check("Correo duplicado devuelve conflicto controlado", duplicateEmail.status === 409, `HTTP ${duplicateEmail.status}`);

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z2S8AAAAASUVORK5CYII=", "base64");
const avatarForm = new FormData();
avatarForm.set("userId", sellerId);
avatarForm.set("file", new File([png], "avatar.png", { type: "image/png" }));
const avatarUpload = await request("/api/users/avatar", { method: "POST", cookie: adminCookie, body: avatarForm });
must("Carga persistente de avatar", avatarUpload.status === 200 && avatarUpload.data.imageUrl, `HTTP ${avatarUpload.status}`);
const avatarRead = await request(avatarUpload.data.imageUrl);
check("Lectura dinamica del avatar", avatarRead.status === 200 && avatarRead.data.length === png.length, `HTTP ${avatarRead.status}`);

const sellerLogin = await login(sellerEmail, sellerPassword);
must("Login de vendedora", sellerLogin.status === 200 && sellerLogin.data.user.role === "SELLER", `HTTP ${sellerLogin.status}`);
const sellerCookie = sellerLogin.cookie;

const sellerDashboard = await request("/api/dashboard", { cookie: sellerCookie });
check("Vendedora no accede al dashboard", sellerDashboard.status === 403, `HTTP ${sellerDashboard.status}`);
const sellerUsers = await request("/api/users", { cookie: sellerCookie });
check("Vendedora no accede a usuarios", sellerUsers.status === 403, `HTTP ${sellerUsers.status}`);
const sellerInventoryPdf = await request("/api/products/export", { cookie: sellerCookie });
check("Vendedora no exporta inventario", sellerInventoryPdf.status === 403, `HTTP ${sellerInventoryPdf.status}`);
const sellerProductCreate = await request("/api/products", {
  method: "POST",
  cookie: sellerCookie,
  json: {
    name: "Intento sin permiso",
    sku: `SELLER-DENIED-${suffix}`,
    unit: "Pieza",
    salePrice: 1,
    costPrice: 0,
    stock: 1,
    minStock: 0,
    isActive: true,
  },
});
check("Vendedora no puede dar de alta productos", sellerProductCreate.status === 403, `HTTP ${sellerProductCreate.status}`);
const sellerProductUpdate = await request(`/api/products/${temporaryProduct.data.product.id}`, {
  method: "PATCH",
  cookie: sellerCookie,
  json: { stock: 999 },
});
check("Vendedora no puede editar inventario", sellerProductUpdate.status === 403, `HTTP ${sellerProductUpdate.status}`);

const zeroPriceQuote = await request("/api/quotations/export", {
  method: "POST",
  cookie: sellerCookie,
  json: { customerName: "Cliente Smoke", items: [{ productId: zeroPriceCandidate.id, quantity: 1 }] },
});
check("Cotizacion bloqueada sin precio", zeroPriceQuote.status === 400, `HTTP ${zeroPriceQuote.status}`);

const overStock = await request("/api/sales", {
  method: "POST",
  cookie: sellerCookie,
  json: { amountPaid: 300, items: [{ productId: pricedCandidate.id, quantity: 3 }] },
});
check("Venta bloqueada por stock insuficiente", overStock.status === 400, `HTTP ${overStock.status}`);

const underPayment = await request("/api/sales", {
  method: "POST",
  cookie: sellerCookie,
  json: { amountPaid: 99, items: [{ productId: pricedCandidate.id, quantity: 1 }] },
});
check("Venta bloqueada por pago insuficiente", underPayment.status === 400, `HTTP ${underPayment.status}`);

const stockBeforeSale = (await getProducts(adminCookie)).data.products.find((product) => product.id === pricedCandidate.id).stock;
check("Intentos fallidos no descuentan stock", stockBeforeSale === 2, `stock ${stockBeforeSale}`);

const completedSale = await request("/api/sales", {
  method: "POST",
  cookie: sellerCookie,
  json: { amountPaid: 150, items: [{ productId: pricedCandidate.id, quantity: 1 }] },
});
must("Venta completada", completedSale.status === 201, `HTTP ${completedSale.status}`);
check("Calculo de total y cambio", completedSale.data.sale.total === 100 && completedSale.data.sale.change === 50);

const stockAfterSale = (await getProducts(adminCookie)).data.products.find((product) => product.id === pricedCandidate.id).stock;
check("Descuento atomico de stock", stockAfterSale === 1, `stock ${stockAfterSale}`);

const saleDetail = await request(`/api/sales/${completedSale.data.sale.id}`, { cookie: sellerCookie });
check("Detalle historico conserva nombre y precio", saleDetail.status === 200 && saleDetail.data.sale.items[0].productName === pricedCandidate.name && saleDetail.data.sale.items[0].unitPrice === 100);

const lifecycleRequestId = randomUUID();
const lifecycleSale = await request("/api/sales", {
  method: "POST",
  cookie: sellerCookie,
  json: {
    requestId: lifecycleRequestId,
    amountPaid: 100,
    items: [{ productId: temporaryProduct.data.product.id, quantity: 3 }],
  },
});
must("Venta del producto creado en la prueba", lifecycleSale.status === 201, `HTTP ${lifecycleSale.status}`);
check(
  "Total y cambio admiten centavos",
  lifecycleSale.data.sale.total === 75.75 && lifecycleSale.data.sale.change === 24.25
);
const lifecycleStock = (await getProducts(adminCookie)).data.products.find(
  (product) => product.id === temporaryProduct.data.product.id
).stock;
check("Venta descuenta la cantidad exacta del producto nuevo", lifecycleStock === 7, `stock ${lifecycleStock}`);

const historicalProductName = lifecycleProductUpdate.data.product.name;
const historicalProductPrice = lifecycleProductUpdate.data.product.salePrice;
const postSaleProductUpdate = await request(`/api/products/${temporaryProduct.data.product.id}`, {
  method: "PATCH",
  cookie: adminCookie,
  json: { name: "Producto renombrado despues de venta", salePrice: 99.99 },
});
must("Producto puede actualizarse despues de venderse", postSaleProductUpdate.status === 200);
const lifecycleSaleDetail = await request(`/api/sales/${lifecycleSale.data.sale.id}`, {
  cookie: sellerCookie,
});
check(
  "Venta conserva nombre y precio aunque cambie el inventario",
  lifecycleSaleDetail.status === 200 &&
    lifecycleSaleDetail.data.sale.items[0].productName === historicalProductName &&
    lifecycleSaleDetail.data.sale.items[0].unitPrice === historicalProductPrice
);

const quotation = await request("/api/quotations/export", {
  method: "POST",
  cookie: sellerCookie,
  json: { customerName: "Cliente Smoke", notes: "Prueba funcional", items: [{ productId: pricedCandidate.id, quantity: 1 }] },
});
check("Cotizacion PDF", quotation.status === 200 && quotation.data.length > 5000 && Buffer.from(quotation.data.slice(0, 4)).toString() === "%PDF", `${quotation.data.length || 0} bytes`);

const inventoryPdf = await request("/api/products/export", { cookie: adminCookie });
check("Inventario PDF para administrador", inventoryPdf.status === 200 && inventoryPdf.data.length > 5000 && Buffer.from(inventoryPdf.data.slice(0, 4)).toString() === "%PDF");

const paginationProduct = await request("/api/products", {
  method: "POST",
  cookie: adminCookie,
  json: {
    name: "Producto paginacion smoke",
    sku: `SMOKE-PAGE-${suffix}`,
    category: "Pruebas",
    unit: "Pieza",
    salePrice: 1,
    costPrice: 0,
    stock: 90,
    minStock: 5,
    isActive: true,
  },
});
must("Producto para paginacion creado", paginationProduct.status === 201);

const duplicateRequestId = randomUUID();
const duplicateRequestSales = await Promise.all(
  Array.from({ length: 2 }, () =>
    request("/api/sales", {
      method: "POST",
      cookie: sellerCookie,
      json: {
        requestId: duplicateRequestId,
        amountPaid: 1,
        items: [{ productId: paginationProduct.data.product.id, quantity: 1 }],
      },
    })
  )
);
must(
  "Reintento duplicado de venta responde correctamente",
  duplicateRequestSales.every((sale) => sale.status === 201 || sale.status === 200),
  duplicateRequestSales.map((sale) => sale.status).join(", ")
);
const duplicateSaleIds = duplicateRequestSales.map((sale) => sale.data.sale.id);
check("Reintento duplicado conserva una sola venta", new Set(duplicateSaleIds).size === 1);
const stockAfterDuplicateRetry = (await getProducts(adminCookie)).data.products.find(
  (product) => product.id === paginationProduct.data.product.id
).stock;
check("Reintento duplicado descuenta stock una sola vez", stockAfterDuplicateRetry === 89, `stock ${stockAfterDuplicateRetry}`);

const concurrentSales = await Promise.all(
  Array.from({ length: 12 }, () =>
    request("/api/sales", {
      method: "POST",
      cookie: sellerCookie,
      json: { amountPaid: 1, items: [{ productId: paginationProduct.data.product.id, quantity: 1 }] },
    })
  )
);
must(
  "Ventas simultaneas completadas",
  concurrentSales.every((sale) => sale.status === 201),
  concurrentSales.map((sale) => sale.status).join(", ")
);
const concurrentFolios = concurrentSales.map((sale) => sale.data.sale.folio);
check("Ventas simultaneas con folio unico", new Set(concurrentFolios).size === concurrentFolios.length);

for (let index = 0; index < 51; index += 1) {
  const sale = await request("/api/sales", {
    method: "POST",
    cookie: sellerCookie,
    json: { amountPaid: 1, items: [{ productId: paginationProduct.data.product.id, quantity: 1 }] },
  });
  if (sale.status !== 201) throw new Error(`Venta de paginacion ${index + 1}: HTTP ${sale.status}`);
}
check("51 ventas consecutivas con folio unico", true);

const historyPageOne = await request("/api/sales?page=1", { cookie: sellerCookie });
const historyPageTwo = await request("/api/sales?page=2", { cookie: sellerCookie });
check("Historial pagina cada 50 ventas", historyPageOne.data.sales.length === 50 && historyPageTwo.data.sales.length === 16 && historyPageOne.data.pagination.totalPages === 2, `paginas ${historyPageOne.data.sales.length}/${historyPageTwo.data.sales.length}`);
const folios = [...historyPageOne.data.sales, ...historyPageTwo.data.sales].map((sale) => sale.folio);
check("Folios historicos sin duplicados", new Set(folios).size === 66, `${new Set(folios).size} unicos`);

const sellerCsv = await request("/api/sales/export", { cookie: sellerCookie });
const sellerCsvBytes = Buffer.from(sellerCsv.data);
const sellerCsvText = sellerCsvBytes.toString("utf8");
check(
  "Historico CSV completo",
  sellerCsv.status === 200 &&
    sellerCsvBytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])) &&
    sellerCsvText.includes(completedSale.data.sale.folio) &&
    sellerCsvText.includes(pricedCandidate.name) &&
    sellerCsvText.includes(historicalProductName)
);

const dashboard = await request("/api/dashboard", { cookie: adminCookie });
check("Dashboard usa datos reales", dashboard.status === 200 && dashboard.data.metrics.salesCount === 66 && dashboard.data.metrics.totalSold === 239.75, `${dashboard.data.metrics.salesCount} ventas / ${dashboard.data.metrics.totalSold}`);

const productDelete = await request(`/api/products/${pricedCandidate.id}`, { method: "DELETE", cookie: adminCookie });
check("Producto vendido se desactiva y conserva historial", productDelete.status === 200 && productDelete.data.product?.isActive === false);
const lifecycleProductDelete = await request(`/api/products/${temporaryProduct.data.product.id}`, {
  method: "DELETE",
  cookie: adminCookie,
});
check(
  "Producto del flujo completo se desactiva y conserva su venta",
  lifecycleProductDelete.status === 200 && lifecycleProductDelete.data.product?.isActive === false
);

const sellerDelete = await request(`/api/users/${sellerId}`, { method: "DELETE", cookie: adminCookie });
check("Vendedora con ventas se desactiva", sellerDelete.status === 200 && sellerDelete.data.user?.isActive === false);
const inactiveSession = await request("/api/auth/me", { cookie: sellerCookie });
check("Sesion de usuario inactivo queda invalidada", inactiveSession.status === 401, `HTTP ${inactiveSession.status}`);
const inactiveLogin = await login(sellerEmail, sellerPassword);
check(
  "Usuario inactivo no inicia sesion y recibe ayuda clara",
  inactiveLogin.status === 403 && isCustomerSafeMessage(inactiveLogin.data.error),
  `HTTP ${inactiveLogin.status}`
);

const failed = checks.filter((item) => !item.passed);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones aprobadas.`);
if (failed.length > 0) {
  console.log("Fallos:", failed.map((item) => item.name));
  process.exit(1);
}
