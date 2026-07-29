import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

function getDatabasePath() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl?.startsWith("file:")) {
    throw new Error('DATABASE_URL debe usar SQLite local, por ejemplo "file:./dev.db".');
  }
  const rawPath = databaseUrl.replace(/^file:/, "").split("?")[0];
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), rawPath);
}

const products = JSON.parse(
  readFileSync(new URL("./initial-products.json", import.meta.url), "utf8")
);
const dbPath = getDatabasePath();
const db = new Database(dbPath);
const now = new Date().toISOString();
const backupPath = path.join(
  path.dirname(dbPath),
  `respaldo-antes-inventario-real-${now.replace(/[:.]/g, "-")}.db`
);

try {
  db.pragma("foreign_keys = ON");
  await db.backup(backupPath);

  const replace = db.transaction(() => {
    db.prepare('DELETE FROM "SaleItem"').run();
    db.prepare('DELETE FROM "Sale"').run();
    db.prepare('DELETE FROM "Product"').run();

    const insert = db.prepare(
      `INSERT INTO "Product" (id, name, description, sku, barcode, category, unit, salePrice, costPrice, stock, minStock, isActive, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const product of products) {
      insert.run(
        `prd_${randomUUID().replace(/-/g, "")}`,
        product.name,
        product.description || null,
        product.sku,
        product.barcode || null,
        product.category || null,
        product.unit,
        product.salePrice,
        product.costPrice,
        product.stock,
        product.minStock,
        product.isActive ? 1 : 0,
        now,
        now
      );
    }
  });

  replace();
  console.log(`Inventario reemplazado con ${products.length} productos.`);
  console.log(`Respaldo creado en ${backupPath}`);
} finally {
  db.close();
}
