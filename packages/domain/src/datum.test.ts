import { describe, it, expect } from "vitest";
import { heuteInBerlin, istGueltigesDatum, datumAufDeutsch } from "./datum";

describe("heuteInBerlin", () => {
  it("rechnet mit deutscher Zeit statt UTC", () => {
    // 23:30 UTC am 03.12. ist in Berlin schon der 04.12.
    expect(heuteInBerlin(new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
  });

  it("beachtet die Sommerzeit", () => {
    // 22:30 UTC im Juli ist in Berlin 00:30 am nächsten Tag
    expect(heuteInBerlin(new Date("2026-07-10T22:30:00Z"))).toBe("2026-07-11");
  });
});

describe("istGueltigesDatum", () => {
  it("akzeptiert echte Daten", () => {
    expect(istGueltigesDatum("2026-12-03")).toBe(true);
    expect(istGueltigesDatum("2024-02-29")).toBe(true); // Schaltjahr
  });

  it("lehnt falsche Daten ab", () => {
    expect(istGueltigesDatum("2026-02-31")).toBe(false);
    expect(istGueltigesDatum("2025-02-29")).toBe(false);
    expect(istGueltigesDatum("03.12.2026")).toBe(false);
    expect(istGueltigesDatum("")).toBe(false);
  });
});

describe("datumAufDeutsch", () => {
  it("formatiert als TT.MM.JJJJ", () => {
    expect(datumAufDeutsch("2026-11-14")).toBe("14.11.2026");
  });
});
