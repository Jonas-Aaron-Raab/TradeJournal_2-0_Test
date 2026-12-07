// Schlagwörter aufräumen:
// - Leerzeichen am Rand entfernen
// - leere Einträge weglassen
// - Dubletten in anderer Schreibweise zusammenführen ("Tech" und "tech" -> "Tech")
//   Die erste Schreibweise gewinnt.
export function normalisiereSchlagwoerter(liste: string[]): string[] {
  const ergebnis: string[] = [];
  const schonGesehen = new Set<string>();

  for (const eintrag of liste) {
    const name = eintrag.trim();
    if (name === "") continue;

    const klein = name.toLowerCase();
    if (schonGesehen.has(klein)) continue;

    schonGesehen.add(klein);
    ergebnis.push(name);
  }
  return ergebnis;
}

// Nur Buchstaben (auch Umlaute), Ziffern und Bindestrich
export function istGueltigesSchlagwort(name: string): boolean {
  return /^[\p{L}\p{N}-]+$/u.test(name);
}
