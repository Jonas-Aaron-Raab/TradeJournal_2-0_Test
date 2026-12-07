import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { api, ApiFehler, istAngemeldet } from "../api/client";
import type { Profil } from "../api/typen";
import Laden from "./Laden";
import FehlerHinweis from "./FehlerHinweis";
import styles from "./Layout.module.css";

// Rahmen für alle geschützten Seiten: Navigation oben, Inhalt darunter.
// Prüft beim Laden, ob jemand angemeldet ist. Sonst -> /login
export default function Layout() {
  const navigate = useNavigate();
  const [profil, setProfil] = useState<Profil | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);

  const ladeProfil = useCallback(async () => {
    setFehler(null);
    if (!(await istAngemeldet())) {
      navigate("/login", { replace: true });
      return;
    }
    try {
      // Beim ersten Aufruf legt die API den Benutzer an
      setProfil(await api.profil());
    } catch (e) {
      if (e instanceof ApiFehler && e.status === 401) {
        navigate("/login", { replace: true });
      } else {
        setFehler(
          "Das Profil konnte nicht geladen werden. Die Datenbank wacht evtl. gerade auf – bitte in ein paar Sekunden erneut versuchen.",
        );
      }
    }
  }, [navigate]);

  useEffect(() => {
    ladeProfil();
  }, [ladeProfil]);

  return (
    <>
      <header className={styles.kopf}>
        <nav className={styles.nav} aria-label="Hauptnavigation">
          <span className={styles.logo}>Trade Journal</span>
          <NavLink
            to="/journal"
            className={({ isActive }) => (isActive ? styles.aktiv : styles.link)}
          >
            Journal
          </NavLink>
          <NavLink
            to="/trades/neu"
            className={({ isActive }) => (isActive ? styles.aktiv : styles.link)}
          >
            Neuer Trade
          </NavLink>
          <span className={styles.abstand} />
          {profil && <span className={styles.name}>{profil.anzeigename}</span>}
          {/* Abmelden läuft über Static Web Apps, danach zurück zur Login-Seite */}
          <a className={styles.abmelden} href="/.auth/logout?post_logout_redirect_uri=/login">
            Abmelden
          </a>
        </nav>
      </header>
      <main className={styles.inhalt}>
        {fehler && <FehlerHinweis text={fehler} onNochmal={ladeProfil} />}
        {!fehler && !profil && <Laden />}
        {profil && <Outlet />}
      </main>
    </>
  );
}
