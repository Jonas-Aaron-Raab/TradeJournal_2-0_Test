import { useSearchParams } from "react-router-dom";
import styles from "./LoginSeite.module.css";

// Anmeldeseite mit zwei Buttons (Microsoft und GitHub).
// Die eigentliche Anmeldung macht Azure Static Web Apps, wir haben keine Passwörter.
export default function LoginSeite() {
  const [params] = useSearchParams();
  const fehlgeschlagen = params.has("fehler");

  // Nach der Anmeldung geht es zum Journal
  const ziel = encodeURIComponent("/journal");

  return (
    <main className={styles.seite}>
      <div className={styles.karte}>
        <h1>Trade Journal</h1>
        <p>Dokumentiere deine Trades an einem Ort. Bitte melde dich an.</p>

        {fehlgeschlagen && (
          <p className={styles.fehler} role="alert">
            Anmeldung fehlgeschlagen. Bitte erneut versuchen.
          </p>
        )}

        <a className={styles.knopf} href={`/.auth/login/aad?post_login_redirect_uri=${ziel}`}>
          Mit Microsoft anmelden
        </a>
        <a
          className={`${styles.knopf} ${styles.github}`}
          href={`/.auth/login/github?post_login_redirect_uri=${ziel}`}
        >
          Mit GitHub anmelden
        </a>

        <p className={styles.hinweis}>
          Prototyp R1 · THM Projekt II · Es werden keine Passwörter gespeichert.
        </p>
      </div>
    </main>
  );
}
