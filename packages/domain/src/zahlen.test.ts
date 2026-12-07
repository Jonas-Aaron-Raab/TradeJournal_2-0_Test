import { describe, it, expect } from "vitest";
import { eingabeZuZahlenText, istZahlenText, nachkommastellen } from "./zahlen";

describe("eingabeZuZahlenText", () => {
  it("wandelt deutsche Schreibweise um", () => {
    expect(eingabeZuZahlenText("1.234,56")).toBe("1234.56");
    expect(eingabeZuZahlenText("110,5")).toBe("110.5");
    expect(eingabeZuZahlenText(" 7 ")).toBe("7");
  });

  it("lässt einen Punkt ohne Komma als Dezimalpunkt stehen", () => {
    expect(eingabeZuZahlenText("110.00")).toBe("110.00");
  });
});

describe("istZahlenText und nachkommastellen", () => {
  it("erkennt Zahlen", () => {
    expect(istZahlenText("10")).toBe(true);
    expect(istZahlenText("-1.5")).toBe(true);
    expect(istZahlenText("1,5")).toBe(false);
    expect(istZahlenText("abc")).toBe(false);
  });

  it("zählt Nachkommastellen", () => {
    expect(nachkommastellen("10")).toBe(0);
    expect(nachkommastellen("10.1234")).toBe(4);
  });
});
