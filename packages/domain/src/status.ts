export type TradeStatus = "OFFEN" | "ABGESCHLOSSEN";

// F-09: Der Status wird nur aus den Daten abgeleitet, nie vom Benutzer gesetzt.
// Abgeschlossen ist ein Trade genau dann, wenn Verkaufsdatum UND Verkaufskurs gesetzt sind.
// (Ob die Werte gültig sind, prüft vorher pruefeTradeEingabe.)
export function leiteStatusAb(daten: {
  verkaufsdatum: string | null;
  verkaufskurs: string | null;
}): TradeStatus {
  if (daten.verkaufsdatum && daten.verkaufskurs) {
    return "ABGESCHLOSSEN";
  }
  return "OFFEN";
}
