// Typen für die Antworten der API (siehe docs/openapi.yaml)

export type Profil = {
  id: string;
  anzeigename: string;
  provider: string;
  erstelltAm: string;
};

export type Wertpapier = {
  id: string;
  isin: string;
  symbol: string | null;
  name: string;
  art: string;
};

export type Strategie = {
  id: string;
  name: string;
  einstiegsregel: string | null;
  ausstiegsregel: string | null;
};

export type Schlagwort = {
  id: string;
  name: string;
};

export type Trade = {
  id: string;
  wertpapierId: string;
  wertpapier: Wertpapier;
  stueckzahl: string;
  kaufdatum: string;
  kaufkurs: string;
  verkaufsdatum: string | null;
  verkaufskurs: string | null;
  gebuehren: string;
  status: "OFFEN" | "ABGESCHLOSSEN";
  ergebnisAbs: string | null;
  ergebnisPct: string | null;
  bezugsdatum: string;
  strategieId: string | null;
  strategie: { id: string; name: string } | null;
  handelsgrund: string | null;
  bemerkung: string | null;
  schlagwoerter: string[];
  quelle: string;
  version: number;
  erstelltAm: string;
  geaendertAm: string;
};

export type TradeListe = {
  eintraege: Trade[];
  seite: number;
  groesse: number;
  gesamt: number;
};
