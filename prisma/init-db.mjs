import Database from "better-sqlite3";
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

const dbPath = getDatabasePath();
const migrationPath = path.join(
  process.cwd(),
  "prisma",
  "migrations",
  "20260618000000_init",
  "migration.sql"
);

const db = new Database(dbPath);

try {
  db.pragma("foreign_keys = ON");
  db.exec(readFileSync(migrationPath, "utf8"));
  console.log(`Base SQLite inicializada en ${dbPath}`);
} finally {
  db.close();
}
