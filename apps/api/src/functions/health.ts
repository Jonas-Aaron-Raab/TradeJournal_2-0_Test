import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";

// GET /api/v1/health
// Prüft, ob die API läuft. Braucht keine Anmeldung.
export async function health(
  _req: HttpRequest,
  _context: InvocationContext,
): Promise<HttpResponseInit> {
  return {
    status: 200,
    jsonBody: { status: "ok" },
  };
}

app.http("health", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "v1/health",
  handler: health,
});
