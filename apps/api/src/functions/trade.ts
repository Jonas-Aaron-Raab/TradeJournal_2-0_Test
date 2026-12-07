import { app, HttpRequest, HttpResponseInit } from "@azure/functions";
import { angemeldeterBenutzer } from "../shared/benutzer";
import { mitFehlerbehandlung } from "../shared/fehler";
import { leseTradeEingabe, leseIfMatch } from "../shared/eingabe";
import { tradeAlsJson, etag } from "../shared/json";
import { holeTrade, aendereTrade, loescheTrade } from "../services/tradeService";

// GET /api/v1/trades/{id}
export async function tradeLesen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  const trade = await holeTrade(benutzer.id, req.params.id);
  return {
    status: 200,
    headers: { ETag: etag(trade.version) },
    jsonBody: tradeAlsJson(trade),
  };
}

// PUT /api/v1/trades/{id}  (Header If-Match ist Pflicht)
// Ändern oder abschließen (Abschließen = Verkaufsdatum + Verkaufskurs eintragen)
export async function tradeAendern(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  // Erst prüfen, ob es den Trade gibt (404 hat Vorrang vor Eingabefehlern)
  await holeTrade(benutzer.id, req.params.id);
  const version = leseIfMatch(req);
  const daten = await leseTradeEingabe(req);
  const trade = await aendereTrade(benutzer.id, req.params.id, version, daten);
  return {
    status: 200,
    headers: { ETag: etag(trade.version) },
    jsonBody: tradeAlsJson(trade),
  };
}

// DELETE /api/v1/trades/{id}
export async function tradeLoeschen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  await loescheTrade(benutzer.id, req.params.id);
  return { status: 204 };
}

app.http("trade", {
  methods: ["GET", "PUT", "DELETE"],
  authLevel: "anonymous",
  route: "v1/trades/{id}",
  handler: mitFehlerbehandlung((req) => {
    if (req.method === "PUT") return tradeAendern(req);
    if (req.method === "DELETE") return tradeLoeschen(req);
    return tradeLesen(req);
  }),
});
