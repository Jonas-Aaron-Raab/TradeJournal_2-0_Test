// Wird vor jeder Testdatei ausgeführt.
// Lädt die .env (falls vorhanden) und schaltet die Tests auf die TEST-Datenbank um,
// damit die Integrationstests nie die normale Entwicklungsdatenbank leeren.
import { existsSync } from "node:fs";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

if (process.env.DATABASE_URL_TEST) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
}
