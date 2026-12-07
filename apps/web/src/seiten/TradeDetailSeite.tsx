import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { api, ApiFehler } from "../api/client";
import type { Trade } from "../api/typen";
import { alsDatum, alsEuro, alsZahl } from "../hilfen/format";
import StatusAnzeige from "../komponenten/StatusAnzeige";
import TradeFormular from "../komponenten/TradeFormular";
import LoeschDialog from "../komponenten/LoeschDialog";
import Laden from "../komponenten/Laden";
import FehlerHinweis from "../komponenten/FehlerHinweis";
import styles from "./TradeDetailSeite.module.css";

// Detailseite eines Trades mit Bearbeiten und Löschen (F-07, F-08, F-19)
export default function TradeDetailSeite() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [trade, setTrade] = useState<Trade | null>(null);
  const [etag, setEtag] = useState<string>("");
  const [laedt, setLaedt] = useState(true);
  const [fehler, setFehler] = useState<string | null>(null);
  const [hinweis, setHinweis] = useState<string | null>(
    (location.state as { meldung?: string } | null)?.meldung ?? null,
  );
  const [bearbeiten, setBearbeiten] = useState(false);
  const [dialogOffen, setDialogOffen] = useState(false);
  const [loeschtGerade, setLoeschtGerade] = useState(false);

  const laden = useCallback(async () => {
    setLaedt(true);
    setFehler(null);
    try {
      const antwort = await api.trade(id);
      setTrade(antwort.daten);
      setEtag(antwort.etag ?? `"v${antwort.daten.version}"`);
    } catch (e) {
      if (e instanceof ApiFehler && e.status === 404) {
        setFehler("Diesen Trade gibt es nicht (mehr).");
      } else {
        setFehler("Der Trade konnte nicht geladen werden. Bitte erneut versuchen.");
      }
    } finally {
      setLaedt(false);
    }
  }, [id]);

  useEffect(() => {
    laden();
  }, [laden]);

  async function loeschen() {
    setLoeschtGerade(true);
    try {
      await api.tradeLoeschen(id);
      navigate("/journal", { state: { meldung: "Trade gelöscht." } });
    } catch {
      setLoeschtGerade(false);
      setDialogOffen(false);
      setFehler("Löschen fehlgeschlagen. Bitte erneut versuchen.");
    }
  }

  if (laedt && !trade) return <Laden />;

  if (fehler && !trade) {
    return (
      <section>
        <FehlerHinweis
          text={fehler}
          onNochmal={fehler.includes("nicht (mehr)") ? undefined : laden}
        />
        <Link to="/journal">Zurück zum Journal</Link>
      </section>
    );
  }

  if (!trade) return null;

  // Bearbeiten-Modus: gleiches Formular wie beim Anlegen, mit den Werten vorbelegt
  if (bearbeiten) {
    return (
      <section>
        <h1>Trade bearbeiten</h1>
        <TradeFormular
          trade={trade}
          onSpeichern={async (eingabe) => {
            try {
              const antwort = await api.tradeAendern(id, eingabe, etag);
              setTrade(antwort.daten);
              setEtag(antwort.etag ?? `"v${antwort.daten.version}"`);
              setBearbeiten(false);
              setHinweis(
                antwort.daten.status === "ABGESCHLOSSEN"
                  ? "Gespeichert. Der Trade ist abgeschlossen."
                  : "Änderungen gespeichert.",
              );
            } catch (e) {
              // 412: Jemand anderes (z. B. zweiter Tab) hat den Trade inzwischen geändert
              if (e instanceof ApiFehler && e.status === 412) {
                await laden();
                setBearbeiten(false);
                setHinweis(
                  "Der Trade wurde inzwischen geändert. Der aktuelle Stand wurde geladen – bitte die Änderung erneut eintragen.",
                );
                return;
              }
              throw e;
            }
          }}
          onAbbrechen={() => setBearbeiten(false)}
        />
      </section>
    );
  }

  const loeschText = `Trade ${trade.wertpapier.name} vom ${alsDatum(trade.kaufdatum)} endgültig löschen?`;

  return (
    <section>
      <p>
        <Link to="/journal">← Zurück zum Journal</Link>
      </p>
      <div className={styles.kopf}>
        <h1>{trade.wertpapier.name}</h1>
        <StatusAnzeige status={trade.status} />
      </div>
      <p className={styles.isin}>
        ISIN {trade.wertpapier.isin}
        {trade.wertpapier.symbol && ` · ${trade.wertpapier.symbol}`}
      </p>

      {hinweis && (
        <p className={styles.hinweis} role="status">
          {hinweis}
        </p>
      )}
      {fehler && <FehlerHinweis text={fehler} />}

      <div className={styles.karten}>
        <dl className={styles.karte}>
          <h2>Kauf</h2>
          <dt>Stückzahl</dt>
          <dd>{alsZahl(trade.stueckzahl)}</dd>
          <dt>Kaufdatum</dt>
          <dd>{alsDatum(trade.kaufdatum)}</dd>
          <dt>Kaufkurs</dt>
          <dd>{alsEuro(trade.kaufkurs)}</dd>
          <dt>Gebühren</dt>
          <dd>{alsEuro(trade.gebuehren)}</dd>
        </dl>

        <dl className={styles.karte}>
          <h2>Verkauf</h2>
          <dt>Verkaufsdatum</dt>
          <dd>{alsDatum(trade.verkaufsdatum)}</dd>
          <dt>Verkaufskurs</dt>
          <dd>{alsEuro(trade.verkaufskurs)}</dd>
          <dt>Ergebnis</dt>
          {/* In R1 immer "–", die Berechnung kommt in R2 */}
          <dd>{alsEuro(trade.ergebnisAbs)}</dd>
        </dl>

        <dl className={`${styles.karte} ${styles.breit}`}>
          <h2>Dokumentation</h2>
          <dt>Strategie</dt>
          <dd>{trade.strategie?.name ?? "–"}</dd>
          <dt>Handelsgrund</dt>
          <dd className={styles.text}>{trade.handelsgrund ?? "–"}</dd>
          <dt>Bemerkung</dt>
          <dd className={styles.text}>{trade.bemerkung ?? "–"}</dd>
          <dt>Schlagwörter</dt>
          <dd>
            {trade.schlagwoerter.length === 0
              ? "–"
              : trade.schlagwoerter.map((s) => (
                  <span key={s} className={styles.chip}>
                    {s}
                  </span>
                ))}
          </dd>
        </dl>
      </div>

      <div className={styles.aktionen}>
        <button type="button" className={styles.loeschen} onClick={() => setDialogOffen(true)}>
          Löschen
        </button>
        <button
          type="button"
          className={styles.bearbeiten}
          onClick={() => {
            setHinweis(null);
            setBearbeiten(true);
          }}
        >
          {trade.status === "OFFEN" ? "Bearbeiten / Abschließen" : "Bearbeiten"}
        </button>
      </div>

      <LoeschDialog
        offen={dialogOffen}
        text={loeschText}
        laeuft={loeschtGerade}
        onAbbrechen={() => setDialogOffen(false)}
        onLoeschen={loeschen}
      />
    </section>
  );
}
