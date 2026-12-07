// Spielt die Prisma-Migrationen in die TEST-Datenbank ein (DATABASE_URL_TEST).
// Aufruf: npm run db:test:migrate
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

if (!process.env.DATABASE_URL_TEST) {
  console.error("DATABASE_URL_TEST ist nicht gesetzt (siehe .env.example).");
  process.exit(1);
}

execSync("npx prisma migrate deploy --schema packages/db/prisma/schema.prisma", {
  stdio: "inherit",
  env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_TEST },
});
