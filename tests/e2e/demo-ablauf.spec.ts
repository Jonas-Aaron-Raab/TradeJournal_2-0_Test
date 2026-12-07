import { test, expect, type Page } from "@playwright/test";

// E2E-Test für den Demo-Ablauf der Zwischenpräsentation M3:
// Anmelden -> Trade anlegen (offen) -> ungültige Eingabe zeigt Fehler -> Trade abschließen
// -> in der Liste prüfen -> Trade löschen -> Abmelden
//
// Läuft gegen "swa start" (lokal). Die Anmeldung übernimmt dort der Emulator der SWA CLI,
// bei dem man eine beliebige Test-Identität eintragen kann.

// Heutiges Datum in Berlin als YYYY-MM-DD
function heute(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
}

// Im lokalen Emulator mit einer neuen Test-Person anmelden (jedes Mal ein leeres Konto)
async function anmelden(page: Page, name: string) {
  await page.goto("/journal");
  // Ohne Anmeldung landet man auf /login
  await expect(page).toHaveURL(/\/login/);
  await page.getByRole("link", { name: "Mit GitHub anmelden" }).click();

  // Formular des SWA-Emulators. Es füllt sich nach dem Laden selbst mit einer Zufalls-ID
  // und übernimmt nur echte Tastatureingaben (fill() wird ignoriert) -> tippen.
  await expect(page.locator("#userId")).not.toHaveValue("");
  await page.locator("#userId").clear();
  await page.locator("#userId").pressSequentially(`e2e-${name}-${Date.now()}`);
  await page.locator("#userDetails").pressSequentially(name);
  await page.locator("#submit").click();

  await expect(page).toHaveURL(/\/journal/);
  await expect(page.getByRole("heading", { name: "Journal" })).toBeVisible();
  // Der Name aus dem Emulator steht oben in der Navigation
  await expect(page.getByRole("navigation")).toContainText(name);
}

test("Demo-Ablauf: anlegen, Fehler, abschließen, löschen, abmelden", async ({ page }) => {
  await anmelden(page, "demo");

  // Neues Konto -> Leerzustand
  await expect(page.getByText("Noch keine Trades.")).toBeVisible();

  // --- Trade anlegen ---
  await page.getByRole("link", { name: "Neuer Trade" }).first().click();
  await expect(page.getByRole("heading", { name: "Neuer Trade" })).toBeVisible();

  // Vorbelegungen: Kaufdatum heute, Gebühren 0,00
  await expect(page.getByLabel("Kaufdatum *")).toHaveValue(heute());
  await expect(page.getByLabel(/^Gebühren/)).toHaveValue("0,00");

  await page.getByRole("button", { name: /Neues Wertpapier per ISIN/ }).click();
  await page.getByLabel("ISIN *").fill("DE0007164600");
  await page.getByLabel("Name *").fill("SAP SE");
  await page.getByLabel("Stückzahl *").fill("10");

  // --- Ungültige Eingabe: Kurs 0 zeigt Feldfehler, Speichern gesperrt ---
  const speichern = page.getByRole("button", { name: "Speichern" });
  await page.getByLabel(/^Kaufkurs/).fill("0");
  await expect(page.getByText("Der Kaufkurs muss größer als 0 sein.")).toBeVisible();
  await expect(speichern).toBeDisabled();

  // Korrigieren und speichern
  await page.getByLabel(/^Kaufkurs/).fill("100,00");
  await expect(page.getByText("Der Kaufkurs muss größer als 0 sein.")).toBeHidden();
  await page.getByLabel("Schlagwörter").fill("Tech");
  await page.getByLabel("Schlagwörter").press("Enter");
  await expect(speichern).toBeEnabled();
  await speichern.click();

  // Detailseite: Status offen, Ergebnis "–"
  await expect(page.getByRole("heading", { name: "SAP SE" })).toBeVisible();
  await expect(page.getByText("Offen", { exact: true })).toBeVisible();

  // --- Trade abschließen ---
  await page.getByRole("button", { name: "Bearbeiten / Abschließen" }).click();
  await page.getByLabel("Verkaufsdatum").fill(heute());
  // Nur Verkaufsdatum -> Hinweis, dass der Kurs fehlt
  await expect(page.getByText("Für den Abschluss fehlt: Verkaufskurs")).toBeVisible();
  await expect(speichern).toBeDisabled();
  await page.getByLabel(/^Verkaufskurs/).fill("110,00");
  await speichern.click();

  await expect(page.getByText("Gespeichert. Der Trade ist abgeschlossen.")).toBeVisible();
  await expect(page.getByText("Abgeschlossen", { exact: true })).toBeVisible();

  // --- In der Liste prüfen ---
  await page.getByRole("link", { name: "Journal", exact: true }).click();
  const zeile = page.getByRole("row", { name: /SAP SE/ });
  await expect(zeile).toBeVisible();
  await expect(zeile.getByText("Abgeschlossen")).toBeVisible();
  await expect(zeile.getByText("110,00 €")).toBeVisible();

  // --- Trade löschen (mit Sicherheitsabfrage) ---
  await zeile.getByRole("link", { name: "SAP SE" }).click();
  await page.getByRole("button", { name: "Löschen" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Trade SAP SE vom");
  await expect(dialog).toContainText("endgültig löschen?");
  await dialog.getByRole("button", { name: "Endgültig löschen" }).click();

  await expect(page).toHaveURL(/\/journal/);
  await expect(page.getByText("Trade gelöscht.")).toBeVisible();
  await expect(page.getByText("Noch keine Trades.")).toBeVisible();

  // --- Abmelden ---
  await page.getByRole("link", { name: "Abmelden" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto("/journal");
  await expect(page).toHaveURL(/\/login/);
});

test("Datentrennung: fremde Trade-ID liefert 404", async ({ page, browser }) => {
  // Person A legt per API einen Trade an
  await anmelden(page, "anna");
  const antwort = await page.request.post("/api/v1/trades", {
    data: {
      isin: "DE0007236101",
      wertpapierName: "Siemens AG",
      stueckzahl: "1",
      kaufdatum: heute(),
      kaufkurs: "100.00",
    },
  });
  expect(antwort.status()).toBe(201);
  const trade = await antwort.json();

  // Person B (eigener Browser-Kontext) sieht ihn nicht, auch nicht per URL
  const kontextB = await browser.newContext();
  const seiteB = await kontextB.newPage();
  await anmelden(seiteB, "bert");
  const fremd = await seiteB.request.get(`/api/v1/trades/${trade.id}`);
  expect(fremd.status()).toBe(404);
  await seiteB.goto(`/trades/${trade.id}`);
  await expect(seiteB.getByText("Diesen Trade gibt es nicht (mehr).")).toBeVisible();
  await kontextB.close();
});
