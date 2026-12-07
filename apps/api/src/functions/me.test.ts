import { describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@tj/db";
import { me } from "./me";
import { mitFehlerbehandlung } from "../shared/fehler";
import { anfrage, kontext, leereDatenbank, jsonAus, ANNA, HAT_TEST_DB } from "../test/hilfen";

// So wie die Function in Azure registriert ist (inkl. Fehlerbehandlung)
const handler = mitFehlerbehandlung(me);

describe.skipIf(!HAT_TEST_DB)("GET /api/v1/me (Integration)", () => {
  beforeEach(async () => {
    await leereDatenbank();
  });

  it("antwortet ohne Anmeldung mit 401 im Problem-Format", async () => {
    const antwort = await handler(anfrage({ pfad: "/v1/me" }), kontext());
    expect(antwort.status).toBe(401);
    expect(antwort.headers).toMatchObject({ "Content-Type": "application/problem+json" });
    expect(jsonAus(antwort)).toMatchObject({ status: 401, title: "Nicht angemeldet" });
  });

  it("legt beim ersten Aufruf Benutzer und 5 Standardstrategien an", async () => {
    const antwort = await handler(anfrage({ pfad: "/v1/me", person: ANNA }), kontext());
    expect(antwort.status).toBe(200);
    expect(jsonAus(antwort)).toMatchObject({ anzeigename: "anna", provider: "github" });

    const benutzer = await prisma.benutzer.findMany();
    expect(benutzer).toHaveLength(1);
    const strategien = await prisma.strategie.findMany({ orderBy: { name: "asc" } });
    expect(strategien.map((s) => s.name)).toEqual([
      "Breakout",
      "Dividende",
      "Langfristig",
      "Momentum",
      "Swing",
    ]);
  });

  it("legt beim zweiten Aufruf nichts doppelt an", async () => {
    await handler(anfrage({ pfad: "/v1/me", person: ANNA }), kontext());
    const zweite = await handler(anfrage({ pfad: "/v1/me", person: ANNA }), kontext());
    expect(zweite.status).toBe(200);
    expect(await prisma.benutzer.count()).toBe(1);
    expect(await prisma.strategie.count()).toBe(5);
  });
});
