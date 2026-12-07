import { defineConfig, devices } from "@playwright/test";

// Playwright-Konfiguration für den E2E-Test des Demo-Ablaufs.
// Voraussetzung: Die App läuft lokal über "swa start" (http://localhost:4280),
// inklusive Datenbank. Andere Adresse über E2E_BASE_URL.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:4280",
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Smartphone-Breite 360 px (NF: nutzbar ab 360 px)
    { name: "mobil", use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 740 } } },
  ],
});
