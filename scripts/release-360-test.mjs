import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const host = "127.0.0.1";
const adminEmail = "admin@pruebas.local";
const adminPassword = "Admin123*";
const testRoot = mkdtempSync(path.join(tmpdir(), "deposito-dental-release-"));
const standaloneServer = path.resolve(".next/standalone/server.js");

function runNode(args, env, label) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      env: { ...process.env, ...env },
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} terminó con ${signal || `código ${code}`}.`));
    });
  });
}

async function waitForServer(baseUrl, child) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`El servidor terminó antes de responder en ${baseUrl}.`);
    }
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`El servidor no respondió a tiempo en ${baseUrl}.`);
}

async function stopServer(child) {
  if (child.exitCode !== null) return;
  child.kill("SIGTERM");
  await new Promise((resolve) => {
    const timeout = setTimeout(() => {
      if (child.exitCode === null) child.kill("SIGKILL");
    }, 5_000);
    child.once("exit", () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}

async function runSuite({
  name,
  port,
  script,
  suiteEnv,
}) {
  const suiteDirectory = path.join(testRoot, name);
  const databaseUrl = `file:${path.join(suiteDirectory, "test.db")}`;
  const uploadsDir = path.join(suiteDirectory, "uploads");
  const baseUrl = `http://${host}:${port}`;
  const env = {
    DATABASE_URL: databaseUrl,
    UPLOADS_DIR: uploadsDir,
    ADMIN_NAME: "Administración Pruebas",
    ADMIN_EMAIL: adminEmail,
    ADMIN_PASSWORD: adminPassword,
    SESSION_COOKIE_SECURE: "false",
    NODE_ENV: "production",
    HOSTNAME: host,
    PORT: String(port),
    ...suiteEnv,
  };

  console.log(`\n=== ${name.toUpperCase()} ===`);
  mkdirSync(suiteDirectory, { recursive: true });
  await runNode(["prisma/init-db.mjs"], env, `${name}: inicialización`);
  await runNode(["prisma/seed.mjs"], env, `${name}: seed`);

  const server = spawn(process.execPath, [standaloneServer], {
    env: { ...process.env, ...env },
    stdio: "inherit",
  });

  try {
    await waitForServer(baseUrl, server);
    await runNode([script], env, name);
  } finally {
    await stopServer(server);
  }
}

try {
  await runSuite({
    name: "smoke",
    port: 3211,
    script: "scripts/smoke-test.mjs",
    suiteEnv: {
      SMOKE_BASE_URL: `http://${host}:3211`,
      SMOKE_ADMIN_EMAIL: adminEmail,
      SMOKE_ADMIN_PASSWORD: adminPassword,
    },
  });

  await runSuite({
    name: "stress",
    port: 3212,
    script: "scripts/sales-stress-test.mjs",
    suiteEnv: {
      STRESS_BASE_URL: `http://${host}:3212`,
      STRESS_ADMIN_EMAIL: adminEmail,
      STRESS_ADMIN_PASSWORD: adminPassword,
      STRESS_SALE_COUNT: "1000",
      STRESS_BATCH_SIZE: "25",
      STRESS_DUPLICATE_RETRIES: "50",
    },
  });

  await runSuite({
    name: "history",
    port: 3213,
    script: "scripts/history-robustness-test.mjs",
    suiteEnv: {
      HISTORY_BASE_URL: `http://${host}:3213`,
      HISTORY_ADMIN_EMAIL: adminEmail,
      HISTORY_ADMIN_PASSWORD: adminPassword,
      HISTORY_YEARS: "15",
      HISTORY_SALES_PER_MONTH: "100",
    },
  });

  console.log("\nPruebas de liberación 360 completadas correctamente.");
} finally {
  rmSync(testRoot, { recursive: true, force: true });
}
