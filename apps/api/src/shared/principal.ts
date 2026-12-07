import type { HttpRequest } from "@azure/functions";

export type Principal = {
  provider: string;
  providerUserId: string;
  name: string;
};

// Liest die angemeldete Person aus dem Header "x-ms-client-principal".
// Den Header setzt Azure Static Web Apps nach der Anmeldung. Er ist Base64-kodiertes JSON:
//   { identityProvider, userId, userDetails, userRoles }
// WICHTIG: Die Benutzer-ID kommt NUR aus diesem Header, nie aus Body, Query oder Pfad!
export function readPrincipal(req: HttpRequest): Principal | null {
  const raw = req.headers.get("x-ms-client-principal");
  if (!raw) return null;

  try {
    const p = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
    if (!p || typeof p.identityProvider !== "string" || typeof p.userId !== "string") {
      return null;
    }
    // Ohne die Rolle "authenticated" gilt man als nicht angemeldet
    if (Array.isArray(p.userRoles) && !p.userRoles.includes("authenticated")) {
      return null;
    }
    return {
      provider: p.identityProvider,
      providerUserId: p.userId,
      name: typeof p.userDetails === "string" ? p.userDetails : "",
    };
  } catch {
    // Kaputter Header -> wie "nicht angemeldet" behandeln
    return null;
  }
}
