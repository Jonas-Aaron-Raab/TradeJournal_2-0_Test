import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { prisma } from "@tj/db";

// GET /api/v1/health
// Prüft, ob API und Datenbank erreichbar sind. Braucht keine Anmeldung.
// Tipp: Vor der Präsentation aufrufen, damit die pausierte Azure-SQL-Datenbank aufwacht.
export async function health(
  _req: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  // Ohne Verbindungszeichenfolge brauchen wir es gar nicht erst zu versuchen
  if (!process.env.DATABASE_URL) {
    context.warn("Health-Check: DATABASE_URL ist nicht gesetzt");
    return {
      status: 503,
      jsonBody: { status: "fehler", datenbank: "nicht erreichbar", grund: "DATABASE_URL fehlt" },
    };
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 200, jsonBody: { status: "ok", datenbank: "ok" } };
  } catch (fehler) {
    // Nur Fehlerart und Prisma-Code ausgeben (z. B. P1000 = Anmeldung falsch,
    // P1001 = Server nicht erreichbar). Die Fehlermeldung selbst kann Servernamen
    // enthalten und bleibt deshalb draußen.
    const grund = fehlerGrund(fehler);
    context.warn(`Health-Check: Datenbank nicht erreichbar (${grund})`);
    return { status: 503, jsonBody: { status: "fehler", datenbank: "nicht erreichbar", grund } };
  }
}

function fehlerGrund(fehler: unknown): string {
  if (fehler instanceof Error) {
    const code =
      (fehler as { errorCode?: string; code?: string }).errorCode ??
      (fehler as { code?: string }).code;
    return code ? `${fehler.name} ${code}` : fehler.name;
  }
  return "unbekannt";
}

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/health",
  handler: health,
});
