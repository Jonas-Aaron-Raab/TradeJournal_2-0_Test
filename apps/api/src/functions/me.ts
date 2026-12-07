import { app, HttpRequest, HttpResponseInit } from "@azure/functions";
import { angemeldeterBenutzer } from "../shared/benutzer";
import { mitFehlerbehandlung } from "../shared/fehler";

// GET /api/v1/me
// Liefert das Profil. Beim allerersten Aufruf wird der Benutzer angelegt.
export async function me(req: HttpRequest): Promise<HttpResponseInit> {
  const benutzer = await angemeldeterBenutzer(req);
  return {
    status: 200,
    jsonBody: {
      id: benutzer.id,
      anzeigename: benutzer.anzeigename,
      provider: benutzer.provider,
      erstelltAm: benutzer.erstelltAm.toISOString(),
    },
  };
}

app.http("me", {
  methods: ["GET"],
  authLevel: "anonymous", // Schutz übernimmt Static Web Apps + unsere Prüfung im Code
  route: "v1/me",
  handler: mitFehlerbehandlung(me),
});
