// Kleine Endpunkte für Autovervollständigung und Auswahllisten
import { app, HttpRequest, HttpResponseInit } from "@azure/functions";
import { angemeldeterBenutzer } from "../shared/benutzer";
import { mitFehlerbehandlung } from "../shared/fehler";
import {
  sucheWertpapiere,
  schlagwortVorschlaege,
  eigeneStrategien,
} from "../services/tradeService";

// GET /api/v1/wertpapiere?suche=SAP  (max. 10 Treffer)
export async function wertpapiereSuchen(req: HttpRequest): Promise<HttpResponseInit> {
  await angemeldeterBenutzer(req);
  const treffer = await sucheWertpapiere(req.query.get("suche") ?? "");
  return {
    status: 200,
    jsonBody: treffer.map((wp) => ({
      id: wp.id,
      isin: wp.isin,
      symbol: wp.symbol,
      name: wp.name,
      art: wp.art,
    })),
  };
}

// GET /api/v1/schlagwoerter?prefix=te  (max. 10 Vorschläge, nur eigene)
export async function schlagwoerterVorschlagen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  const treffer = await schlagwortVorschlaege(benutzer.id, req.query.get("prefix") ?? "");
  return { status: 200, jsonBody: treffer.map((sw) => ({ id: sw.id, name: sw.name })) };
}

// GET /api/v1/strategien  (nur eigene)
export async function strategienLesen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  const strategien = await eigeneStrategien(benutzer.id);
  return {
    status: 200,
    jsonBody: strategien.map((s) => ({
      id: s.id,
      name: s.name,
      einstiegsregel: s.einstiegsregel,
      ausstiegsregel: s.ausstiegsregel,
    })),
  };
}

app.http("wertpapiere", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/wertpapiere",
  handler: mitFehlerbehandlung(wertpapiereSuchen),
});

app.http("schlagwoerter", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/schlagwoerter",
  handler: mitFehlerbehandlung(schlagwoerterVorschlagen),
});

app.http("strategien", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/strategien",
  handler: mitFehlerbehandlung(strategienLesen),
});
