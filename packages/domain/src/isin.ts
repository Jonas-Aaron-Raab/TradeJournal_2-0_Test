// Prüfung einer ISIN nach ISO 6166
//
// Aufbau: 2 Buchstaben Ländercode + 9 Zeichen (Buchstaben/Ziffern) + 1 Prüfziffer
// Prüfziffer: Buchstaben in Zahlen umwandeln (A=10, B=11, ... Z=35),
// danach Luhn-Verfahren über alle Ziffern.

export function istGueltigeIsin(isin: string): boolean {
  const text = isin.trim().toUpperCase();

  // Grundformat prüfen
  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(text)) {
    return false;
  }

  // Buchstaben in Zahlen umwandeln, z. B. "DE" -> "1314"
  let ziffern = "";
  for (const zeichen of text) {
    if (zeichen >= "A" && zeichen <= "Z") {
      ziffern += (zeichen.charCodeAt(0) - 55).toString();
    } else {
      ziffern += zeichen;
    }
  }

  // Luhn-Verfahren: von rechts jede zweite Ziffer verdoppeln
  let summe = 0;
  let verdoppeln = false;
  for (let i = ziffern.length - 1; i >= 0; i--) {
    let wert = Number(ziffern[i]);
    if (verdoppeln) {
      wert = wert * 2;
      if (wert > 9) wert = wert - 9;
    }
    summe += wert;
    verdoppeln = !verdoppeln;
  }

  return summe % 10 === 0;
}
