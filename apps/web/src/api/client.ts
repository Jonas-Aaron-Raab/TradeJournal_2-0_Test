// Kleiner API-Client: alle Aufrufe an /api/v1 laufen hier durch.
import type { FeldFehler, TradeEingabe } from "@tj/domain";
import type { Profil, Strategie, Schlagwort, Trade, TradeListe, Wertpapier } from "./typen";

const BASIS = "/api/v1";

// Fehler der API (Problem Details nach RFC 9457)
export class ApiFehler extends Error {
  constructor(
    public status: number,
    public titel: string,
    public feldFehler: FeldFehler[] = [],
  ) {
    super(titel);
  }
}

type Antwort<T> = { daten: T; etag: string | null };

async function anfrage<T>(
  pfad: string,
  optionen: { method?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<Antwort<T>> {
  let res: Response;
  try {
    res = await fetch(BASIS + pfad, {
      method: optionen.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(optionen.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...optionen.headers,
      },
      body: optionen.body !== undefined ? JSON.stringify(optionen.body) : undefined,
      credentials: "same-origin",
    });
  } catch {
    throw new ApiFehler(0, "Keine Verbindung zum Server. Bitte Internetverbindung prüfen.");
  }

  // Static Web Apps leitet bei fehlender Anmeldung auf /login um.
  // fetch folgt der Umleitung und bekommt dann HTML statt JSON -> wie 401 behandeln.
  const typ = res.headers.get("content-type") ?? "";
  if (res.redirected && !typ.includes("json")) {
    throw new ApiFehler(401, "Nicht angemeldet");
  }

  if (res.status === 204) {
    return { daten: undefined as T, etag: null };
  }

  let json: unknown = null;
  if (typ.includes("json")) {
    json = await res.json();
  }

  if (!res.ok) {
    const problem = (json ?? {}) as { title?: string; errors?: FeldFehler[] };
    throw new ApiFehler(
      res.status,
      problem.title ?? `Fehler ${res.status}. Bitte später erneut versuchen.`,
      problem.errors ?? [],
    );
  }

  return { daten: json as T, etag: res.headers.get("ETag") };
}

// ------------------------------------------------------------------
// Die einzelnen Endpunkte
// ------------------------------------------------------------------

export const api = {
  profil: () => anfrage<Profil>("/me").then((a) => a.daten),

  trades: (seite = 1) => anfrage<TradeListe>(`/trades?seite=${seite}`).then((a) => a.daten),

  trade: (id: string) => anfrage<Trade>(`/trades/${encodeURIComponent(id)}`),

  tradeAnlegen: (eingabe: TradeEingabe) =>
    anfrage<Trade>("/trades", { method: "POST", body: eingabe }).then((a) => a.daten),

  tradeAendern: (id: string, eingabe: TradeEingabe, etag: string) =>
    anfrage<Trade>(`/trades/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: eingabe,
      headers: { "If-Match": etag },
    }),

  tradeLoeschen: (id: string) =>
    anfrage<void>(`/trades/${encodeURIComponent(id)}`, { method: "DELETE" }),

  wertpapiereSuchen: (suche: string) =>
    anfrage<Wertpapier[]>(`/wertpapiere?suche=${encodeURIComponent(suche)}`).then((a) => a.daten),

  schlagwortVorschlaege: (prefix: string) =>
    anfrage<Schlagwort[]>(`/schlagwoerter?prefix=${encodeURIComponent(prefix)}`).then(
      (a) => a.daten,
    ),

  strategien: () => anfrage<Strategie[]>("/strategien").then((a) => a.daten),
};

// Fragt bei Static Web Apps nach, ob jemand angemeldet ist (/.auth/me)
export async function istAngemeldet(): Promise<boolean> {
  try {
    const res = await fetch("/.auth/me", { credentials: "same-origin" });
    if (!res.ok) return false;
    const json = (await res.json()) as { clientPrincipal: unknown };
    return json.clientPrincipal !== null;
  } catch {
    return false;
  }
}
