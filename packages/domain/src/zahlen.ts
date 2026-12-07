import Decimal from "decimal.js";

// Hilfsfunktionen für Dezimalzahlen.
// WICHTIG: Kurse, Stückzahlen und Beträge nie als "number" rechnen,
// sondern als Text weitergeben und mit decimal.js prüfen.

// Prüft das Format "123" oder "123.45" (auch negativ, damit wir eine
// passende Fehlermeldung für negative Werte geben können)
export function istZahlenText(text: string): boolean {
  return /^-?\d+(\.\d+)?$/.test(text);
}

// Anzahl der Nachkommastellen, z. B. "1.2500" -> 4
export function nachkommastellen(text: string): number {
  const teile = text.split(".");
  return teile.length === 2 ? teile[1].length : 0;
}

export function alsDecimal(text: string): Decimal {
  return new Decimal(text);
}

// Wandelt eine Eingabe aus dem Formular in das API-Format um.
// "1.234,56" -> "1234.56", "110,5" -> "110.5", "  7 " -> "7"
// Enthält der Text kein Komma, bleibt der Punkt als Dezimalpunkt stehen.
export function eingabeZuZahlenText(eingabe: string): string {
  let text = eingabe.trim().replace(/\s/g, "");
  if (text.includes(",")) {
    text = text.replace(/\./g, "").replace(",", ".");
  }
  return text;
}

export { Decimal };
