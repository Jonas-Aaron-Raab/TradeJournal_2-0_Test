import { describe, it, expect } from "vitest";
import { HttpRequest, InvocationContext } from "@azure/functions";
import { health } from "./health";

describe("GET /api/v1/health", () => {
  it("antwortet mit 200 und status ok", async () => {
    const req = new HttpRequest({ method: "GET", url: "http://localhost/api/v1/health" });
    const antwort = await health(req, new InvocationContext());
    expect(antwort.status).toBe(200);
    expect(antwort.jsonBody).toEqual({ status: "ok" });
  });
});
