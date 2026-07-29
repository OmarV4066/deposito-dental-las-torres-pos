import Database from "better-sqlite3";
import { randomBytes, randomUUID, scrypt as scryptCallback } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import path from "node:path";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const initialProducts = JSON.parse(
  readFileSync(new URL("./initial-products.json", import.meta.url), "utf8")
);

function getDatabasePath() {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl?.startsWith("file:")) {
    throw new Error('DATABASE_URL debe ser SQLite local, por ejemplo "file:./dev.db".');
  }

  const rawPath = databaseUrl.replace(/^file:/, "").split("?")[0];
  return path.isAbsolute(rawPath) ? rawPath : path.resolve(process.cwd(), rawPath);
}

async function hashPassword(password) {
  if (String(password || "").length < 8) {
    throw new Error("ADMIN_PASSWORD debe tener al menos 8 caracteres.");
  }

  const salt = randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_PARAMS);
  return ["scrypt", SCRYPT_PARAMS.N, SCRYPT_PARAMS.r, SCRYPT_PARAMS.p, salt, derivedKey.toString("hex")].join("$");
}

function createId(prefix) {
  return `${prefix}_${randomUUID().replace(/-/g, "")}`;
}

async function main() {
  const db = new Database(getDatabasePath());
  const now = new Date().toISOString();
  const adminEmail = (process.env.ADMIN_EMAIL || "admin@lastorres.local").trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin123*";
  const adminName = process.env.ADMIN_NAME || "Administrador Las Torres";

  try {
    const existingUser = db.prepare('SELECT id FROM "User" WHERE email = ? LIMIT 1').get(adminEmail);

    if (!existingUser) {
      db.prepare(
        `INSERT INTO "User" (id, name, email, passwordHash, role, imageUrl, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(createId("usr"), adminName, adminEmail, await hashPassword(adminPassword), "ADMIN", null, 1, now, now);
      console.log(`Administrador creado: ${adminEmail}`);
    } else {
      console.log(`Administrador existente: ${adminEmail}`);
    }

    const countProducts = db.prepare('SELECT COUNT(*) as total FROM "Product"').get().total;
    if (countProducts === 0) {
      const insertProduct = db.prepare(
        `INSERT INTO "Product" (id, name, description, sku, barcode, category, unit, salePrice, costPrice, stock, minStock, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );

      for (const product of initialProducts) {
        insertProduct.run(
          createId("prd"),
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
      console.log(`${initialProducts.length} productos iniciales creados.`);
    }
  } finally {
    db.close();
  }
}

main().catch((error) => {
  console.error("No se pudo ejecutar el seed:", error);
  process.exit(1);
});
