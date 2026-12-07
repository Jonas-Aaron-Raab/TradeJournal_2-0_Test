// Formatierung für die Anzeige (deutsch: 1.234,56 € · 03.12.2026)
// Gerundet wird NUR hier bei der Anzeige. Die Zahlen bleiben sonst Strings.

const euro = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });
const zahl = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 6 });
const datum = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

// "1234.5" -> "1.234,50 €"   (null -> "–")
export function alsEuro(text: string | null): string {
  if (text === null) return "–";
  // Intl kann Zahlen-Strings direkt formatieren, ohne Umweg über number
  return euro.format(text as Intl.StringNumericLiteral);
}

// "2.5" -> "2,5"
export function alsZahl(text: string | null): string {
  if (text === null) return "–";
  return zahl.format(text as Intl.StringNumericLiteral);
}

// "2026-12-03" -> "03.12.2026"
export function alsDatum(text: string | null): string {
  if (text === null) return "–";
  return datum.format(new Date(text + "T00:00:00Z"));
}

// "110.00" -> "110,00" (für Eingabefelder)
export function alsEingabe(text: string | null): string {
  if (text === null) return "";
  return text.replace(".", ",");
}
