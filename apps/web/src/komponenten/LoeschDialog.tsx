import { useEffect, useRef } from "react";
import styles from "./LoeschDialog.module.css";

// Sicherheitsabfrage vor dem Löschen (F-08).
// Nutzt das HTML-Element <dialog>: Fokus bleibt im Dialog, Esc schließt ihn.
export default function LoeschDialog({
  offen,
  text,
  laeuft,
  onAbbrechen,
  onLoeschen,
}: {
  offen: boolean;
  text: string;
  laeuft: boolean;
  onAbbrechen: () => void;
  onLoeschen: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // Dialog öffnen/schließen, wenn sich "offen" ändert
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (offen && !dialog.open) dialog.showModal();
    if (!offen && dialog.open) dialog.close();
  }, [offen]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="loesch-titel"
      onCancel={(e) => {
        e.preventDefault();
        onAbbrechen();
      }}
    >
      <h2 id="loesch-titel">Trade löschen?</h2>
      <p>{text}</p>
      <div className={styles.knoepfe}>
        {/* autoFocus auf "Abbrechen", damit man nicht aus Versehen löscht */}
        <button type="button" autoFocus onClick={onAbbrechen} disabled={laeuft}>
          Abbrechen
        </button>
        <button type="button" className={styles.loeschen} onClick={onLoeschen} disabled={laeuft}>
          {laeuft ? "Wird gelöscht …" : "Endgültig löschen"}
        </button>
      </div>
    </dialog>
  );
}
