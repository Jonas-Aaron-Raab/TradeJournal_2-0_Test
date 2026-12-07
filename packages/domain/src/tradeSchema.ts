import { z } from "zod";
import { istGueltigeIsin } from "./isin";
import { heuteInBerlin, istGueltigesDatum, datumAufDeutsch } from "./datum";
import { istZahlenText, nachkommastellen, alsDecimal } from "./zahlen";
import { normalisiereSchlagwoerter, istGueltigesSchlagwort } from "./schlagwoerter";

// ---------------------------------------------------------------------------
// Prüfregeln für einen Trade (F-06, F-11, Pflichtenheft Tabelle 2)
// Dieselben Regeln laufen im Browser (Formular) und im Backend (API).
// ---------------------------------------------------------------------------

export const MAX_STUECKZAHL = "1000000";
export const MAX_KURS = "1000000";
export const MIN_DATUM = "1990-01-01";
export const MAX_HANDELSGRUND = 500;
export const MAX_BEMERKUNG = 2000;
export const MAX_SCHLAGWOERTER = 10;
export const MAX_SCHLAGWORT_LAENGE = 30;

// Ein Fehler an einem Feld, so wie ihn auch die API zurückgibt
export type FeldFehler = {
  feld: string;
  code: string;
  meldung: string;
};

// Leere Strings und undefined werden zu null, Text wird getrimmt
const optionalerText = z.preprocess((wert) => {
  if (wert === undefined || wert === null) return null;
  if (typeof wert === "string") {
    const getrimmt = wert.trim();
    return getrimmt === "" ? null : getrimmt;
  }
  return wert;
}, z.string().nullable());

// Grundform der Eingabe (nur die Typen). Die fachlichen Regeln stehen weiter unten.
export const tradeEingabeSchema = z.object({
  wertpapierId: optionalerText,
  isin: optionalerText,
  wertpapierName: optionalerText,
  stueckzahl: optionalerText,
  kaufdatum: optionalerText,
  kaufkurs: optionalerText,
  verkaufsdatum: optionalerText,
  verkaufskurs: optionalerText,
  gebuehren: optionalerText,
  strategieId: optionalerText,
  handelsgrund: optionalerText,
  bemerkung: optionalerText,
  schlagwoerter: z.array(z.string()).optional().default([]),
});

// So sieht die Eingabe aus (z. B. Body von POST /trades)
export type TradeEingabe = z.input<typeof tradeEingabeSchema>;

// So sehen die Daten nach erfolgreicher Prüfung aus
export type TradeDaten = {
  wertpapierId: string | null;
  isin: string | null;
  wertpapierName: string | null;
  stueckzahl: string;
  kaufdatum: string;
  kaufkurs: string;
  verkaufsdatum: string | null;
  verkaufskurs: string | null;
  gebuehren: string;
  strategieId: string | null;
  handelsgrund: string | null;
  bemerkung: string | null;
  schlagwoerter: string[];
};

export type PruefErgebnis =
  | { erfolg: true; daten: TradeDaten; fehler: [] }
  | { erfolg: false; daten: null; fehler: FeldFehler[] };

const UUID_MUSTER = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Prüft eine Dezimalzahl (Stückzahl, Kurse, Gebühren) und gibt den Fehler zurück
function pruefeZahl(
  feld: string,
  text: string,
  regeln: { bezeichnung: string; maxNachkomma: number; max?: string; nullErlaubt?: boolean },
): FeldFehler | null {
  if (!istZahlenText(text)) {
    return {
      feld,
      code: "KEINE_ZAHL",
      meldung: `${regeln.bezeichnung}: Bitte eine Zahl eingeben.`,
    };
  }
  const wert = alsDecimal(text);
  if (regeln.nullErlaubt) {
    if (wert.isNegative() && !wert.isZero()) {
      return { feld, code: "NEGATIV", meldung: `${regeln.bezeichnung} dürfen nicht negativ sein.` };
    }
  } else if (wert.lessThanOrEqualTo(0)) {
    return { feld, code: "ZU_KLEIN", meldung: `${regeln.bezeichnung} muss größer als 0 sein.` };
  }
  if (regeln.max && wert.greaterThan(regeln.max)) {
    return {
      feld,
      code: "ZU_GROSS",
      meldung: `${regeln.bezeichnung} darf höchstens 1.000.000 betragen.`,
    };
  }
  if (nachkommastellen(text) > regeln.maxNachkomma) {
    return {
      feld,
      code: "ZU_VIELE_NACHKOMMASTELLEN",
      meldung: `Höchstens ${regeln.maxNachkomma} Nachkommastellen erlaubt.`,
    };
  }
  return null;
}

// Prüft ein Datum (Format, nicht in der Zukunft)
function pruefeDatum(
  feld: string,
  text: string,
  bezeichnung: string,
  heute: string,
): FeldFehler | null {
  if (!istGueltigesDatum(text)) {
    return { feld, code: "DATUM_UNGUELTIG", meldung: "Bitte ein gültiges Datum eingeben." };
  }
  if (text > heute) {
    return {
      feld,
      code: "DATUM_IN_ZUKUNFT",
      meldung: `Das ${bezeichnung} darf nicht in der Zukunft liegen.`,
    };
  }
  if (text < MIN_DATUM) {
    return {
      feld,
      code: "DATUM_ZU_FRUEH",
      meldung: `Das ${bezeichnung} darf nicht vor dem 01.01.1990 liegen.`,
    };
  }
  return null;
}

/**
 * Prüft eine Trade-Eingabe nach allen Regeln aus Tabelle 2.
 * @param eingabe Daten aus dem Formular oder dem Request-Body
 * @param heute   heutiges Datum (YYYY-MM-DD), nur für Tests überschreiben
 */
export function pruefeTradeEingabe(
  eingabe: unknown,
  heute: string = heuteInBerlin(),
): PruefErgebnis {
  const fehler: FeldFehler[] = [];

  // 1. Typen prüfen (z. B. Zahl statt Text geschickt)
  const grund = tradeEingabeSchema.safeParse(eingabe ?? {});
  if (!grund.success) {
    for (const issue of grund.error.issues) {
      fehler.push({
        feld: issue.path[0]?.toString() ?? "body",
        code: "FALSCHER_TYP",
        meldung: "Der Wert hat ein ungültiges Format.",
      });
    }
    return { erfolg: false, daten: null, fehler };
  }
  const e = grund.data;

  // 2. Wertpapier: entweder vorhandenes Wertpapier (ID) oder ISIN + Name
  if (e.wertpapierId) {
    if (!UUID_MUSTER.test(e.wertpapierId)) {
      fehler.push({
        feld: "wertpapierId",
        code: "WERTPAPIER_UNGUELTIG",
        meldung: "Bitte ein Wertpapier wählen oder eine gültige ISIN eingeben.",
      });
    }
  } else if (e.isin) {
    if (!istGueltigeIsin(e.isin)) {
      fehler.push({
        feld: "isin",
        code: "ISIN_UNGUELTIG",
        meldung: "Bitte ein Wertpapier wählen oder eine gültige ISIN eingeben.",
      });
    }
    if (!e.wertpapierName) {
      fehler.push({
        feld: "wertpapierName",
        code: "PFLICHTFELD",
        meldung: "Bitte den Namen des Wertpapiers angeben.",
      });
    } else if (e.wertpapierName.length > 200) {
      fehler.push({ feld: "wertpapierName", code: "ZU_LANG", meldung: "Maximal 200 Zeichen." });
    }
  } else {
    fehler.push({
      feld: "wertpapierId",
      code: "WERTPAPIER_FEHLT",
      meldung: "Bitte ein Wertpapier wählen oder eine gültige ISIN eingeben.",
    });
  }

  // 3. Stückzahl: > 0 und <= 1.000.000, max. 6 Nachkommastellen
  if (!e.stueckzahl) {
    fehler.push({
      feld: "stueckzahl",
      code: "PFLICHTFELD",
      meldung: "Bitte die Stückzahl angeben.",
    });
  } else {
    const f = pruefeZahl("stueckzahl", e.stueckzahl, {
      bezeichnung: "Die Stückzahl",
      maxNachkomma: 6,
      max: MAX_STUECKZAHL,
    });
    if (f) fehler.push(f);
  }

  // 4. Kaufdatum: >= 01.01.1990 und <= heute
  let kaufdatumOk = false;
  if (!e.kaufdatum) {
    fehler.push({
      feld: "kaufdatum",
      code: "PFLICHTFELD",
      meldung: "Bitte das Kaufdatum angeben.",
    });
  } else {
    const f = pruefeDatum("kaufdatum", e.kaufdatum, "Kaufdatum", heute);
    if (f) fehler.push(f);
    else kaufdatumOk = true;
  }

  // 5. Kaufkurs: > 0 und <= 1.000.000, max. 4 Nachkommastellen
  if (!e.kaufkurs) {
    fehler.push({ feld: "kaufkurs", code: "PFLICHTFELD", meldung: "Bitte den Kaufkurs angeben." });
  } else {
    const f = pruefeZahl("kaufkurs", e.kaufkurs, {
      bezeichnung: "Der Kaufkurs",
      maxNachkomma: 4,
      max: MAX_KURS,
    });
    if (f) fehler.push(f);
  }

  // 6. Verkauf: Datum und Kurs nur zusammen
  if (e.verkaufsdatum && !e.verkaufskurs) {
    fehler.push({
      feld: "verkaufskurs",
      code: "VERKAUFSKURS_FEHLT",
      meldung: "Für den Abschluss fehlt: Verkaufskurs",
    });
  }
  if (e.verkaufskurs && !e.verkaufsdatum) {
    fehler.push({
      feld: "verkaufsdatum",
      code: "VERKAUFSDATUM_FEHLT",
      meldung: "Für den Abschluss fehlt: Verkaufsdatum",
    });
  }
  if (e.verkaufsdatum) {
    const f = pruefeDatum("verkaufsdatum", e.verkaufsdatum, "Verkaufsdatum", heute);
    if (f) {
      fehler.push(f);
    } else if (kaufdatumOk && e.kaufdatum && e.verkaufsdatum < e.kaufdatum) {
      fehler.push({
        feld: "verkaufsdatum",
        code: "VERKAUF_VOR_KAUF",
        meldung: `Der Verkauf liegt vor dem Kauf (${datumAufDeutsch(e.kaufdatum)}).`,
      });
    }
  }
  if (e.verkaufskurs) {
    const f = pruefeZahl("verkaufskurs", e.verkaufskurs, {
      bezeichnung: "Der Verkaufskurs",
      maxNachkomma: 4,
      max: MAX_KURS,
    });
    if (f) fehler.push(f);
  }

  // 7. Gebühren: >= 0, Standard 0.00, max. 2 Nachkommastellen
  const gebuehren = e.gebuehren ?? "0.00";
  const gebuehrenFehler = pruefeZahl("gebuehren", gebuehren, {
    bezeichnung: "Gebühren",
    maxNachkomma: 2,
    nullErlaubt: true,
  });
  if (gebuehrenFehler) fehler.push(gebuehrenFehler);

  // 8. Strategie (optional, muss eine UUID sein)
  if (e.strategieId && !UUID_MUSTER.test(e.strategieId)) {
    fehler.push({
      feld: "strategieId",
      code: "STRATEGIE_UNGUELTIG",
      meldung: "Unbekannte Strategie.",
    });
  }

  // 9. Texte
  if (e.handelsgrund && e.handelsgrund.length > MAX_HANDELSGRUND) {
    fehler.push({
      feld: "handelsgrund",
      code: "ZU_LANG",
      meldung: `Maximal ${MAX_HANDELSGRUND} Zeichen (aktuell ${e.handelsgrund.length}).`,
    });
  }
  if (e.bemerkung && e.bemerkung.length > MAX_BEMERKUNG) {
    fehler.push({
      feld: "bemerkung",
      code: "ZU_LANG",
      meldung: `Maximal ${MAX_BEMERKUNG.toLocaleString("de-DE")} Zeichen (aktuell ${e.bemerkung.length.toLocaleString("de-DE")}).`,
    });
  }

  // 10. Schlagwörter: erst normalisieren, dann prüfen
  const schlagwoerter = normalisiereSchlagwoerter(e.schlagwoerter);
  if (schlagwoerter.length > MAX_SCHLAGWOERTER) {
    fehler.push({
      feld: "schlagwoerter",
      code: "ZU_VIELE",
      meldung: "Höchstens 10 Schlagwörter je Trade.",
    });
  }
  for (const name of schlagwoerter) {
    if (name.length > MAX_SCHLAGWORT_LAENGE) {
      fehler.push({
        feld: "schlagwoerter",
        code: "SCHLAGWORT_ZU_LANG",
        meldung: `Das Schlagwort „${name.slice(0, 30)}…“ ist länger als 30 Zeichen.`,
      });
    } else if (!istGueltigesSchlagwort(name)) {
      fehler.push({
        feld: "schlagwoerter",
        code: "SCHLAGWORT_UNGUELTIG",
        meldung: `Das Schlagwort „${name}“ darf nur Buchstaben, Ziffern und Bindestrich enthalten.`,
      });
    }
  }

  if (fehler.length > 0) {
    return { erfolg: false, daten: null, fehler };
  }

  // Alles gültig: bereinigte Daten zurückgeben
  return {
    erfolg: true,
    fehler: [],
    daten: {
      wertpapierId: e.wertpapierId,
      isin: e.wertpapierId ? null : (e.isin?.toUpperCase() ?? null),
      wertpapierName: e.wertpapierId ? null : e.wertpapierName,
      stueckzahl: e.stueckzahl!,
      kaufdatum: e.kaufdatum!,
      kaufkurs: e.kaufkurs!,
      verkaufsdatum: e.verkaufsdatum,
      verkaufskurs: e.verkaufskurs,
      gebuehren,
      strategieId: e.strategieId,
      handelsgrund: e.handelsgrund,
      bemerkung: e.bemerkung,
      schlagwoerter,
    },
  };
}
