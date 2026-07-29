import { copyFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, {
    env: process.env,
    stdio: "inherit",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("Se creó .env a partir de .env.example.");
}

run(process.execPath, ["--env-file-if-exists=.env", "prisma/init-db.mjs"]);
run(process.execPath, ["--env-file-if-exists=.env", "prisma/seed.mjs"]);

console.log("\nConfiguración local terminada.");
console.log("Ejecuta `npm run dev` y abre http://localhost:3000.");
