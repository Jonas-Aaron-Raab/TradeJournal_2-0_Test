// Service für Trades: Hier passiert die eigentliche Arbeit mit der Datenbank.
// Die HTTP-Funktionen rufen nur diese Funktionen auf.
//
// GANZ WICHTIG (Datentrennung, F-04):
// Jede Abfrage auf Trades, Strategien und Schlagwörter filtert auf benutzerId!
import { prisma, Prisma } from "@tj/db";
import { leiteStatusAb, type TradeDaten } from "@tj/domain";
import { nichtGefunden, ungueltigeEingabe, ApiFehler } from "../shared/fehler";

// Diese Beziehungen laden wir bei jedem Trade mit
const MIT_DETAILS = {
  wertpapier: true,
  strategie: true,
  schlagwoerter: { include: { schlagwort: true } },
} satisfies Prisma.TradeInclude;

export type TradeMitDetails = Prisma.TradeGetPayload<{ include: typeof MIT_DETAILS }>;

// Prisma-Transaktion (damit Hilfsfunktionen innerhalb einer Transaktion laufen können)
type Tx = Prisma.TransactionClient;

// "2026-11-14" -> Date (UTC Mitternacht, passend zur Spalte DATE)
function alsDatum(text: string): Date {
  return new Date(text + "T00:00:00.000Z");
}

// Ist der Text eine UUID? Sonst gibt es den Trade sicher nicht (-> 404)
function istUuid(text: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(text);
}

// ---------------------------------------------------------------------------
// Lesen
// ---------------------------------------------------------------------------

export async function listeTrades(benutzerId: string, seite: number, groesse: number) {
  const [eintraege, gesamt] = await Promise.all([
    prisma.trade.findMany({
      where: { benutzerId },
      include: MIT_DETAILS,
      // Neueste zuerst: nach Bezugsdatum (Verkaufs-, sonst Kaufdatum)
      orderBy: [{ bezugsdatum: "desc" }, { erstelltAm: "desc" }],
      skip: (seite - 1) * groesse,
      take: groesse,
    }),
    prisma.trade.count({ where: { benutzerId } }),
  ]);
  return { eintraege, gesamt };
}

export async function holeTrade(benutzerId: string, id: string): Promise<TradeMitDetails> {
  if (!istUuid(id)) throw nichtGefunden();
  // findFirst mit benutzerId: Trades anderer Benutzer werden so einfach "nicht gefunden"
  const trade = await prisma.trade.findFirst({ where: { id, benutzerId }, include: MIT_DETAILS });
  if (!trade) throw nichtGefunden();
  return trade;
}

// ---------------------------------------------------------------------------
// Anlegen / Ändern / Löschen
// ---------------------------------------------------------------------------

// Ermittelt die Wertpapier-ID: vorhandenes Wertpapier oder neu anlegen (per ISIN)
async function ermittleWertpapierId(tx: Tx, daten: TradeDaten): Promise<string> {
  if (daten.wertpapierId) {
    const wp = await tx.wertpapier.findUnique({ where: { id: daten.wertpapierId } });
    if (!wp) {
      throw ungueltigeEingabe([
        {
          feld: "wertpapierId",
          code: "WERTPAPIER_UNBEKANNT",
          meldung: "Bitte ein Wertpapier wählen oder eine gültige ISIN eingeben.",
        },
      ]);
    }
    return wp.id;
  }

  // Die Prüfziffer wurde schon in pruefeTradeEingabe kontrolliert
  const isin = daten.isin!;
  const vorhanden = await tx.wertpapier.findUnique({ where: { isin } });
  if (vorhanden) return vorhanden.id;

  const neu = await tx.wertpapier.create({
    data: { isin, name: daten.wertpapierName!, art: "SONSTIGES" },
  });
  return neu.id;
}

// Prüft, ob die Strategie dem Benutzer gehört
async function pruefeStrategie(tx: Tx, benutzerId: string, strategieId: string | null) {
  if (!strategieId) return null;
  const strategie = await tx.strategie.findFirst({ where: { id: strategieId, benutzerId } });
  if (!strategie) {
    throw ungueltigeEingabe([
      { feld: "strategieId", code: "STRATEGIE_UNGUELTIG", meldung: "Unbekannte Strategie." },
    ]);
  }
  return strategie.id;
}

// Sucht die Schlagwörter des Benutzers oder legt sie an (gleiche Schreibweise wird zusammengeführt)
async function ermittleSchlagwortIds(tx: Tx, benutzerId: string, namen: string[]) {
  const ids: string[] = [];
  for (const name of namen) {
    const sw = await tx.schlagwort.upsert({
      where: { benutzerId_nameKlein: { benutzerId, nameKlein: name.toLowerCase() } },
      update: {},
      create: { benutzerId, name, nameKlein: name.toLowerCase() },
    });
    ids.push(sw.id);
  }
  return ids;
}

// Die Felder, die beim Anlegen und Ändern gleich gesetzt werden
function tradeFelder(daten: TradeDaten) {
  return {
    stueckzahl: new Prisma.Decimal(daten.stueckzahl),
    kaufdatum: alsDatum(daten.kaufdatum),
    kaufkurs: new Prisma.Decimal(daten.kaufkurs),
    verkaufsdatum: daten.verkaufsdatum ? alsDatum(daten.verkaufsdatum) : null,
    verkaufskurs: daten.verkaufskurs ? new Prisma.Decimal(daten.verkaufskurs) : null,
    gebuehren: new Prisma.Decimal(daten.gebuehren),
    // Status setzt NUR das Backend (F-09)
    status: leiteStatusAb(daten),
    // Ergebnis wird erst in R2 berechnet
    ergebnisAbs: null,
    ergebnisPct: null,
    bezugsdatum: alsDatum(daten.verkaufsdatum ?? daten.kaufdatum),
    handelsgrund: daten.handelsgrund,
    bemerkung: daten.bemerkung,
  };
}

export async function legeTradeAn(benutzerId: string, daten: TradeDaten) {
  const id = await prisma.$transaction(async (tx) => {
    const wertpapierId = await ermittleWertpapierId(tx, daten);
    const strategieId = await pruefeStrategie(tx, benutzerId, daten.strategieId);
    const schlagwortIds = await ermittleSchlagwortIds(tx, benutzerId, daten.schlagwoerter);

    const trade = await tx.trade.create({
      data: {
        ...tradeFelder(daten),
        benutzerId,
        wertpapierId,
        strategieId,
        quelle: "MANUELL", // in R1 immer manuell
        schlagwoerter: { create: schlagwortIds.map((schlagwortId) => ({ schlagwortId })) },
      },
    });
    return trade.id;
  });
  return holeTrade(benutzerId, id);
}

// Ändert einen Trade, aber nur, wenn die Version noch stimmt (optimistische Sperre).
// Hat jemand den Trade inzwischen geändert -> 412.
export async function aendereTrade(
  benutzerId: string,
  id: string,
  erwarteteVersion: number,
  daten: TradeDaten,
) {
  if (!istUuid(id)) throw nichtGefunden();

  await prisma.$transaction(async (tx) => {
    const wertpapierId = await ermittleWertpapierId(tx, daten);
    const strategieId = await pruefeStrategie(tx, benutzerId, daten.strategieId);

    // updateMany, weil wir auf id + benutzerId + version gleichzeitig filtern
    const ergebnis = await tx.trade.updateMany({
      where: { id, benutzerId, version: erwarteteVersion },
      data: {
        ...tradeFelder(daten),
        wertpapierId,
        strategieId,
        version: { increment: 1 },
      },
    });

    if (ergebnis.count === 0) {
      // Entweder gibt es den Trade (für diesen Benutzer) nicht -> 404,
      // oder die Version ist veraltet -> 412
      const vorhanden = await tx.trade.findFirst({ where: { id, benutzerId } });
      if (!vorhanden) throw nichtGefunden();
      throw new ApiFehler(
        412,
        "Der Trade wurde inzwischen geändert. Bitte neu laden.",
        "https://tradejournal/probleme/veraltet",
      );
    }

    // Schlagwörter einfach komplett neu setzen
    const schlagwortIds = await ermittleSchlagwortIds(tx, benutzerId, daten.schlagwoerter);
    await tx.tradeSchlagwort.deleteMany({ where: { tradeId: id } });
    if (schlagwortIds.length > 0) {
      await tx.tradeSchlagwort.createMany({
        data: schlagwortIds.map((schlagwortId) => ({ tradeId: id, schlagwortId })),
      });
    }
  });

  return holeTrade(benutzerId, id);
}

export async function loescheTrade(benutzerId: string, id: string) {
  if (!istUuid(id)) throw nichtGefunden();
  // Schlagwort-Zuordnungen werden per Cascade mitgelöscht
  const ergebnis = await prisma.trade.deleteMany({ where: { id, benutzerId } });
  if (ergebnis.count === 0) throw nichtGefunden();
}

// ---------------------------------------------------------------------------
// Nachschlagen (Autovervollständigung)
// ---------------------------------------------------------------------------

export async function sucheWertpapiere(suche: string) {
  const text = suche.trim();
  if (text === "") return [];
  // Wertpapiere gelten für alle Benutzer, daher kein Filter auf benutzerId
  return prisma.wertpapier.findMany({
    where: {
      OR: [
        { name: { contains: text } },
        { isin: { startsWith: text.toUpperCase() } },
        { symbol: { startsWith: text.toUpperCase() } },
      ],
    },
    orderBy: { name: "asc" },
    take: 10,
  });
}

export async function schlagwortVorschlaege(benutzerId: string, prefix: string) {
  const text = prefix.trim().toLowerCase();
  if (text === "") return [];
  return prisma.schlagwort.findMany({
    where: { benutzerId, nameKlein: { startsWith: text } },
    orderBy: { nameKlein: "asc" },
    take: 10,
  });
}

export async function eigeneStrategien(benutzerId: string) {
  return prisma.strategie.findMany({ where: { benutzerId }, orderBy: { name: "asc" } });
}
