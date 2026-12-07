import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { prisma } from "@tj/db";

// GET /api/v1/health
// Prüft, ob API und Datenbank erreichbar sind. Braucht keine Anmeldung.
// Tipp: Vor der Präsentation aufrufen, damit die pausierte Azure-SQL-Datenbank aufwacht.
export async function health(
  _req: HttpRequest,
  context: InvocationContext,
): Promise<HttpResponseInit> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return { status: 200, jsonBody: { status: "ok", datenbank: "ok" } };
  } catch {
    context.warn("Health-Check: Datenbank nicht erreichbar");
    return { status: 503, jsonBody: { status: "fehler", datenbank: "nicht erreichbar" } };
  }
}

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/health",
  handler: health,
});
