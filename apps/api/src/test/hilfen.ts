// Hilfsfunktionen für die Integrationstests der API
import { HttpRequest, InvocationContext } from "@azure/functions";
import { prisma } from "@tj/db";

// Gibt es eine Test-Datenbank? Sonst werden die Integrationstests übersprungen.
export const HAT_TEST_DB = Boolean(process.env.DATABASE_URL_TEST);

// Zwei Test-Personen, um die Datentrennung zu prüfen
export const ANNA = { identityProvider: "github", userId: "test-anna", userDetails: "anna" };
export const BERT = { identityProvider: "aad", userId: "test-bert", userDetails: "bert" };

type Person = typeof ANNA;

// Baut eine Anfrage so, wie sie von Static Web Apps an die Function kommt
export function anfrage(optionen: {
  method?: string;
  pfad: string;
  person?: Person;
  body?: unknown;
  headers?: Record<string, string>;
  params?: Record<string, string>;
}): HttpRequest {
  const headers: Record<string, string> = { ...optionen.headers };
  if (optionen.person) {
    const principal = { ...optionen.person, userRoles: ["anonymous", "authenticated"] };
    headers["x-ms-client-principal"] = Buffer.from(JSON.stringify(principal)).toString("base64");
  }
  if (optionen.body !== undefined) {
    headers["content-type"] = "application/json";
  }
  return new HttpRequest({
    method: optionen.method ?? "GET",
    url: "http://localhost/api" + optionen.pfad,
    headers,
    params: optionen.params,
    body: optionen.body !== undefined ? { string: JSON.stringify(optionen.body) } : undefined,
  });
}

export function kontext(): InvocationContext {
  return new InvocationContext({ functionName: "test" });
}

// Löscht alle Daten aus der Test-Datenbank (Reihenfolge wegen Fremdschlüsseln!)
export async function leereDatenbank() {
  await prisma.tradeSchlagwort.deleteMany();
  await prisma.trade.deleteMany();
  await prisma.schlagwort.deleteMany();
  await prisma.strategie.deleteMany();
  await prisma.wertpapier.deleteMany();
  await prisma.benutzer.deleteMany();
}

// Liest den Body einer Antwort als JSON (egal ob jsonBody oder body-String)
// "any" ist hier ok, weil die Tests die Felder direkt prüfen
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function jsonAus(antwort: { jsonBody?: unknown; body?: unknown }): any {
  if (antwort.jsonBody !== undefined) return antwort.jsonBody;
  if (typeof antwort.body === "string") return JSON.parse(antwort.body);
  return undefined;
}
