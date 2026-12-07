import styles from "./StatusAnzeige.module.css";

// Status als Text UND Farbe (Offen gelb, Abgeschlossen grün)
export default function StatusAnzeige({ status }: { status: "OFFEN" | "ABGESCHLOSSEN" }) {
  if (status === "ABGESCHLOSSEN") {
    return <span className={`${styles.status} ${styles.abgeschlossen}`}>Abgeschlossen</span>;
  }
  return <span className={`${styles.status} ${styles.offen}`}>Offen</span>;
}
