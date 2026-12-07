import { describe, it, expect } from "vitest";
import { health } from "./health";
import { anfrage, kontext, HAT_TEST_DB } from "../test/hilfen";

describe.skipIf(!HAT_TEST_DB)("GET /api/v1/health (Integration)", () => {
  it("antwortet mit 200, wenn die Datenbank erreichbar ist", async () => {
    const antwort = await health(anfrage({ pfad: "/v1/health" }), kontext());
    expect(antwort.status).toBe(200);
    expect(antwort.jsonBody).toEqual({ status: "ok", datenbank: "ok" });
  });
});
