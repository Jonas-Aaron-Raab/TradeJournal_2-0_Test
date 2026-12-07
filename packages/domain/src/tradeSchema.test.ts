import { describe, it, expect } from "vitest";
import { pruefeTradeEingabe, type TradeEingabe } from "./tradeSchema";

// Für alle Tests ist "heute" fest der 03.12.2026
const HEUTE = "2026-12-03";

// Ein gültiger offener Trade als Ausgangspunkt
function gueltigerTrade(aenderungen: Partial<TradeEingabe> = {}): TradeEingabe {
  return {
    isin: "DE0007164600",
    wertpapierName: "SAP SE",
    stueckzahl: "10",
    kaufdatum: "2026-11-14",
    kaufkurs: "100.00",
    gebuehren: "0.00",
    schlagwoerter: [],
    ...aenderungen,
  };
}

// Hilfsfunktion: liefert die Fehler-Codes für ein Feld
function codesFuer(eingabe: TradeEingabe, feld: string): string[] {
  const ergebnis = pruefeTradeEingabe(eingabe, HEUTE);
  return ergebnis.fehler.filter((f) => f.feld === feld).map((f) => f.code);
}

describe("pruefeTradeEingabe – gültige Fälle", () => {
  it("akzeptiert einen offenen Trade", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade(), HEUTE);
    expect(ergebnis.erfolg).toBe(true);
    expect(ergebnis.fehler).toEqual([]);
  });

  it("akzeptiert einen abgeschlossenen Trade", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({ verkaufsdatum: "2026-12-03", verkaufskurs: "110.00", gebuehren: "2.00" }),
      HEUTE,
    );
    expect(ergebnis.erfolg).toBe(true);
  });

  it("setzt Gebühren standardmäßig auf 0.00", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ gebuehren: undefined }), HEUTE);
    expect(ergebnis.daten?.gebuehren).toBe("0.00");
  });

  it("macht aus leeren Texten null", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({ verkaufsdatum: "", verkaufskurs: "", bemerkung: "  " }),
      HEUTE,
    );
    expect(ergebnis.daten?.verkaufsdatum).toBeNull();
    expect(ergebnis.daten?.bemerkung).toBeNull();
  });

  it("akzeptiert ein vorhandenes Wertpapier per ID statt ISIN", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({
        isin: null,
        wertpapierName: null,
        wertpapierId: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
      }),
      HEUTE,
    );
    expect(ergebnis.erfolg).toBe(true);
  });

  it("akzeptiert genau die Grenzwerte", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({
        stueckzahl: "1000000",
        kaufkurs: "1000000",
        kaufdatum: "1990-01-01",
        handelsgrund: "a".repeat(500),
        bemerkung: "b".repeat(2000),
        schlagwoerter: Array.from({ length: 10 }, (_, i) => `tag${i}`),
      }),
      HEUTE,
    );
    expect(ergebnis.erfolg).toBe(true);
  });
});

describe("pruefeTradeEingabe – Wertpapier", () => {
  it("verlangt Wertpapier oder ISIN", () => {
    expect(codesFuer(gueltigerTrade({ isin: null, wertpapierName: null }), "wertpapierId")).toEqual(
      ["WERTPAPIER_FEHLT"],
    );
  });

  it("lehnt ISIN mit falscher Prüfziffer ab", () => {
    expect(codesFuer(gueltigerTrade({ isin: "DE0007164601" }), "isin")).toEqual(["ISIN_UNGUELTIG"]);
  });

  it("verlangt bei neuer ISIN einen Namen", () => {
    expect(codesFuer(gueltigerTrade({ wertpapierName: "" }), "wertpapierName")).toEqual([
      "PFLICHTFELD",
    ]);
  });
});

describe("pruefeTradeEingabe – Stückzahl", () => {
  it.each([
    ["0", "ZU_KLEIN"],
    ["-1", "ZU_KLEIN"],
    ["1000000.000001", "ZU_GROSS"],
    ["1.1234567", "ZU_VIELE_NACHKOMMASTELLEN"],
    ["zehn", "KEINE_ZAHL"],
    ["", "PFLICHTFELD"],
  ])("Stückzahl %s -> %s", (wert, code) => {
    expect(codesFuer(gueltigerTrade({ stueckzahl: wert }), "stueckzahl")).toEqual([code]);
  });

  it("erlaubt Bruchstücke mit 6 Nachkommastellen", () => {
    expect(codesFuer(gueltigerTrade({ stueckzahl: "2.123456" }), "stueckzahl")).toEqual([]);
  });

  it("liefert die Meldung aus dem Pflichtenheft", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ stueckzahl: "0" }), HEUTE);
    expect(ergebnis.fehler[0].meldung).toBe("Die Stückzahl muss größer als 0 sein.");
  });
});

describe("pruefeTradeEingabe – Kaufdatum", () => {
  it("lehnt ein Datum in der Zukunft ab", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ kaufdatum: "2026-12-04" }), HEUTE);
    expect(ergebnis.fehler).toEqual([
      {
        feld: "kaufdatum",
        code: "DATUM_IN_ZUKUNFT",
        meldung: "Das Kaufdatum darf nicht in der Zukunft liegen.",
      },
    ]);
  });

  it("akzeptiert heute", () => {
    expect(codesFuer(gueltigerTrade({ kaufdatum: HEUTE }), "kaufdatum")).toEqual([]);
  });

  it("lehnt Daten vor 1990 ab", () => {
    expect(codesFuer(gueltigerTrade({ kaufdatum: "1989-12-31" }), "kaufdatum")).toEqual([
      "DATUM_ZU_FRUEH",
    ]);
  });

  it("lehnt ungültige Daten ab", () => {
    expect(codesFuer(gueltigerTrade({ kaufdatum: "2026-02-30" }), "kaufdatum")).toEqual([
      "DATUM_UNGUELTIG",
    ]);
  });

  it("ist Pflicht", () => {
    expect(codesFuer(gueltigerTrade({ kaufdatum: "" }), "kaufdatum")).toEqual(["PFLICHTFELD"]);
  });
});

describe("pruefeTradeEingabe – Kaufkurs", () => {
  it.each([
    ["0", "ZU_KLEIN"],
    ["1000000.01", "ZU_GROSS"],
    ["1.12345", "ZU_VIELE_NACHKOMMASTELLEN"],
    ["", "PFLICHTFELD"],
  ])("Kaufkurs %s -> %s", (wert, code) => {
    expect(codesFuer(gueltigerTrade({ kaufkurs: wert }), "kaufkurs")).toEqual([code]);
  });

  it("erlaubt 4 Nachkommastellen", () => {
    expect(codesFuer(gueltigerTrade({ kaufkurs: "33.3330" }), "kaufkurs")).toEqual([]);
  });
});

describe("pruefeTradeEingabe – Verkauf", () => {
  it("meldet fehlenden Verkaufskurs", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ verkaufsdatum: "2026-12-01" }), HEUTE);
    expect(ergebnis.erfolg).toBe(false);
    expect(ergebnis.fehler).toContainEqual({
      feld: "verkaufskurs",
      code: "VERKAUFSKURS_FEHLT",
      meldung: "Für den Abschluss fehlt: Verkaufskurs",
    });
  });

  it("meldet fehlendes Verkaufsdatum", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ verkaufskurs: "110.00" }), HEUTE);
    expect(ergebnis.fehler).toContainEqual({
      feld: "verkaufsdatum",
      code: "VERKAUFSDATUM_FEHLT",
      meldung: "Für den Abschluss fehlt: Verkaufsdatum",
    });
  });

  it("lehnt Verkauf vor dem Kauf ab", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({ verkaufsdatum: "2026-11-13", verkaufskurs: "110.00" }),
      HEUTE,
    );
    expect(ergebnis.fehler).toEqual([
      {
        feld: "verkaufsdatum",
        code: "VERKAUF_VOR_KAUF",
        meldung: "Der Verkauf liegt vor dem Kauf (14.11.2026).",
      },
    ]);
  });

  it("erlaubt Verkauf am selben Tag wie der Kauf", () => {
    expect(
      pruefeTradeEingabe(
        gueltigerTrade({ verkaufsdatum: "2026-11-14", verkaufskurs: "110.00" }),
        HEUTE,
      ).erfolg,
    ).toBe(true);
  });

  it("lehnt Verkaufsdatum in der Zukunft ab", () => {
    expect(
      codesFuer(
        gueltigerTrade({ verkaufsdatum: "2026-12-04", verkaufskurs: "1" }),
        "verkaufsdatum",
      ),
    ).toEqual(["DATUM_IN_ZUKUNFT"]);
  });

  it("lehnt Verkaufskurs 0 ab", () => {
    expect(
      codesFuer(gueltigerTrade({ verkaufsdatum: "2026-12-01", verkaufskurs: "0" }), "verkaufskurs"),
    ).toEqual(["ZU_KLEIN"]);
  });
});

describe("pruefeTradeEingabe – Gebühren", () => {
  it("lehnt negative Gebühren ab", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ gebuehren: "-0.01" }), HEUTE);
    expect(ergebnis.fehler).toEqual([
      { feld: "gebuehren", code: "NEGATIV", meldung: "Gebühren dürfen nicht negativ sein." },
    ]);
  });

  it("erlaubt höchstens 2 Nachkommastellen", () => {
    expect(codesFuer(gueltigerTrade({ gebuehren: "1.234" }), "gebuehren")).toEqual([
      "ZU_VIELE_NACHKOMMASTELLEN",
    ]);
  });
});

describe("pruefeTradeEingabe – Texte", () => {
  it("begrenzt den Handelsgrund auf 500 Zeichen und nennt die aktuelle Länge", () => {
    const ergebnis = pruefeTradeEingabe(gueltigerTrade({ handelsgrund: "x".repeat(512) }), HEUTE);
    expect(ergebnis.fehler).toEqual([
      { feld: "handelsgrund", code: "ZU_LANG", meldung: "Maximal 500 Zeichen (aktuell 512)." },
    ]);
  });

  it("begrenzt die Bemerkung auf 2.000 Zeichen", () => {
    expect(codesFuer(gueltigerTrade({ bemerkung: "x".repeat(2001) }), "bemerkung")).toEqual([
      "ZU_LANG",
    ]);
  });
});

describe("pruefeTradeEingabe – Schlagwörter", () => {
  it("erlaubt höchstens 10 Schlagwörter", () => {
    const elf = Array.from({ length: 11 }, (_, i) => `tag${i}`);
    expect(codesFuer(gueltigerTrade({ schlagwoerter: elf }), "schlagwoerter")).toEqual([
      "ZU_VIELE",
    ]);
  });

  it("zählt Dubletten nur einmal", () => {
    const ergebnis = pruefeTradeEingabe(
      gueltigerTrade({ schlagwoerter: ["Tech", "tech", "TECH"] }),
      HEUTE,
    );
    expect(ergebnis.daten?.schlagwoerter).toEqual(["Tech"]);
  });

  it("begrenzt die Länge auf 30 Zeichen", () => {
    expect(codesFuer(gueltigerTrade({ schlagwoerter: ["a".repeat(31)] }), "schlagwoerter")).toEqual(
      ["SCHLAGWORT_ZU_LANG"],
    );
  });

  it("erlaubt nur Buchstaben, Ziffern und Bindestrich", () => {
    expect(codesFuer(gueltigerTrade({ schlagwoerter: ["zwei Wörter"] }), "schlagwoerter")).toEqual([
      "SCHLAGWORT_UNGUELTIG",
    ]);
  });
});

describe("pruefeTradeEingabe – falsche Typen", () => {
  it("lehnt Zahlen statt Text ab (Beträge immer als String)", () => {
    const ergebnis = pruefeTradeEingabe({ ...gueltigerTrade(), stueckzahl: 10 }, HEUTE);
    expect(ergebnis.erfolg).toBe(false);
    expect(ergebnis.fehler[0]).toMatchObject({ feld: "stueckzahl", code: "FALSCHER_TYP" });
  });

  it("kommt mit leerem Body klar", () => {
    expect(pruefeTradeEingabe(undefined, HEUTE).erfolg).toBe(false);
  });
});
