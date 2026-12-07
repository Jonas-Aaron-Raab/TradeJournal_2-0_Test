import { describe, it, expect } from "vitest";
import { normalisiereSchlagwoerter, istGueltigesSchlagwort } from "./schlagwoerter";

describe("normalisiereSchlagwoerter", () => {
  it("führt gleiche Schlagwörter in anderer Schreibweise zusammen", () => {
    expect(normalisiereSchlagwoerter(["Tech", "tech", "TECH", "DAX"])).toEqual(["Tech", "DAX"]);
  });

  it("entfernt Leerzeichen und leere Einträge", () => {
    expect(normalisiereSchlagwoerter(["  Auto ", "", "   "])).toEqual(["Auto"]);
  });
});

describe("istGueltigesSchlagwort", () => {
  it("erlaubt Buchstaben, Umlaute, Ziffern und Bindestrich", () => {
    expect(istGueltigesSchlagwort("Ölwerte")).toBe(true);
    expect(istGueltigesSchlagwort("Q4-2026")).toBe(true);
  });

  it("verbietet Leerzeichen und Sonderzeichen", () => {
    expect(istGueltigesSchlagwort("zwei Wörter")).toBe(false);
    expect(istGueltigesSchlagwort("#tag")).toBe(false);
  });
});
