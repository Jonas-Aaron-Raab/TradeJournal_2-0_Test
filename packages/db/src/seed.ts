// Seed-Skript: legt 7 anonymisierte Mustertrades für ein Konto an.
//
// Aufruf (Beispiel):
//   npm run seed -- --provider github --provider-user-id <userId>
//
// Die userId steht nach dem Anmelden unter /.auth/me (Feld "userId").
// Die Mustertrades sind die Referenzfälle R-01 bis R-07 aus dem Pflichtenheft (Kap. 13.2).
import { PrismaClient, Prisma } from "@prisma/client";
import { STANDARD_STRATEGIEN } from "./index";

const prisma = new PrismaClient();

// --- Parameter aus der Kommandozeile lesen ---
function leseParameter(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

const provider = leseParameter("--provider");
const providerUserId = leseParameter("--provider-user-id");
const anzeigename = leseParameter("--anzeigename") ?? "Demo-Konto";

if (!provider || !providerUserId) {
  console.error("Bitte --provider und --provider-user-id angeben.");
  console.error("Beispiel: npm run seed -- --provider github --provider-user-id abc123");
  process.exit(1);
}

// --- Mustertrades ---
// Wertpapiere mit echten (öffentlichen) ISINs, Trades sind ausgedacht.
const wertpapiere = [
  { isin: "DE0007164600", symbol: "SAP", name: "SAP SE", art: "AKTIE" },
  { isin: "DE0007236101", symbol: "SIE", name: "Siemens AG", art: "AKTIE" },
  { isin: "DE0008404005", symbol: "ALV", name: "Allianz SE", art: "AKTIE" },
  { isin: "IE00B4L5Y983", symbol: "EUNL", name: "iShares Core MSCI World UCITS ETF", art: "ETF" },
  { isin: "DE000BASF111", symbol: "BAS", name: "BASF SE", art: "AKTIE" },
  { isin: "DE0005557508", symbol: "DTE", name: "Deutsche Telekom AG", art: "AKTIE" },
  { isin: "DE0007100000", symbol: "MBG", name: "Mercedes-Benz Group AG", art: "AKTIE" },
];

type Muster = {
  isin: string;
  strategie: string;
  stueckzahl: string;
  kaufdatum: string;
  kaufkurs: string;
  verkaufsdatum: string | null;
  verkaufskurs: string | null;
  gebuehren: string;
  handelsgrund: string;
  schlagwoerter: string[];
};

const mustertrades: Muster[] = [
  {
    isin: "DE0007164600",
    strategie: "Breakout",
    stueckzahl: "10",
    kaufdatum: "2026-10-01",
    kaufkurs: "100.00",
    verkaufsdatum: "2026-10-20",
    verkaufskurs: "110.00",
    gebuehren: "2.00",
    handelsgrund: "R-01: Ausbruch über Widerstand",
    schlagwoerter: ["Tech", "DAX"],
  },
  {
    isin: "DE0007236101",
    strategie: "Swing",
    stueckzahl: "5",
    kaufdatum: "2026-10-05",
    kaufkurs: "200.00",
    verkaufsdatum: "2026-10-28",
    verkaufskurs: "180.00",
    gebuehren: "1.50",
    handelsgrund: "R-02: Rücksetzer gekauft",
    schlagwoerter: ["DAX"],
  },
  {
    isin: "DE0008404005",
    strategie: "Dividende",
    stueckzahl: "1",
    kaufdatum: "2026-10-10",
    kaufkurs: "50.00",
    verkaufsdatum: "2026-11-02",
    verkaufskurs: "50.50",
    gebuehren: "1.00",
    handelsgrund: "R-03: Gebühren größer als Kursgewinn",
    schlagwoerter: ["Versicherung"],
  },
  {
    isin: "IE00B4L5Y983",
    strategie: "Langfristig",
    stueckzahl: "4",
    kaufdatum: "2026-10-12",
    kaufkurs: "25.00",
    verkaufsdatum: "2026-11-06",
    verkaufskurs: "25.00",
    gebuehren: "0.00",
    handelsgrund: "R-04: Verkauf zum Einstandskurs",
    schlagwoerter: ["ETF"],
  },
  {
    isin: "DE000BASF111",
    strategie: "Momentum",
    stueckzahl: "2.5",
    kaufdatum: "2026-10-15",
    kaufkurs: "80.40",
    verkaufsdatum: "2026-11-12",
    verkaufskurs: "85.10",
    gebuehren: "0.00",
    handelsgrund: "R-05: Bruchstücke aus Sparplan",
    schlagwoerter: ["Chemie", "Sparplan"],
  },
  {
    isin: "DE0005557508",
    strategie: "Swing",
    stueckzahl: "3",
    kaufdatum: "2026-10-20",
    kaufkurs: "33.3330",
    verkaufsdatum: "2026-11-18",
    verkaufskurs: "33.3380",
    gebuehren: "0.00",
    handelsgrund: "R-06: Rundungsfall",
    schlagwoerter: ["Telekom"],
  },
  {
    isin: "DE0007100000",
    strategie: "Breakout",
    stueckzahl: "10",
    kaufdatum: "2026-11-14",
    kaufkurs: "100.00",
    verkaufsdatum: null,
    verkaufskurs: null,
    gebuehren: "0.00",
    handelsgrund: "R-07: offener Trade",
    schlagwoerter: ["Auto", "DAX"],
  },
];

// "2026-10-01" -> Date um 00:00 UTC (passt zur Spalte vom Typ DATE)
function alsDatum(text: string): Date {
  return new Date(text + "T00:00:00.000Z");
}

async function main() {
  // 1. Benutzer suchen oder anlegen
  let benutzer = await prisma.benutzer.findUnique({
    where: { provider_providerUserId: { provider: provider!, providerUserId: providerUserId! } },
  });
  if (!benutzer) {
    benutzer = await prisma.benutzer.create({
      data: {
        provider: provider!,
        providerUserId: providerUserId!,
        anzeigename,
        strategien: { create: STANDARD_STRATEGIEN.map((name) => ({ name })) },
      },
    });
    console.log("Benutzer angelegt.");
  }

  // 2. Nicht doppelt seeden: hat das Konto schon Trades, machen wir nichts
  const anzahl = await prisma.trade.count({ where: { benutzerId: benutzer.id } });
  if (anzahl > 0) {
    console.log(`Das Konto hat schon ${anzahl} Trades. Es wurde nichts angelegt.`);
    return;
  }

  // 3. Wertpapiere anlegen (falls noch nicht da)
  for (const wp of wertpapiere) {
    await prisma.wertpapier.upsert({ where: { isin: wp.isin }, update: {}, create: wp });
  }

  // 4. Trades anlegen
  for (const m of mustertrades) {
    const wertpapier = await prisma.wertpapier.findUniqueOrThrow({ where: { isin: m.isin } });
    const strategie = await prisma.strategie.findFirst({
      where: { benutzerId: benutzer.id, name: m.strategie },
    });

    // Schlagwörter des Benutzers suchen oder anlegen
    const schlagwortIds: string[] = [];
    for (const name of m.schlagwoerter) {
      const sw = await prisma.schlagwort.upsert({
        where: { benutzerId_nameKlein: { benutzerId: benutzer.id, nameKlein: name.toLowerCase() } },
        update: {},
        create: { benutzerId: benutzer.id, name, nameKlein: name.toLowerCase() },
      });
      schlagwortIds.push(sw.id);
    }

    const abgeschlossen = m.verkaufsdatum !== null && m.verkaufskurs !== null;
    await prisma.trade.create({
      data: {
        benutzerId: benutzer.id,
        wertpapierId: wertpapier.id,
        strategieId: strategie?.id ?? null,
        stueckzahl: new Prisma.Decimal(m.stueckzahl),
        kaufdatum: alsDatum(m.kaufdatum),
        kaufkurs: new Prisma.Decimal(m.kaufkurs),
        verkaufsdatum: m.verkaufsdatum ? alsDatum(m.verkaufsdatum) : null,
        verkaufskurs: m.verkaufskurs ? new Prisma.Decimal(m.verkaufskurs) : null,
        gebuehren: new Prisma.Decimal(m.gebuehren),
        status: abgeschlossen ? "ABGESCHLOSSEN" : "OFFEN",
        bezugsdatum: alsDatum(m.verkaufsdatum ?? m.kaufdatum),
        handelsgrund: m.handelsgrund,
        quelle: "MANUELL",
        schlagwoerter: { create: schlagwortIds.map((schlagwortId) => ({ schlagwortId })) },
      },
    });
  }
  console.log(`${mustertrades.length} Mustertrades angelegt.`);
}

main()
  .catch((fehler) => {
    console.error("Seed fehlgeschlagen:", fehler);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
