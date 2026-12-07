import type { HttpRequest } from "@azure/functions";
import { prisma, STANDARD_STRATEGIEN, type Benutzer } from "@tj/db";
import { readPrincipal, type Principal } from "./principal";
import { nichtAngemeldet } from "./fehler";

// Sucht den Benutzer zur angemeldeten Person. Gibt es ihn noch nicht (erster Login),
// wird er angelegt, zusammen mit den fünf Standardstrategien.
export async function holeOderErstelleBenutzer(principal: Principal): Promise<Benutzer> {
  const vorhanden = await prisma.benutzer.findUnique({
    where: {
      provider_providerUserId: {
        provider: principal.provider,
        providerUserId: principal.providerUserId,
      },
    },
  });
  if (vorhanden) return vorhanden;

  try {
    return await prisma.benutzer.create({
      data: {
        provider: principal.provider,
        providerUserId: principal.providerUserId,
        anzeigename: principal.name.slice(0, 200) || "Unbenannt",
        strategien: { create: STANDARD_STRATEGIEN.map((name) => ({ name })) },
      },
    });
  } catch (fehler) {
    // Zwei Anfragen gleichzeitig beim ersten Login: die andere war schneller (P2002 = unique)
    if ((fehler as { code?: string }).code === "P2002") {
      return prisma.benutzer.findUniqueOrThrow({
        where: {
          provider_providerUserId: {
            provider: principal.provider,
            providerUserId: principal.providerUserId,
          },
        },
      });
    }
    throw fehler;
  }
}

// Für alle geschützten Endpunkte: liefert den angemeldeten Benutzer oder wirft 401
export async function angemeldeterBenutzer(req: HttpRequest): Promise<Benutzer> {
  const principal = readPrincipal(req);
  if (!principal) {
    throw nichtAngemeldet();
  }
  return holeOderErstelleBenutzer(principal);
}
