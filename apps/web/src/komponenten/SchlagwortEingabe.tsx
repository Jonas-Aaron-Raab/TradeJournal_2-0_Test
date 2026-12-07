import { useEffect, useState } from "react";
import { api } from "../api/client";
import type { Schlagwort } from "../api/typen";
import styles from "./Formular.module.css";

// Eingabe für Schlagwörter: Chips + Vorschläge aus den eigenen Schlagwörtern (F-10).
// Enter oder Komma fügt das Schlagwort hinzu.
export default function SchlagwortEingabe({
  werte,
  onChange,
  fehler,
}: {
  werte: string[];
  onChange: (werte: string[]) => void;
  fehler?: string;
}) {
  const [text, setText] = useState("");
  const [vorschlaege, setVorschlaege] = useState<Schlagwort[]>([]);

  // Vorschläge ab dem ersten Zeichen laden
  useEffect(() => {
    if (text.trim() === "") {
      setVorschlaege([]);
      return;
    }
    let abgebrochen = false;
    const timer = setTimeout(async () => {
      try {
        const ergebnis = await api.schlagwortVorschlaege(text.trim());
        // Schon gewählte Schlagwörter nicht nochmal vorschlagen
        const klein = werte.map((w) => w.toLowerCase());
        if (!abgebrochen) {
          setVorschlaege(ergebnis.filter((s) => !klein.includes(s.name.toLowerCase())));
        }
      } catch {
        if (!abgebrochen) setVorschlaege([]);
      }
    }, 200);
    return () => {
      abgebrochen = true;
      clearTimeout(timer);
    };
  }, [text, werte]);

  function hinzufuegen(name: string) {
    const sauber = name.trim();
    if (sauber === "") return;
    // Gleiches Schlagwort in anderer Schreibweise nicht doppelt aufnehmen
    if (!werte.some((w) => w.toLowerCase() === sauber.toLowerCase())) {
      onChange([...werte, sauber]);
    }
    setText("");
    setVorschlaege([]);
  }

  function entfernen(name: string) {
    onChange(werte.filter((w) => w !== name));
  }

  return (
    <div className={styles.feld}>
      <label htmlFor="feld-schlagwoerter" className={styles.label}>
        Schlagwörter <span className={styles.leise}>(max. 10, Enter zum Hinzufügen)</span>
      </label>
      {werte.length > 0 && (
        <ul className={styles.chips} aria-label="Gewählte Schlagwörter">
          {werte.map((name) => (
            <li key={name} className={styles.chip}>
              {name}
              <button
                type="button"
                aria-label={`Schlagwort ${name} entfernen`}
                onClick={() => entfernen(name)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        id="feld-schlagwoerter"
        value={text}
        autoComplete="off"
        maxLength={40}
        placeholder="z. B. Tech"
        aria-invalid={Boolean(fehler)}
        aria-describedby={fehler ? "fehler-schlagwoerter" : undefined}
        onChange={(e) => setText(e.target.value.replace(",", ""))}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault(); // sonst würde das Formular abgeschickt
            hinzufuegen(text);
          }
        }}
        onBlur={() => hinzufuegen(text)}
      />
      {fehler && (
        <span id="fehler-schlagwoerter" className={styles.fehler}>
          {fehler}
        </span>
      )}
      {vorschlaege.length > 0 && (
        <ul className={styles.vorschlaege} aria-label="Vorschläge">
          {vorschlaege.map((s) => (
            <li key={s.id}>
              {/* onMouseDown statt onClick, damit onBlur des Eingabefelds nicht zuerst greift */}
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  hinzufuegen(s.name);
                }}
                onClick={() => hinzufuegen(s.name)}
              >
                {s.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
