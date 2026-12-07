import styles from "./FehlerHinweis.module.css";

// Rote Box für Fehlermeldungen (in Alltagssprache, mit Lösungsweg)
export default function FehlerHinweis({
  text,
  onNochmal,
}: {
  text: string;
  onNochmal?: () => void;
}) {
  return (
    <div className={styles.box} role="alert">
      <p>{text}</p>
      {onNochmal && (
        <button type="button" className={styles.knopf} onClick={onNochmal}>
          Erneut versuchen
        </button>
      )}
    </div>
  );
}
