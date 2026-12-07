import { useEffect, useId, useState } from "react";
import { api } from "../api/client";
import type { Wertpapier } from "../api/typen";
import styles from "./Formular.module.css";

export type WertpapierWert = {
  // Entweder ein gewähltes Wertpapier ...
  gewaehlt: Wertpapier | null;
  // ... oder ein neues per ISIN
  neu: boolean;
  isin: string;
  name: string;
};

// Wertpapiersuche mit Autovervollständigung (Name oder ISIN).
// Gibt es das Wertpapier noch nicht, kann man es per ISIN + Name neu eintragen.
export default function WertpapierAuswahl({
  wert,
  onChange,
  onBlur,
  fehler,
}: {
  wert: WertpapierWert;
  onChange: (wert: WertpapierWert) => void;
  onBlur: (feld: string) => void;
  fehler: Record<string, string | undefined>;
}) {
  const id = useId();
  const [suche, setSuche] = useState("");
  const [treffer, setTreffer] = useState<Wertpapier[]>([]);
  const [suchtGerade, setSuchtGerade] = useState(false);

  // Suche mit kleiner Verzögerung (nicht bei jedem Tastendruck sofort anfragen)
  useEffect(() => {
    if (suche.trim().length < 2) {
      setTreffer([]);
      return;
    }
    let abgebrochen = false;
    const timer = setTimeout(async () => {
      setSuchtGerade(true);
      try {
        const ergebnis = await api.wertpapiereSuchen(suche);
        if (!abgebrochen) setTreffer(ergebnis);
      } catch {
        if (!abgebrochen) setTreffer([]);
      } finally {
        if (!abgebrochen) setSuchtGerade(false);
      }
    }, 250);
    return () => {
      abgebrochen = true;
      clearTimeout(timer);
    };
  }, [suche]);

  // 1. Fall: Wertpapier ist ausgewählt
  if (wert.gewaehlt) {
    return (
      <div className={styles.feld}>
        <span className={styles.label}>Wertpapier *</span>
        <div className={styles.gewaehlt}>
          <span>
            <strong>{wert.gewaehlt.name}</strong> ({wert.gewaehlt.isin})
          </span>
          <button
            type="button"
            className={styles.kleinerKnopf}
            onClick={() => onChange({ gewaehlt: null, neu: false, isin: "", name: "" })}
          >
            Ändern
          </button>
        </div>
      </div>
    );
  }

  // 2. Fall: neues Wertpapier per ISIN eintragen
  if (wert.neu) {
    return (
      <fieldset className={styles.gruppe}>
        <legend>Neues Wertpapier</legend>
        <div className={styles.feld}>
          <label htmlFor="feld-isin" className={styles.label}>
            ISIN *
          </label>
          <input
            id="feld-isin"
            value={wert.isin}
            maxLength={12}
            autoComplete="off"
            onChange={(e) => onChange({ ...wert, isin: e.target.value.toUpperCase() })}
            onBlur={() => onBlur("isin")}
            aria-invalid={Boolean(fehler.isin)}
            aria-describedby={fehler.isin ? "fehler-isin" : undefined}
          />
          {fehler.isin && (
            <span id="fehler-isin" className={styles.fehler}>
              {fehler.isin}
            </span>
          )}
        </div>
        <div className={styles.feld}>
          <label htmlFor="feld-wertpapierName" className={styles.label}>
            Name *
          </label>
          <input
            id="feld-wertpapierName"
            value={wert.name}
            maxLength={200}
            onChange={(e) => onChange({ ...wert, name: e.target.value })}
            onBlur={() => onBlur("wertpapierName")}
            aria-invalid={Boolean(fehler.wertpapierName)}
            aria-describedby={fehler.wertpapierName ? "fehler-wertpapierName" : undefined}
          />
          {fehler.wertpapierName && (
            <span id="fehler-wertpapierName" className={styles.fehler}>
              {fehler.wertpapierName}
            </span>
          )}
        </div>
        <button
          type="button"
          className={styles.kleinerKnopf}
          onClick={() => onChange({ gewaehlt: null, neu: false, isin: "", name: "" })}
        >
          Doch vorhandenes Wertpapier suchen
        </button>
      </fieldset>
    );
  }

  // 3. Fall: Suchfeld
  const listeId = `${id}-liste`;
  return (
    <div className={styles.feld}>
      <label htmlFor="feld-wertpapier" className={styles.label}>
        Wertpapier * <span className={styles.leise}>(Name oder ISIN)</span>
      </label>
      <input
        id="feld-wertpapier"
        value={suche}
        autoComplete="off"
        role="combobox"
        aria-expanded={treffer.length > 0}
        aria-controls={listeId}
        aria-invalid={Boolean(fehler.wertpapierId)}
        aria-describedby={fehler.wertpapierId ? "fehler-wertpapierId" : undefined}
        placeholder="z. B. SAP oder DE0007164600"
        onChange={(e) => setSuche(e.target.value)}
        onBlur={() => onBlur("wertpapierId")}
      />
      {fehler.wertpapierId && (
        <span id="fehler-wertpapierId" className={styles.fehler}>
          {fehler.wertpapierId}
        </span>
      )}
      {suchtGerade && <span className={styles.leise}>Suche …</span>}
      {treffer.length > 0 && (
        <ul id={listeId} className={styles.vorschlaege} role="listbox">
          {treffer.map((wp) => (
            <li key={wp.id} role="option" aria-selected={false}>
              <button
                type="button"
                onClick={() => onChange({ gewaehlt: wp, neu: false, isin: "", name: "" })}
              >
                {wp.name} <span className={styles.leise}>{wp.isin}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className={styles.kleinerKnopf}
        onClick={() => {
          // Wenn man schon eine ISIN eingetippt hat, direkt übernehmen
          const istIsin = /^[A-Za-z]{2}[A-Za-z0-9]{10}$/.test(suche.trim());
          onChange({
            gewaehlt: null,
            neu: true,
            isin: istIsin ? suche.trim().toUpperCase() : "",
            name: istIsin ? "" : suche.trim(),
          });
        }}
      >
        Nicht dabei? Neues Wertpapier per ISIN eintragen
      </button>
    </div>
  );
}
