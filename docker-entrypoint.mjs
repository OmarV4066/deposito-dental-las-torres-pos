import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("/app/data", { recursive: true });
mkdirSync(process.env.UPLOADS_DIR || "/app/public/uploads/users", { recursive: true });

await import("./prisma/init-db.mjs");
await import("./prisma/seed.mjs");

const child = spawn("node", ["server.js"], {
  stdio: "inherit",
  env: process.env,
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 0);
});
