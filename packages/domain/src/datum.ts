// Hilfsfunktionen für Datumswerte.
// Datumswerte werden überall als Text im Format "YYYY-MM-DD" weitergegeben.

// Heutiges Datum in Deutschland (Europe/Berlin), NICHT in UTC.
// Sonst würde z. B. kurz nach Mitternacht "heute" als Zukunft abgelehnt.
export function heuteInBerlin(jetzt: Date = new Date()): string {
  // Das Format "en-CA" liefert praktischerweise genau YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(jetzt);
}

// Prüft, ob der Text ein echtes Datum im Format YYYY-MM-DD ist (z. B. kein 31.02.)
export function istGueltigesDatum(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const datum = new Date(text + "T00:00:00Z");
  if (isNaN(datum.getTime())) return false;
  // Rückumwandlung muss denselben Text ergeben (sonst z. B. 2026-02-31 -> 2026-03-03)
  return datum.toISOString().slice(0, 10) === text;
}

// "2026-11-14" -> "14.11.2026"
export function datumAufDeutsch(text: string): string {
  const [jahr, monat, tag] = text.split("-");
  return `${tag}.${monat}.${jahr}`;
}
