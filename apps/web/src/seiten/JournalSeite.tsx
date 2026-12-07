import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api, ApiFehler } from "../api/client";
import type { Trade } from "../api/typen";
import { alsDatum, alsEuro, alsZahl } from "../hilfen/format";
import StatusAnzeige from "../komponenten/StatusAnzeige";
import Laden from "../komponenten/Laden";
import FehlerHinweis from "../komponenten/FehlerHinweis";
import styles from "./JournalSeite.module.css";

// Journal: alle eigenen Trades, neueste zuerst (F-17 in einfacher Form)
export default function JournalSeite() {
  const location = useLocation();
  const meldung = (location.state as { meldung?: string } | null)?.meldung;

  const [trades, setTrades] = useState<Trade[]>([]);
  const [gesamt, setGesamt] = useState(0);
  const [seite, setSeite] = useState(1);
  const [laedt, setLaedt] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);

  const ladeSeite = useCallback(async (nummer: number) => {
    setLaedt(true);
    setFehler(null);
    try {
      const liste = await api.trades(nummer);
      // Seite 1 ersetzt die Liste, weitere Seiten werden angehängt ("Weitere laden")
      setTrades((alt) => (nummer === 1 ? liste.eintraege : [...alt, ...liste.eintraege]));
      setGesamt(liste.gesamt);
      setSeite(nummer);
    } catch (e) {
      setFehler(
        e instanceof ApiFehler && e.status === 0
          ? e.titel
          : "Die Trades konnten nicht geladen werden. Bitte erneut versuchen.",
      );
    } finally {
      setLaedt(false);
    }
  }, []);

  useEffect(() => {
    ladeSeite(1);
  }, [ladeSeite]);

  return (
    <section>
      <div className={styles.kopf}>
        <h1>Journal</h1>
        <Link to="/trades/neu" className={styles.neuKnopf}>
          + Neuer Trade
        </Link>
      </div>

      {meldung && (
        <p className={styles.meldung} role="status">
          {meldung}
        </p>
      )}

      {fehler && <FehlerHinweis text={fehler} onNochmal={() => ladeSeite(1)} />}

      {/* Leerzustand mit nächstem Schritt */}
      {!laedt && !fehler && trades.length === 0 && (
        <div className={styles.leer}>
          <p>Noch keine Trades.</p>
          <Link to="/trades/neu">Lege deinen ersten Trade an.</Link>
        </div>
      )}

      {trades.length > 0 && (
        <>
          <p className={styles.anzahl}>
            {gesamt} {gesamt === 1 ? "Trade" : "Trades"}
          </p>
          <table className={styles.tabelle}>
            <thead>
              <tr>
                <th scope="col">Datum</th>
                <th scope="col">Wertpapier</th>
                <th scope="col">Stück</th>
                <th scope="col">Kaufkurs</th>
                <th scope="col">Verkaufskurs</th>
                <th scope="col">Status</th>
                <th scope="col">Strategie</th>
                <th scope="col">Ergebnis</th>
              </tr>
            </thead>
            <tbody>
              {trades.map((t) => (
                <tr key={t.id}>
                  {/* data-label wird auf dem Handy als Beschriftung angezeigt (Kartenansicht) */}
                  <td data-label="Datum">{alsDatum(t.bezugsdatum)}</td>
                  <td data-label="Wertpapier">
                    <Link to={`/trades/${t.id}`} className={styles.name}>
                      {t.wertpapier.name}
                    </Link>
                  </td>
                  <td data-label="Stück">{alsZahl(t.stueckzahl)}</td>
                  <td data-label="Kaufkurs">{alsEuro(t.kaufkurs)}</td>
                  <td data-label="Verkaufskurs">{alsEuro(t.verkaufskurs)}</td>
                  <td data-label="Status">
                    <StatusAnzeige status={t.status} />
                  </td>
                  <td data-label="Strategie">{t.strategie?.name ?? "–"}</td>
                  {/* In R1 gibt es noch kein Ergebnis */}
                  <td data-label="Ergebnis">{alsEuro(t.ergebnisAbs)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {trades.length < gesamt && (
            <button
              type="button"
              className={styles.mehrKnopf}
              onClick={() => ladeSeite(seite + 1)}
              disabled={laedt}
            >
              Weitere laden
            </button>
          )}
        </>
      )}

      {laedt && <Laden />}
    </section>
  );
}
