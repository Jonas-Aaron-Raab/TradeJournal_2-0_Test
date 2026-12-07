import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import TradeFormular from "../komponenten/TradeFormular";

// Seite "Neuer Trade" (F-06)
export default function NeuerTradeSeite() {
  const navigate = useNavigate();

  return (
    <section>
      <h1>Neuer Trade</h1>
      <TradeFormular
        trade={null}
        onSpeichern={async (eingabe) => {
          const trade = await api.tradeAnlegen(eingabe);
          navigate(`/trades/${trade.id}`, { state: { meldung: "Trade gespeichert." } });
        }}
        onAbbrechen={() => navigate("/journal")}
      />
    </section>
  );
}
