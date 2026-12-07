import { Link } from "react-router-dom";

export default function NichtGefundenSeite() {
  return (
    <section>
      <h1>Seite nicht gefunden</h1>
      <p>
        Diese Seite gibt es nicht. <Link to="/journal">Zurück zum Journal</Link>
      </p>
    </section>
  );
}
