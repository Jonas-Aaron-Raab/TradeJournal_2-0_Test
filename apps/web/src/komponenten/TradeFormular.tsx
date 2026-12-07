import { useEffect, useMemo, useState } from "react";
import {
  pruefeTradeEingabe,
  heuteInBerlin,
  eingabeZuZahlenText,
  MAX_HANDELSGRUND,
  MAX_BEMERKUNG,
  type TradeEingabe,
} from "@tj/domain";
import { api, ApiFehler } from "../api/client";
import type { Strategie, Trade } from "../api/typen";
import { alsEingabe } from "../hilfen/format";
import WertpapierAuswahl, { type WertpapierWert } from "./WertpapierAuswahl";
import SchlagwortEingabe from "./SchlagwortEingabe";
import FehlerHinweis from "./FehlerHinweis";
import styles from "./Formular.module.css";

// Alle Werte des Formulars als Text (so wie sie im Eingabefeld stehen)
type FormWerte = {
  wertpapier: WertpapierWert;
  stueckzahl: string;
  kaufdatum: string;
  kaufkurs: string;
  verkaufsdatum: string;
  verkaufskurs: string;
  gebuehren: string;
  strategieId: string;
  handelsgrund: string;
  bemerkung: string;
  schlagwoerter: string[];
};

// Startwerte: leer (neuer Trade) oder aus einem vorhandenen Trade (bearbeiten)
function startWerte(trade: Trade | null): FormWerte {
  if (!trade) {
    return {
      wertpapier: { gewaehlt: null, neu: false, isin: "", name: "" },
      stueckzahl: "",
      kaufdatum: heuteInBerlin(), // mit heute vorbelegt
      kaufkurs: "",
      verkaufsdatum: "",
      verkaufskurs: "",
      gebuehren: "0,00", // mit 0,00 vorbelegt
      strategieId: "",
      handelsgrund: "",
      bemerkung: "",
      schlagwoerter: [],
    };
  }
  return {
    wertpapier: { gewaehlt: trade.wertpapier, neu: false, isin: "", name: "" },
    stueckzahl: alsEingabe(trade.stueckzahl),
    kaufdatum: trade.kaufdatum,
    kaufkurs: alsEingabe(trade.kaufkurs),
    verkaufsdatum: trade.verkaufsdatum ?? "",
    verkaufskurs: alsEingabe(trade.verkaufskurs),
    gebuehren: alsEingabe(trade.gebuehren),
    strategieId: trade.strategieId ?? "",
    handelsgrund: trade.handelsgrund ?? "",
    bemerkung: trade.bemerkung ?? "",
    schlagwoerter: trade.schlagwoerter,
  };
}

// Formular-Werte -> Daten für die API (Zahlen mit Punkt statt Komma)
function alsEingabeFuerApi(w: FormWerte): TradeEingabe {
  return {
    wertpapierId: w.wertpapier.gewaehlt?.id ?? null,
    isin: w.wertpapier.neu ? w.wertpapier.isin : null,
    wertpapierName: w.wertpapier.neu ? w.wertpapier.name : null,
    stueckzahl: eingabeZuZahlenText(w.stueckzahl),
    kaufdatum: w.kaufdatum,
    kaufkurs: eingabeZuZahlenText(w.kaufkurs),
    verkaufsdatum: w.verkaufsdatum,
    verkaufskurs: eingabeZuZahlenText(w.verkaufskurs),
    gebuehren: eingabeZuZahlenText(w.gebuehren),
    strategieId: w.strategieId,
    handelsgrund: w.handelsgrund,
    bemerkung: w.bemerkung,
    schlagwoerter: w.schlagwoerter,
  };
}

// Formular "Neuer Trade" bzw. "Trade bearbeiten" (Wireframe Abbildung 11)
export default function TradeFormular({
  trade,
  onSpeichern,
  onAbbrechen,
}: {
  trade: Trade | null;
  onSpeichern: (eingabe: TradeEingabe) => Promise<void>;
  onAbbrechen: () => void;
}) {
  const [werte, setWerte] = useState<FormWerte>(() => startWerte(trade));
  const [beruehrt, setBeruehrt] = useState<Set<string>>(new Set());
  const [serverFehler, setServerFehler] = useState<Record<string, string>>({});
  const [allgemeinerFehler, setAllgemeinerFehler] = useState<string | null>(null);
  const [speichert, setSpeichert] = useState(false);
  const [strategien, setStrategien] = useState<Strategie[]>([]);

  // Strategien für die Auswahlliste laden
  useEffect(() => {
    api
      .strategien()
      .then(setStrategien)
      .catch(() => setStrategien([]));
  }, []);

  // Bei jeder Änderung mit denselben Regeln prüfen wie das Backend (Zod, Paket domain)
  const eingabe = useMemo(() => alsEingabeFuerApi(werte), [werte]);
  const pruefung = useMemo(() => pruefeTradeEingabe(eingabe), [eingabe]);

  // Fehler je Feld (nur der erste Fehler pro Feld wird angezeigt).
  // Angezeigt wird ein Fehler, wenn das Feld schon verlassen wurde, wenn etwas drinsteht
  // oder wenn es um das Zusammenspiel Verkaufsdatum/Verkaufskurs geht.
  const fehler: Record<string, string | undefined> = {};
  for (const f of pruefung.fehler) {
    if (fehler[f.feld]) continue;
    const wert = (eingabe as Record<string, unknown>)[f.feld];
    const hatInhalt = Array.isArray(wert) ? wert.length > 0 : Boolean(wert);
    const istVerkaufsHinweis = f.code === "VERKAUFSKURS_FEHLT" || f.code === "VERKAUFSDATUM_FEHLT";
    if (beruehrt.has(f.feld) || hatInhalt || istVerkaufsHinweis) {
      fehler[f.feld] = f.meldung;
    }
  }
  // Fehler vom Server (falls doch einer durchkommt) zusätzlich anzeigen
  for (const [feld, meldung] of Object.entries(serverFehler)) {
    if (!fehler[feld]) fehler[feld] = meldung;
  }

  function aendern<K extends keyof FormWerte>(feld: K, wert: FormWerte[K]) {
    setWerte((alt) => ({ ...alt, [feld]: wert }));
    setServerFehler({});
    setAllgemeinerFehler(null);
  }

  function verlassen(feld: string) {
    setBeruehrt((alt) => new Set(alt).add(feld));
  }

  async function absenden(e: React.FormEvent) {
    e.preventDefault();
    if (!pruefung.erfolg) return;
    setSpeichert(true);
    try {
      await onSpeichern(eingabe);
    } catch (fehler) {
      if (fehler instanceof ApiFehler && fehler.feldFehler.length > 0) {
        const neu: Record<string, string> = {};
        for (const f of fehler.feldFehler) neu[f.feld] = f.meldung;
        setServerFehler(neu);
      } else if (fehler instanceof ApiFehler) {
        setAllgemeinerFehler(fehler.titel);
      } else {
        setAllgemeinerFehler("Speichern fehlgeschlagen. Bitte erneut versuchen.");
      }
    } finally {
      setSpeichert(false);
    }
  }

  // Kleines Hilfs-Bauteil für ein normales Eingabefeld mit Label und Fehler
  function Feld(props: {
    feld: "stueckzahl" | "kaufdatum" | "kaufkurs" | "verkaufsdatum" | "verkaufskurs" | "gebuehren";
    label: string;
    typ?: "text" | "date";
    pflicht?: boolean;
    einheit?: string;
  }) {
    const fehlerText = fehler[props.feld];
    return (
      <div className={styles.feld}>
        <label htmlFor={`feld-${props.feld}`} className={styles.label}>
          {props.label}
          {props.pflicht && " *"}
          {props.einheit && <span className={styles.leise}> ({props.einheit})</span>}
        </label>
        <input
          id={`feld-${props.feld}`}
          name={props.feld}
          type={props.typ ?? "text"}
          inputMode={props.typ === "date" ? undefined : "decimal"}
          max={props.typ === "date" ? heuteInBerlin() : undefined}
          value={werte[props.feld]}
          onChange={(e) => aendern(props.feld, e.target.value)}
          onBlur={() => verlassen(props.feld)}
          aria-invalid={Boolean(fehlerText)}
          aria-describedby={fehlerText ? `fehler-${props.feld}` : undefined}
          aria-required={props.pflicht}
        />
        {fehlerText && (
          <span id={`fehler-${props.feld}`} className={styles.fehler}>
            {fehlerText}
          </span>
        )}
      </div>
    );
  }

  return (
    <form className={styles.formular} onSubmit={absenden} noValidate>
      <WertpapierAuswahl
        wert={werte.wertpapier}
        onChange={(wp) => aendern("wertpapier", wp)}
        onBlur={verlassen}
        fehler={fehler}
      />

      <fieldset className={styles.gruppe}>
        <legend>Kauf</legend>
        <div className={styles.reihe}>
          {Feld({ feld: "stueckzahl", label: "Stückzahl", pflicht: true })}
          {Feld({ feld: "kaufdatum", label: "Kaufdatum", typ: "date", pflicht: true })}
          {Feld({ feld: "kaufkurs", label: "Kaufkurs", pflicht: true, einheit: "€" })}
        </div>
      </fieldset>

      <fieldset className={styles.gruppe}>
        <legend>Verkauf (zum Abschließen beides ausfüllen)</legend>
        <div className={styles.reihe}>
          {Feld({ feld: "verkaufsdatum", label: "Verkaufsdatum", typ: "date" })}
          {Feld({ feld: "verkaufskurs", label: "Verkaufskurs", einheit: "€" })}
          {Feld({ feld: "gebuehren", label: "Gebühren", pflicht: true, einheit: "€" })}
        </div>
        <p className={styles.leise}>Ergebnis: – (die Berechnung folgt in Release R2)</p>
      </fieldset>

      <fieldset className={styles.gruppe}>
        <legend>Dokumentation</legend>
        <div className={styles.feld}>
          <label htmlFor="feld-strategieId" className={styles.label}>
            Strategie
          </label>
          <select
            id="feld-strategieId"
            value={werte.strategieId}
            onChange={(e) => aendern("strategieId", e.target.value)}
          >
            <option value="">– keine –</option>
            {strategien.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {fehler.strategieId && <span className={styles.fehler}>{fehler.strategieId}</span>}
        </div>

        <div className={styles.feld}>
          <label htmlFor="feld-handelsgrund" className={styles.label}>
            Handelsgrund{" "}
            <span className={styles.leise}>
              ({werte.handelsgrund.length}/{MAX_HANDELSGRUND})
            </span>
          </label>
          <textarea
            id="feld-handelsgrund"
            rows={2}
            value={werte.handelsgrund}
            onChange={(e) => aendern("handelsgrund", e.target.value)}
            onBlur={() => verlassen("handelsgrund")}
            aria-invalid={Boolean(fehler.handelsgrund)}
            aria-describedby={fehler.handelsgrund ? "fehler-handelsgrund" : undefined}
          />
          {fehler.handelsgrund && (
            <span id="fehler-handelsgrund" className={styles.fehler}>
              {fehler.handelsgrund}
            </span>
          )}
        </div>

        <div className={styles.feld}>
          <label htmlFor="feld-bemerkung" className={styles.label}>
            Bemerkung{" "}
            <span className={styles.leise}>
              ({werte.bemerkung.length}/{MAX_BEMERKUNG})
            </span>
          </label>
          <textarea
            id="feld-bemerkung"
            rows={4}
            value={werte.bemerkung}
            onChange={(e) => aendern("bemerkung", e.target.value)}
            onBlur={() => verlassen("bemerkung")}
            aria-invalid={Boolean(fehler.bemerkung)}
            aria-describedby={fehler.bemerkung ? "fehler-bemerkung" : undefined}
          />
          {fehler.bemerkung && (
            <span id="fehler-bemerkung" className={styles.fehler}>
              {fehler.bemerkung}
            </span>
          )}
        </div>

        <SchlagwortEingabe
          werte={werte.schlagwoerter}
          onChange={(liste) => aendern("schlagwoerter", liste)}
          fehler={fehler.schlagwoerter}
        />
      </fieldset>

      {allgemeinerFehler && <FehlerHinweis text={allgemeinerFehler} />}

      <div className={styles.aktionen}>
        <button type="button" className={styles.zweitKnopf} onClick={onAbbrechen}>
          Abbrechen
        </button>
        {/* Speichern ist gesperrt, solange ein Fehler besteht (F-11) */}
        <button
          type="submit"
          className={styles.hauptKnopf}
          disabled={!pruefung.erfolg || speichert}
        >
          {speichert ? "Wird gespeichert …" : "Speichern"}
        </button>
      </div>
      {!pruefung.erfolg && (
        <p className={styles.leise} aria-live="polite">
          Speichern ist möglich, sobald alle Pflichtfelder (*) gültig ausgefüllt sind.
        </p>
      )}
    </form>
  );
}
