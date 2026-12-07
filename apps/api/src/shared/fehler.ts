import type { HttpHandler, HttpResponseInit } from "@azure/functions";
import type { FeldFehler } from "@tj/domain";

// Eigene Fehlerklasse: kann überall in der API geworfen werden.
// Die zentrale Fehlerbehandlung (mitFehlerbehandlung) macht daraus
// eine Antwort im Format "Problem Details" nach RFC 9457.
export class ApiFehler extends Error {
  constructor(
    public status: number,
    public titel: string,
    public typ: string = "about:blank",
    public feldFehler: FeldFehler[] = [],
  ) {
    super(titel);
  }
}

// Ein paar fertige Fehler, die oft gebraucht werden
export function nichtAngemeldet() {
  return new ApiFehler(401, "Nicht angemeldet", "https://tradejournal/probleme/nicht-angemeldet");
}

export function nichtGefunden() {
  // Auch für Trades anderer Benutzer! Nie 403, damit man nicht erraten kann, welche IDs es gibt.
  return new ApiFehler(404, "Nicht gefunden", "https://tradejournal/probleme/nicht-gefunden");
}

export function ungueltigeEingabe(fehler: FeldFehler[]) {
  return new ApiFehler(
    422,
    "Eingaben sind ungültig",
    "https://tradejournal/probleme/validierung",
    fehler,
  );
}

// Baut die HTTP-Antwort für einen Fehler
export function problemAntwort(fehler: ApiFehler): HttpResponseInit {
  const body: Record<string, unknown> = {
    type: fehler.typ,
    title: fehler.titel,
    status: fehler.status,
  };
  if (fehler.feldFehler.length > 0) {
    body.errors = fehler.feldFehler;
  }
  return {
    status: fehler.status,
    headers: { "Content-Type": "application/problem+json" },
    body: JSON.stringify(body),
  };
}

// Wickelt einen Handler ein: Alle Fehler werden hier abgefangen.
// Unerwartete Fehler werden geloggt, aber OHNE Inhalte von Trades oder Notizen.
export function mitFehlerbehandlung(handler: HttpHandler): HttpHandler {
  return async (req, context) => {
    try {
      return await handler(req, context);
    } catch (fehler) {
      if (fehler instanceof ApiFehler) {
        return problemAntwort(fehler);
      }
      // Nur Name und ggf. Prisma-Fehlercode loggen, nicht die Nachricht (könnte Daten enthalten)
      const name = fehler instanceof Error ? fehler.name : "Unbekannt";
      const code = (fehler as { code?: string })?.code ?? "-";
      context.error(`Unerwarteter Fehler in ${context.functionName}: ${name} (Code ${code})`);
      return problemAntwort(new ApiFehler(500, "Interner Fehler. Bitte später erneut versuchen."));
    }
  };
}
