import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./komponenten/Layout";
import LoginSeite from "./seiten/LoginSeite";
import JournalSeite from "./seiten/JournalSeite";
import NeuerTradeSeite from "./seiten/NeuerTradeSeite";
import TradeDetailSeite from "./seiten/TradeDetailSeite";
import NichtGefundenSeite from "./seiten/NichtGefundenSeite";

// Alle Seiten der App.
// /login ist öffentlich, alles unter <Layout> braucht eine Anmeldung.
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginSeite />} />
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/journal" replace />} />
          <Route path="/journal" element={<JournalSeite />} />
          <Route path="/trades/neu" element={<NeuerTradeSeite />} />
          <Route path="/trades/:id" element={<TradeDetailSeite />} />
          <Route path="*" element={<NichtGefundenSeite />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
