import { useEffect, useState } from "react";
import styles from "./Laden.module.css";

// Ladeanzeige: erscheint erst nach 300 ms, damit es bei schnellen Antworten nicht flackert
export default function Laden({ text = "Wird geladen …" }: { text?: string }) {
  const [sichtbar, setSichtbar] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSichtbar(true), 300);
    return () => clearTimeout(timer);
  }, []);

  if (!sichtbar) return null;
  return (
    <p className={styles.laden} role="status" aria-live="polite">
      <span className={styles.kreis} aria-hidden="true" />
      {text}
    </p>
  );
}
