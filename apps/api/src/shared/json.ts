// Umwandlung von Datenbank-Objekten in das JSON-Format der API.
// Regeln: Beträge als String mit Punkt ("110.00"), Datum als "YYYY-MM-DD", camelCase.
import type { Prisma } from "@tj/db";
import type { TradeMitDetails } from "../services/tradeService";

// Decimal -> Text. Mindestens "min" Nachkommastellen, z. B. 110 -> "110.00"
export function zahlAlsText(wert: Prisma.Decimal | null, min = 2): string | null {
  if (wert === null) return null;
  if (wert.decimalPlaces() < min) return wert.toFixed(min);
  return wert.toString();
}

// Date (Spalte DATE) -> "YYYY-MM-DD"
export function datumAlsText(wert: Date | null): string | null {
  if (wert === null) return null;
  return wert.toISOString().slice(0, 10);
}

export function tradeAlsJson(trade: TradeMitDetails) {
  return {
    id: trade.id,
    wertpapierId: trade.wertpapierId,
    wertpapier: {
      id: trade.wertpapier.id,
      isin: trade.wertpapier.isin,
      symbol: trade.wertpapier.symbol,
      name: trade.wertpapier.name,
      art: trade.wertpapier.art,
    },
    stueckzahl: zahlAlsText(trade.stueckzahl, 0),
    kaufdatum: datumAlsText(trade.kaufdatum),
    kaufkurs: zahlAlsText(trade.kaufkurs),
    verkaufsdatum: datumAlsText(trade.verkaufsdatum),
    verkaufskurs: zahlAlsText(trade.verkaufskurs),
    gebuehren: zahlAlsText(trade.gebuehren),
    status: trade.status,
    ergebnisAbs: zahlAlsText(trade.ergebnisAbs),
    ergebnisPct: zahlAlsText(trade.ergebnisPct, 4),
    bezugsdatum: datumAlsText(trade.bezugsdatum),
    strategieId: trade.strategieId,
    strategie: trade.strategie ? { id: trade.strategie.id, name: trade.strategie.name } : null,
    handelsgrund: trade.handelsgrund,
    bemerkung: trade.bemerkung,
    schlagwoerter: trade.schlagwoerter.map((ts) => ts.schlagwort.name).sort(),
    quelle: trade.quelle,
    version: trade.version,
    erstelltAm: trade.erstelltAm.toISOString(),
    geaendertAm: trade.geaendertAm.toISOString(),
  };
}

// ETag für die optimistische Sperre, z. B. "v7"
export function etag(version: number): string {
  return `"v${version}"`;
}
