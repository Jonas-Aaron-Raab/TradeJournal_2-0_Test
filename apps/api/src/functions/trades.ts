import { app, HttpRequest, HttpResponseInit } from "@azure/functions";
import { angemeldeterBenutzer } from "../shared/benutzer";
import { mitFehlerbehandlung } from "../shared/fehler";
import { leseTradeEingabe, leseZahl } from "../shared/eingabe";
import { tradeAlsJson, etag } from "../shared/json";
import { listeTrades, legeTradeAn } from "../services/tradeService";

// GET /api/v1/trades?seite=1&groesse=50
// Eigene Trades, neueste zuerst
export async function tradesLesen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  const seite = leseZahl(req.query.get("seite"), 1, 100000);
  const groesse = leseZahl(req.query.get("groesse"), 50, 100);

  const { eintraege, gesamt } = await listeTrades(benutzer.id, seite, groesse);
  return {
    status: 200,
    jsonBody: { eintraege: eintraege.map(tradeAlsJson), seite, groesse, gesamt },
  };
}

// POST /api/v1/trades
// Neuen Trade anlegen
export async function tradeAnlegen(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  const daten = await leseTradeEingabe(req);
  const trade = await legeTradeAn(benutzer.id, daten);
  return {
    status: 201,
    headers: { ETag: etag(trade.version), Location: `/api/v1/trades/${trade.id}` },
    jsonBody: tradeAlsJson(trade),
  };
}

// Eine Route, zwei Methoden -> je nach Methode die passende Funktion aufrufen
app.http("trades", {
  methods: ["GET", "POST"],
  authLevel: "anonymous",
  route: "v1/trades",
  handler: mitFehlerbehandlung((req) =>
    req.method === "POST" ? tradeAnlegen(req) : tradesLesen(req),
  ),
});
