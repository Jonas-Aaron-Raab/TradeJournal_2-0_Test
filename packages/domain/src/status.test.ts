import { describe, it, expect } from "vitest";
import { leiteStatusAb } from "./status";

describe("leiteStatusAb (F-09)", () => {
  it("ist OFFEN ohne Verkaufsdaten", () => {
    expect(leiteStatusAb({ verkaufsdatum: null, verkaufskurs: null })).toBe("OFFEN");
  });

  it("ist ABGESCHLOSSEN mit Verkaufsdatum und Verkaufskurs", () => {
    expect(leiteStatusAb({ verkaufsdatum: "2026-12-03", verkaufskurs: "110.00" })).toBe(
      "ABGESCHLOSSEN",
    );
  });

  it("bleibt OFFEN, wenn nur eines der beiden Felder gesetzt ist", () => {
    expect(leiteStatusAb({ verkaufsdatum: "2026-12-03", verkaufskurs: null })).toBe("OFFEN");
    expect(leiteStatusAb({ verkaufsdatum: null, verkaufskurs: "110.00" })).toBe("OFFEN");
  });
});
