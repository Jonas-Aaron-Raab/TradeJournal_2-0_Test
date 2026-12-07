import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@tj/db";
import { heuteInBerlin } from "@tj/domain";
import { mitFehlerbehandlung } from "../shared/fehler";
import { tradesLesen, tradeAnlegen } from "./trades";
import { tradeLesen, tradeAendern, tradeLoeschen } from "./trade";
import { wertpapiereSuchen, schlagwoerterVorschlagen, strategienLesen } from "./nachschlagen";
import { anfrage, kontext, leereDatenbank, jsonAus, ANNA, BERT, HAT_TEST_DB } from "../test/hilfen";

// Handler so einpacken wie in Azure (mit zentraler Fehlerbehandlung)
const liste = mitFehlerbehandlung(tradesLesen);
const anlegen = mitFehlerbehandlung(tradeAnlegen);
const lesen = mitFehlerbehandlung(tradeLesen);
const aendern = mitFehlerbehandlung(tradeAendern);
const loeschen = mitFehlerbehandlung(tradeLoeschen);

// Ein gültiger offener Trade (SAP, neue ISIN)
const OFFENER_TRADE = {
  isin: "DE0007164600",
  wertpapierName: "SAP SE",
  stueckzahl: "10",
  kaufdatum: "2026-11-14",
  kaufkurs: "100.00",
  gebuehren: "2.00",
  handelsgrund: "Ausbruch",
  schlagwoerter: ["Tech", "DAX"],
};

type Person = typeof ANNA;

async function legeAn(person: Person, body: object = OFFENER_TRADE) {
  const antwort = await anlegen(
    anfrage({ method: "POST", pfad: "/v1/trades", person, body }),
    kontext(),
  );
  return { antwort, json: jsonAus(antwort) };
}

describe.skipIf(!HAT_TEST_DB)("Trade-API (Integration)", () => {
  beforeEach(async () => {
    await leereDatenbank();
  });

  // ------------------------------------------------------------- Anmeldung
  describe("ohne Anmeldung", () => {
    it("liefert 401 für Liste, Anlegen, Lesen, Ändern und Löschen", async () => {
      const id = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
      const antworten = await Promise.all([
        liste(anfrage({ pfad: "/v1/trades" }), kontext()),
        anlegen(anfrage({ method: "POST", pfad: "/v1/trades", body: OFFENER_TRADE }), kontext()),
        lesen(anfrage({ pfad: `/v1/trades/${id}`, params: { id } }), kontext()),
        aendern(
          anfrage({ method: "PUT", pfad: `/v1/trades/${id}`, params: { id }, body: {} }),
          kontext(),
        ),
        loeschen(
          anfrage({ method: "DELETE", pfad: `/v1/trades/${id}`, params: { id } }),
          kontext(),
        ),
      ]);
      expect(antworten.map((a) => a.status)).toEqual([401, 401, 401, 401, 401]);
    });
  });

  // ------------------------------------------------------------- Anlegen
  describe("POST /trades", () => {
    it("legt einen offenen Trade an (201, Status OFFEN, Ergebnis null)", async () => {
      const { antwort, json } = await legeAn(ANNA);
      expect(antwort.status).toBe(201);
      expect(antwort.headers).toMatchObject({ ETag: '"v1"' });
      expect(json).toMatchObject({
        status: "OFFEN",
        ergebnisAbs: null,
        ergebnisPct: null,
        stueckzahl: "10",
        kaufkurs: "100.00",
        gebuehren: "2.00",
        kaufdatum: "2026-11-14",
        quelle: "MANUELL",
        version: 1,
        wertpapier: { isin: "DE0007164600", name: "SAP SE" },
        schlagwoerter: ["DAX", "Tech"],
      });
    });

    it("legt ein unbekanntes Wertpapier neu an und verwendet es danach wieder", async () => {
      await legeAn(ANNA);
      await legeAn(ANNA);
      expect(await prisma.wertpapier.count()).toBe(1);
    });

    it("ignoriert einen Status aus dem Body (Status setzt nur das Backend)", async () => {
      const { json } = await legeAn(ANNA, { ...OFFENER_TRADE, status: "ABGESCHLOSSEN" });
      expect(json.status).toBe("OFFEN");
    });

    it("legt einen abgeschlossenen Trade direkt an", async () => {
      const { json } = await legeAn(ANNA, {
        ...OFFENER_TRADE,
        verkaufsdatum: "2026-12-01",
        verkaufskurs: "110",
      });
      expect(json.status).toBe("ABGESCHLOSSEN");
      expect(json.verkaufskurs).toBe("110.00");
      expect(json.ergebnisAbs).toBeNull();
    });

    it("lehnt ungültige Werte mit 422 und Feldfehlern ab", async () => {
      const { antwort, json } = await legeAn(ANNA, {
        ...OFFENER_TRADE,
        kaufkurs: "0",
        kaufdatum: "2999-01-01",
      });
      expect(antwort.status).toBe(422);
      expect(antwort.headers).toMatchObject({ "Content-Type": "application/problem+json" });
      expect(json.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ feld: "kaufkurs", code: "ZU_KLEIN" }),
          expect.objectContaining({ feld: "kaufdatum", code: "DATUM_IN_ZUKUNFT" }),
        ]),
      );
      expect(await prisma.trade.count()).toBe(0);
    });

    it("speichert nicht, wenn nur das Verkaufsdatum gesetzt ist", async () => {
      const { antwort, json } = await legeAn(ANNA, {
        ...OFFENER_TRADE,
        verkaufsdatum: "2026-12-01",
      });
      expect(antwort.status).toBe(422);
      expect(json.errors).toContainEqual({
        feld: "verkaufskurs",
        code: "VERKAUFSKURS_FEHLT",
        meldung: "Für den Abschluss fehlt: Verkaufskurs",
      });
      expect(await prisma.trade.count()).toBe(0);
    });

    it("akzeptiert heute als Kaufdatum (Zeitzone Berlin)", async () => {
      const { antwort } = await legeAn(ANNA, { ...OFFENER_TRADE, kaufdatum: heuteInBerlin() });
      expect(antwort.status).toBe(201);
    });

    it("lehnt kaputtes JSON mit 422 ab", async () => {
      const req = anfrage({ method: "POST", pfad: "/v1/trades", person: ANNA });
      const kaputt = new (req.constructor as typeof import("@azure/functions").HttpRequest)({
        method: "POST",
        url: req.url,
        headers: Object.fromEntries(req.headers.entries()),
        body: { string: "{kein json" },
      });
      const antwort = await anlegen(kaputt, kontext());
      expect(antwort.status).toBe(422);
    });

    it("lehnt die Strategie eines anderen Benutzers ab", async () => {
      // Bert holt sich seine Strategien (legt ihn an)
      const bertsStrategien = jsonAus(
        await mitFehlerbehandlung(strategienLesen)(
          anfrage({ pfad: "/v1/strategien", person: BERT }),
          kontext(),
        ),
      );
      const { antwort, json } = await legeAn(ANNA, {
        ...OFFENER_TRADE,
        strategieId: bertsStrategien[0].id,
      });
      expect(antwort.status).toBe(422);
      expect(json.errors[0]).toMatchObject({ feld: "strategieId" });
    });

    it("führt Schlagwörter in anderer Schreibweise zusammen (keine Dublette)", async () => {
      await legeAn(ANNA, { ...OFFENER_TRADE, schlagwoerter: ["Tech"] });
      const { json } = await legeAn(ANNA, { ...OFFENER_TRADE, schlagwoerter: ["tech", "TECH"] });
      expect(json.schlagwoerter).toEqual(["Tech"]);
      expect(await prisma.schlagwort.count()).toBe(1);
    });
  });

  // ------------------------------------------------------------- Liste
  describe("GET /trades", () => {
    it("zeigt nur eigene Trades, neueste zuerst (nach Bezugsdatum)", async () => {
      await legeAn(ANNA, { ...OFFENER_TRADE, kaufdatum: "2026-10-01" });
      await legeAn(ANNA, {
        ...OFFENER_TRADE,
        kaufdatum: "2026-09-01",
        verkaufsdatum: "2026-11-20",
        verkaufskurs: "120",
      });
      await legeAn(ANNA, { ...OFFENER_TRADE, kaufdatum: "2026-11-01" });
      await legeAn(BERT);

      const antwort = await liste(anfrage({ pfad: "/v1/trades", person: ANNA }), kontext());
      const json = jsonAus(antwort);
      expect(antwort.status).toBe(200);
      expect(json.gesamt).toBe(3);
      expect(json.seite).toBe(1);
      expect(json.groesse).toBe(50);
      expect(json.eintraege.map((t: { bezugsdatum: string }) => t.bezugsdatum)).toEqual([
        "2026-11-20",
        "2026-11-01",
        "2026-10-01",
      ]);
    });

    it("blättert mit seite und groesse", async () => {
      for (let i = 1; i <= 3; i++) {
        await legeAn(ANNA, { ...OFFENER_TRADE, kaufdatum: `2026-10-0${i}` });
      }
      const antwort = await liste(
        anfrage({ pfad: "/v1/trades?seite=2&groesse=2", person: ANNA }),
        kontext(),
      );
      const json = jsonAus(antwort);
      expect(json.eintraege).toHaveLength(1);
      expect(json.eintraege[0].kaufdatum).toBe("2026-10-01");
    });
  });

  // ------------------------------------------------------------- Lesen
  describe("GET /trades/{id}", () => {
    it("liefert den Trade mit ETag", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await lesen(
        anfrage({ pfad: `/v1/trades/${neu.id}`, person: ANNA, params: { id: neu.id } }),
        kontext(),
      );
      expect(antwort.status).toBe(200);
      expect(antwort.headers).toMatchObject({ ETag: '"v1"' });
      expect(jsonAus(antwort).id).toBe(neu.id);
    });

    it("liefert 404 für den Trade eines anderen Benutzers (nicht 403)", async () => {
      const { json: annasTrade } = await legeAn(ANNA);
      const antwort = await lesen(
        anfrage({
          pfad: `/v1/trades/${annasTrade.id}`,
          person: BERT,
          params: { id: annasTrade.id },
        }),
        kontext(),
      );
      expect(antwort.status).toBe(404);
      expect(JSON.stringify(jsonAus(antwort))).not.toContain("SAP");
    });

    it("liefert 404 für unbekannte und ungültige IDs", async () => {
      for (const id of ["3f2504e0-4f89-11d3-9a0c-0305e82c3301", "keine-uuid"]) {
        const antwort = await lesen(
          anfrage({ pfad: `/v1/trades/${id}`, person: ANNA, params: { id } }),
          kontext(),
        );
        expect(antwort.status).toBe(404);
      }
    });
  });

  // ------------------------------------------------------------- Ändern
  describe("PUT /trades/{id}", () => {
    function put(person: Person, id: string, body: object, ifMatch?: string) {
      return aendern(
        anfrage({
          method: "PUT",
          pfad: `/v1/trades/${id}`,
          person,
          params: { id },
          body,
          headers: ifMatch ? { "if-match": ifMatch } : {},
        }),
        kontext(),
      );
    }

    it("schließt einen Trade ab: Status ABGESCHLOSSEN, Version +1", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await put(
        ANNA,
        neu.id,
        { ...OFFENER_TRADE, verkaufsdatum: "2026-12-03", verkaufskurs: "110.00" },
        '"v1"',
      );
      const json = jsonAus(antwort);
      expect(antwort.status).toBe(200);
      expect(antwort.headers).toMatchObject({ ETag: '"v2"' });
      expect(json).toMatchObject({
        status: "ABGESCHLOSSEN",
        version: 2,
        verkaufsdatum: "2026-12-03",
        bezugsdatum: "2026-12-03",
        ergebnisAbs: null,
      });
    });

    it("ändert Schlagwörter und Texte", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await put(
        ANNA,
        neu.id,
        { ...OFFENER_TRADE, schlagwoerter: ["Software"], bemerkung: "Neu" },
        '"v1"',
      );
      expect(jsonAus(antwort)).toMatchObject({ schlagwoerter: ["Software"], bemerkung: "Neu" });
    });

    it("liefert 412 bei veralteter Version", async () => {
      const { json: neu } = await legeAn(ANNA);
      await put(ANNA, neu.id, OFFENER_TRADE, '"v1"'); // jetzt v2
      const antwort = await put(ANNA, neu.id, { ...OFFENER_TRADE, bemerkung: "alt" }, '"v1"');
      expect(antwort.status).toBe(412);
      const inDb = await prisma.trade.findUnique({ where: { id: neu.id } });
      expect(inDb?.bemerkung).toBeNull();
    });

    it("verlangt den Header If-Match", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await put(ANNA, neu.id, OFFENER_TRADE);
      expect(antwort.status).toBe(428);
    });

    it("liefert 422 bei ungültigen Werten und ändert nichts", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await put(
        ANNA,
        neu.id,
        { ...OFFENER_TRADE, verkaufsdatum: "2026-11-01", verkaufskurs: "90" },
        '"v1"',
      );
      expect(antwort.status).toBe(422);
      expect(jsonAus(antwort).errors[0]).toMatchObject({
        feld: "verkaufsdatum",
        code: "VERKAUF_VOR_KAUF",
        meldung: "Der Verkauf liegt vor dem Kauf (14.11.2026).",
      });
    });

    it("liefert 404 für den Trade eines anderen Benutzers und ändert nichts", async () => {
      const { json: annasTrade } = await legeAn(ANNA);
      const antwort = await put(
        BERT,
        annasTrade.id,
        { ...OFFENER_TRADE, bemerkung: "gehackt" },
        '"v1"',
      );
      expect(antwort.status).toBe(404);
      const inDb = await prisma.trade.findUnique({ where: { id: annasTrade.id } });
      expect(inDb?.bemerkung).toBeNull();
      expect(inDb?.version).toBe(1);
    });
  });

  // ------------------------------------------------------------- Löschen
  describe("DELETE /trades/{id}", () => {
    it("löscht den Trade (204) samt Schlagwort-Zuordnungen", async () => {
      const { json: neu } = await legeAn(ANNA);
      const antwort = await loeschen(
        anfrage({
          method: "DELETE",
          pfad: `/v1/trades/${neu.id}`,
          person: ANNA,
          params: { id: neu.id },
        }),
        kontext(),
      );
      expect(antwort.status).toBe(204);
      expect(await prisma.trade.count()).toBe(0);
      expect(await prisma.tradeSchlagwort.count()).toBe(0);
    });

    it("liefert 404 für den Trade eines anderen Benutzers und löscht nichts", async () => {
      const { json: annasTrade } = await legeAn(ANNA);
      const antwort = await loeschen(
        anfrage({
          method: "DELETE",
          pfad: `/v1/trades/${annasTrade.id}`,
          person: BERT,
          params: { id: annasTrade.id },
        }),
        kontext(),
      );
      expect(antwort.status).toBe(404);
      expect(await prisma.trade.count()).toBe(1);
    });
  });

  // ------------------------------------------------------------- Nachschlagen
  describe("Wertpapiere, Schlagwörter, Strategien", () => {
    it("findet Wertpapiere nach Name und ISIN (max. 10)", async () => {
      await legeAn(ANNA);
      const nachName = jsonAus(
        await mitFehlerbehandlung(wertpapiereSuchen)(
          anfrage({ pfad: "/v1/wertpapiere?suche=sap", person: ANNA }),
          kontext(),
        ),
      );
      const nachIsin = jsonAus(
        await mitFehlerbehandlung(wertpapiereSuchen)(
          anfrage({ pfad: "/v1/wertpapiere?suche=DE00071", person: ANNA }),
          kontext(),
        ),
      );
      expect(nachName).toEqual([expect.objectContaining({ isin: "DE0007164600", name: "SAP SE" })]);
      expect(nachIsin).toHaveLength(1);
    });

    it("schlägt nur eigene Schlagwörter vor", async () => {
      await legeAn(ANNA, { ...OFFENER_TRADE, schlagwoerter: ["Tech", "Telekom"] });
      await legeAn(BERT, { ...OFFENER_TRADE, schlagwoerter: ["Technologie"] });
      const vorschlaege = jsonAus(
        await mitFehlerbehandlung(schlagwoerterVorschlagen)(
          anfrage({ pfad: "/v1/schlagwoerter?prefix=te", person: ANNA }),
          kontext(),
        ),
      );
      expect(vorschlaege.map((s: { name: string }) => s.name)).toEqual(["Tech", "Telekom"]);
    });

    it("liefert nur die eigenen Strategien", async () => {
      const handler = mitFehlerbehandlung(strategienLesen);
      await handler(anfrage({ pfad: "/v1/strategien", person: BERT }), kontext());
      const annas = jsonAus(
        await handler(anfrage({ pfad: "/v1/strategien", person: ANNA }), kontext()),
      );
      expect(annas).toHaveLength(5);
      expect(await prisma.strategie.count()).toBe(10);
    });
  });
});
