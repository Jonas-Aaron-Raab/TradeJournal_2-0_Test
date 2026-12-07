import type { HttpRequest } from "@azure/functions";
import { pruefeTradeEingabe, type TradeDaten } from "@tj/domain";
import { ApiFehler, ungueltigeEingabe } from "./fehler";

// Liest den JSON-Body und prüft ihn mit den gemeinsamen Regeln aus "domain".
// Bei Fehlern -> 422 mit Liste der Feldfehler.
export async function leseTradeEingabe(req: HttpRequest): Promise<TradeDaten> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw ungueltigeEingabe([
      { feld: "body", code: "JSON_UNGUELTIG", meldung: "Die Anfrage enthält kein gültiges JSON." },
    ]);
  }

  const ergebnis = pruefeTradeEingabe(body);
  if (!ergebnis.erfolg) {
    throw ungueltigeEingabe(ergebnis.fehler);
  }
  return ergebnis.daten;
}

// Liest den Header If-Match ("v7" oder W/"v7") und gibt die Versionsnummer zurück
export function leseIfMatch(req: HttpRequest): number {
  const wert = req.headers.get("if-match");
  if (!wert) {
    throw new ApiFehler(
      428,
      "Der Header If-Match fehlt. Bitte den Trade neu laden.",
      "https://tradejournal/probleme/if-match-fehlt",
    );
  }
  const treffer = /^(W\/)?"v(\d+)"$/.exec(wert.trim());
  if (!treffer) {
    throw new ApiFehler(
      412,
      "Der Header If-Match ist ungültig.",
      "https://tradejournal/probleme/veraltet",
    );
  }
  return Number(treffer[2]);
}

// Liest eine positive ganze Zahl aus der Query, sonst Standardwert
export function leseZahl(wert: string | null, standard: number, max: number): number {
  if (wert === null || !/^\d+$/.test(wert)) return standard;
  const zahl = Number(wert);
  if (zahl < 1) return standard;
  return Math.min(zahl, max);
}
