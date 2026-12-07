import { describe, it, expect } from "vitest";
import { HttpRequest } from "@azure/functions";
import { readPrincipal } from "./principal";

function mitHeader(wert?: string) {
  return new HttpRequest({
    method: "GET",
    url: "http://localhost/api/v1/me",
    headers: wert ? { "x-ms-client-principal": wert } : {},
  });
}

function kodiere(objekt: unknown) {
  return Buffer.from(JSON.stringify(objekt)).toString("base64");
}

describe("readPrincipal", () => {
  it("liefert null ohne Header", () => {
    expect(readPrincipal(mitHeader())).toBeNull();
  });

  it("liest Anbieter, ID und Namen aus dem Header", () => {
    const req = mitHeader(
      kodiere({
        identityProvider: "github",
        userId: "abc123",
        userDetails: "octocat",
        userRoles: ["anonymous", "authenticated"],
      }),
    );
    expect(readPrincipal(req)).toEqual({
      provider: "github",
      providerUserId: "abc123",
      name: "octocat",
    });
  });

  it("liefert null bei kaputtem Header", () => {
    expect(readPrincipal(mitHeader("das-ist-kein-base64-json"))).toBeNull();
  });

  it("liefert null ohne Rolle authenticated", () => {
    const req = mitHeader(
      kodiere({
        identityProvider: "github",
        userId: "x",
        userDetails: "x",
        userRoles: ["anonymous"],
      }),
    );
    expect(readPrincipal(req)).toBeNull();
  });
});
