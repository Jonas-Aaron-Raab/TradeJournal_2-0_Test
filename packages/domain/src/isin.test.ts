import { describe, it, expect } from "vitest";
import { istGueltigeIsin } from "./isin";

describe("istGueltigeIsin", () => {
  it.each([
    "DE0007164600", // SAP
    "DE0007236101", // Siemens
    "IE00B4L5Y983", // iShares MSCI World
    "US0378331005", // Apple
    "DE000BASF111", // BASF
    "de0007164600", // Kleinbuchstaben werden akzeptiert
  ])("akzeptiert gültige ISIN %s", (isin) => {
    expect(istGueltigeIsin(isin)).toBe(true);
  });

  it.each([
    ["DE0007164601", "falsche Prüfziffer"],
    ["DE000716460", "nur 11 Zeichen"],
    ["DE00071646000", "13 Zeichen"],
    ["120007164600", "Ländercode aus Ziffern"],
    ["DE00071646A0", "Buchstabe an Stelle der Prüfziffer"],
    ["", "leer"],
  ])("lehnt %s ab (%s)", (isin) => {
    expect(istGueltigeIsin(isin)).toBe(false);
  });
});
