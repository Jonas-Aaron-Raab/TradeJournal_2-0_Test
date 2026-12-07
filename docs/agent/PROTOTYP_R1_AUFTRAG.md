# Auftrag an den KI-Agenten: Prototyp R1 „Trade Journal“

> **So verwendest du diese Datei:** Lege sie im Repository unter `docs/agent/PROTOTYP_R1_AUFTRAG.md` ab, zusammen mit dem Pflichtenheft (`docs/Pflichtenheft_Trade_Journal.pdf`). Gib dem Agenten zu Beginn diesen Text und arbeite danach **Paket für Paket** (Abschnitt 9). Pro Paket entsteht ein eigener Branch und ein eigener Pull Request.

---

## 1 Deine Rolle

Du bist Full-Stack-Entwickler im Team „Trade Journal“ (THM, Wirtschaftsinformatik-Projekt II). Du setzt den **Prototyp R1** um. Termin ist die Zwischenpräsentation M3 am 11.12.2026. Maßgeblich ist das Pflichtenheft Version 1.0, in dieser Datei steht nur der Ausschnitt für R1. Weichen Pflichtenheft und diese Datei voneinander ab, gilt diese Datei für R1.

Arbeite in kleinen, überprüfbaren Schritten. Wenn eine Anforderung unklar ist, triff **keine** stillschweigende Annahme. Schreib sie unter „Offene Fragen“ in die PR-Beschreibung.

## 2 Ziel von R1

Ein auf Azure lauffähiger Prototyp, mit dem eine angemeldete Person Folgendes tun kann:

1. sich mit Microsoft- oder GitHub-Konto an- und abmelden (F-01 bis F-03),
2. ausschließlich die eigenen Daten sehen (F-04),
3. Trades anlegen, bearbeiten, durch Verkaufsdaten abschließen und löschen (F-06 bis F-08),
4. Strategie, Handelsgrund, Bemerkung und Schlagwörter erfassen (F-10),
5. bei jeder Eingabe die Prüfregeln aus Abschnitt 6 erleben (F-11), mit automatisch abgeleitetem Status (F-09),
6. alle eigenen Trades in einer Liste sehen, neueste zuerst (F-17 in einfacher Form).

**Demo-Ablauf für M3:** Anmelden → Trade anlegen (offen) → ungültige Eingabe zeigt Fehler → Trade abschließen → in der Liste prüfen → Trade löschen → Abmelden.

## 3 Nicht in R1 (nicht umsetzen)

Ergebnisberechnung und Dashboard (F-12 bis F-16), Filter (F-18), Kontolöschung (F-05), Import/Export, Chartbilder, alle OA- und EA-Funktionen, Blob Storage, Feature-Flags. Ausnahme: Paket 9 (optional) erst nach Freigabe durch das Team.

## 4 Technik (verbindlich, nicht austauschen)

| Bereich | Vorgabe |
|---|---|
| Sprache | TypeScript, `strict: true`, Node.js 20 LTS |
| Repository | npm-Workspaces-Monorepo, siehe Abschnitt 5 |
| Frontend | React 18 + Vite + React Router; keine UI-Bibliothek nötig, schlichtes CSS (CSS Modules) |
| Backend | Azure Functions v4, Programmiermodell v4 (`@azure/functions`), nur HTTP-Trigger, betrieben als **managed Functions in Azure Static Web Apps** |
| Datenbank | Azure SQL (SQL Server) über **Prisma ORM**; lokal SQL Server 2022 im Docker-Container |
| Validierung | **Zod**, Schemas liegen in `packages/domain` und werden von Frontend und Backend genutzt |
| Dezimalzahlen | `decimal.js` bzw. Prisma `Decimal`; niemals `number` für Kurse, Stückzahlen und Beträge |
| Tests | Vitest (Unit, Integration), Playwright (E2E) |
| Anmeldung | integrierte Authentifizierung von Static Web Apps (`/.auth/login/aad`, `/.auth/login/github`, `/.auth/logout`); **keine** eigene Benutzer- oder Passwortverwaltung |

## 5 Repository-Struktur

```
trade-journal/
├─ apps/web/                 React-Frontend (Vite)
├─ apps/api/                 Azure Functions (HTTP-Endpunkte)
├─ packages/domain/          Fachlogik + Zod-Schemas (ohne Azure-Abhängigkeit)
├─ packages/db/              Prisma-Schema, Migrationen, Seed
├─ tests/e2e/                Playwright
├─ docs/                     Pflichtenheft, openapi.yaml, DEPLOYMENT.md
├─ .github/workflows/        CI/CD
└─ staticwebapp.config.json
```

Regeln: `packages/domain` importiert nichts aus `apps/*`. Die HTTP-Funktionen sind schlank: Identität lesen, Eingabe prüfen, Service aufrufen, Antwort formen.

## 6 Fachliche Regeln für R1

### 6.1 Datenmodell (Prisma, SQL Server)

- **Benutzer**: `id` (UUID), `provider`, `providerUserId`, `anzeigename`, `erstelltAm`. Eindeutig: (`provider`, `providerUserId`). Keine E-Mail, kein Passwort.
- **Wertpapier**: `id`, `isin` (eindeutig), `symbol?`, `name`, `art` (AKTIE, ETF, FONDS, ANLEIHE, SONSTIGES). Gilt für alle Benutzer.
- **Strategie**: `id`, `benutzerId`, `name` (eindeutig je Benutzer), `einstiegsregel?`, `ausstiegsregel?`. Beim ersten Login werden fünf Standardstrategien angelegt: Breakout, Swing, Dividende, Momentum, Langfristig.
- **Schlagwort**: `id`, `benutzerId`, `name` (eindeutig je Benutzer, Groß-/Kleinschreibung egal), dazu die Verknüpfungstabelle **TradeSchlagwort**.
- **Trade**: siehe Tabelle.

| Feld | Typ | Regel |
|---|---|---|
| `stueckzahl` | Decimal(18,6) | > 0 und ≤ 1.000.000 |
| `kaufdatum` | Date | ≥ 01.01.1990 und ≤ heute (Europe/Berlin) |
| `kaufkurs` | Decimal(18,4) | > 0 und ≤ 1.000.000 |
| `verkaufsdatum` | Date? | ≥ Kaufdatum und ≤ heute; nur zusammen mit Verkaufskurs |
| `verkaufskurs` | Decimal(18,4)? | > 0; nur zusammen mit Verkaufsdatum |
| `gebuehren` | Decimal(18,2) | ≥ 0, Standard 0,00 |
| `status` | OFFEN / ABGESCHLOSSEN | **nur vom Backend gesetzt**: ABGESCHLOSSEN, wenn Verkaufsdatum und Verkaufskurs gültig gesetzt sind |
| `ergebnisAbs`, `ergebnisPct` | Decimal? | in R1 immer `null` (Berechnung folgt in R2) |
| `handelsgrund` | String? | ≤ 500 Zeichen |
| `bemerkung` | String? | ≤ 2.000 Zeichen |
| `quelle` | MANUELL | in R1 immer MANUELL |
| `version` | Int | +1 bei jeder Änderung (optimistische Sperre) |
| `benutzerId`, `wertpapierId`, `strategieId?` | UUID | Strategie beim Löschen auf `null` setzen |

Weitere Regeln:
- Höchstens 10 Schlagwörter je Trade, je ≤ 30 Zeichen, nur Buchstaben, Ziffern und Bindestrich.
- ISIN: 12 Zeichen mit gültiger Prüfziffer (ISO 6166).
- Ist nur eines der Felder Verkaufsdatum oder Verkaufskurs gesetzt, wird **nicht gespeichert**. Die Meldung lautet: „Für den Abschluss fehlt: Verkaufskurs“ bzw. „… Verkaufsdatum“.
- Fehlermeldungen auf Deutsch und je Feld, z. B. „Das Kaufdatum darf nicht in der Zukunft liegen.“

### 6.2 Sicherheit (nicht verhandelbar)

- Die Benutzer-ID stammt **ausschließlich** aus dem Header `x-ms-client-principal`, den Static Web Apps setzt. Das ist Base64-kodiertes JSON mit `identityProvider`, `userId`, `userDetails` und `userRoles`. Nie aus Body, Query oder Pfad.
- **Jede** Datenbankabfrage auf benutzerbezogene Tabellen filtert auf `benutzerId`. Für fremde oder unbekannte IDs gibt die API **404** zurück, nie 403.
- Keine Geheimnisse im Code oder Repository. Konfiguration nur über Umgebungsvariablen: `DATABASE_URL`, lokal `local.settings.json` und `.env`, beide in `.gitignore`.
- In Logs stehen keine Inhalte von Trades oder Notizen.

```ts
// apps/api/src/shared/principal.ts – Vorgabe für das Lesen der Identität
export function readPrincipal(req: HttpRequest) {
  const raw = req.headers.get("x-ms-client-principal");
  if (!raw) return null;
  const p = JSON.parse(Buffer.from(raw, "base64").toString("utf8"));
  return { provider: p.identityProvider as string, providerUserId: p.userId as string, name: p.userDetails as string };
}
```

### 6.3 REST-API für R1 (Basis `/api/v1`, JSON)

| Methode und Pfad | Zweck | Erfolg | Fehler |
|---|---|---|---|
| `GET /health` | API und DB erreichbar, ohne Anmeldung | 200 | 503 |
| `GET /me` | Profil lesen; beim ersten Aufruf Benutzer und Standardstrategien anlegen | 200 | 401 |
| `GET /trades?seite=&groesse=` | eigene Trades, sortiert nach Bezugsdatum absteigend (Verkaufs-, sonst Kaufdatum), 50 je Seite | 200 | 401 |
| `POST /trades` | Trade anlegen | 201 | 401, 422 |
| `GET /trades/{id}` | Trade lesen, Antwort mit `ETag: "v<version>"` | 200 | 401, 404 |
| `PUT /trades/{id}` | ändern oder abschließen, Header `If-Match` Pflicht | 200 | 401, 404, 412, 422 |
| `DELETE /trades/{id}` | löschen | 204 | 401, 404 |
| `GET /wertpapiere?suche=` | Suche nach Name oder ISIN, max. 10 Treffer | 200 | 401 |
| `GET /schlagwoerter?prefix=` | Vorschläge, max. 10 | 200 | 401 |
| `GET /strategien` | eigene Strategien | 200 | 401 |

- Beträge in JSON als **String** mit Punkt (`"110.00"`), Datum als `YYYY-MM-DD`, Feldnamen in camelCase.
- Fehlerformat nach RFC 9457 (`application/problem+json`) mit `errors: [{ feld, code, meldung }]`.
- Ein unbekanntes Wertpapier wird beim Anlegen eines Trades mit ISIN und Name neu erstellt, wenn die Prüfziffer stimmt.
- Lege `docs/openapi.yaml` (OpenAPI 3.1) für genau diese Endpunkte an.

### 6.4 Oberfläche für R1

Seiten: `/login`, `/journal` (Liste), `/trades/neu`, `/trades/:id` (Detail mit Bearbeiten und Löschen), Navigation mit Abmelden.
- Deutsch; Zahlen und Datum über `Intl` mit `de-DE` (1.234,56 € · 03.12.2026).
- Formular nach dem Wireframe im Pflichtenheft (Abbildung 11):
  - Fehler am Feld; „Speichern“ ist gesperrt, solange ein Fehler besteht.
  - Gebühren sind mit 0,00 vorbelegt, das Kaufdatum mit heute.
  - Wertpapiersuche und Schlagwort-Vorschläge per Autovervollständigung.
- Status als Text und Farbe (Offen gelb, Abgeschlossen grün). Ergebnis in R1 immer „–“.
- Löschen nur nach Bestätigungsdialog.
- Nutzbar ab 360 px Breite; alle Felder beschriftet, Bedienung per Tastatur möglich.

`staticwebapp.config.json`:
- `/login`, `/assets/*` und `/api/v1/health` sind anonym erreichbar, alles andere verlangt die Rolle `authenticated`.
- Bei 401 auf `/login` umleiten.
- `navigationFallback` auf `/index.html` setzen.
- `platform.apiRuntime` auf `"node:20"` setzen.
- Sicherheits-Header setzen: Content-Security-Policy, X-Content-Type-Options und Referrer-Policy.

## 7 Konventionen

- Commit-Nachrichten **auf Englisch** nach Conventional Commits, z. B. `feat(api): add trade endpoints`. Siehe `AGENTS.md`.
- Ein Paket = ein Branch (`feat/r1-<paket>`) = ein Pull Request mit Beschreibung: Was, Warum, Wie getestet, Offene Fragen.
- ESLint und Prettier; keine ungenutzten Abhängigkeiten; Lizenzen nur MIT, Apache-2.0, BSD oder ISC.
- Code-Bezeichner wie im Datenmodell (deutsch, camelCase); technische Begriffe dürfen englisch sein.

## 8 Definition of Done (für jedes Paket)

- [ ] `npm run lint`, `npm run typecheck` und `npm test` laufen fehlerfrei.
- [ ] Neue Fachlogik hat Unit-Tests; neue Endpunkte haben Integrationstests, darunter **ein Test mit fremder ID → 404**.
- [ ] Lokal mit `swa start` lauffähig (Anleitung in `docs/DEPLOYMENT.md` aktualisiert).
- [ ] Keine Geheimnisse, keine echten Personendaten, nur Mustertrades.
- [ ] PR-Beschreibung vollständig; der Mensch prüft und merged, **nicht du**.

## 9 Arbeitspakete in dieser Reihenfolge

| # | Paket | Ergebnis / Abnahme |
|---|---|---|
| 1 | Monorepo-Grundgerüst | Workspaces, TS-Konfiguration, ESLint/Prettier, Vitest; `apps/web` zeigt eine Startseite; `apps/api` liefert `GET /api/v1/health`; README mit Startbefehlen |
| 2 | Datenbank | Prisma-Schema nach 6.1, erste Migration, `docker compose` für lokalen SQL Server. Seed-Skript mit 7 anonymisierten Mustertrades. Es erhält `--provider` und `--provider-user-id` als Parameter, damit das Team die Mustertrades dem Demo-Konto zuordnen kann |
| 3 | Fachlogik | Zod-Schemas, ISIN-Prüfung, Statusableitung, Schlagwort-Normalisierung in `packages/domain`; Unit-Tests für jede Regel aus 6.1 (gültig/ungültig) |
| 4 | Identität und Profil | `readPrincipal`, zentrale Fehlerbehandlung (RFC 9457), `GET /me` mit Anlage beim ersten Aufruf; Tests ohne und mit Principal |
| 5 | Trade-API | alle Endpunkte aus 6.3 inkl. ETag/If-Match; Integrationstests gegen Test-DB inkl. 404 für fremde IDs, 412, 422 |
| 6 | Frontend-Rahmen | Routing, Login-Seite mit zwei Anmelde-Buttons, Navigation, Abmelden, API-Client, Fehler- und Ladezustände |
| 7 | Trade-Oberfläche | Liste, Formular (neu/ändern), Detail, Löschen-Dialog; Validierung im Browser mit denselben Zod-Schemas |
| 8 | CI/CD und E2E | GitHub-Actions-Workflow: Lint, Typecheck, Tests, Build, Deploy mit `Azure/static-web-apps-deploy` (Token aus Secret `AZURE_STATIC_WEB_APPS_API_TOKEN`); Playwright-Test des Demo-Ablaufs aus Abschnitt 2. **Datenbankmigrationen laufen in R1 nicht in der Pipeline**: Die GitHub-Runner haben keine feste IP, die Azure-SQL-Firewall würde sie blockieren. Beschreibe stattdessen in `docs/DEPLOYMENT.md` den manuellen Befehl `npx prisma migrate deploy` |
| 9 | *optional, nur nach Freigabe* | Ergebnisberechnung F-12 mit Referenzfällen R-01 bis R-07 aus Pflichtenheft Kapitel 13.2 |

**Hinweis zu Paket 8:** Bei npm-Workspaces scheitert der automatische Build der Deploy-Action oft. Baue Frontend und API daher in eigenen Workflow-Schritten selbst und setze in der Deploy-Action `skip_app_build: true` bzw. `skip_api_build: true`. Die API muss dabei mitsamt `node_modules` und dem Prisma-Client hochgeladen werden.

## 10 Was du nicht tun darfst

- Keine Azure-Ressourcen anlegen oder ändern, keine Zugangsdaten anfordern oder speichern. Das erledigt das Team.
- Nicht direkt auf `main` committen, nichts mergen, keine Force-Pushes.
- Keine Funktionen außerhalb von R1 einbauen, keine Technologie aus Abschnitt 4 austauschen.
- Keine Gleitkommazahlen für Geld und Kurse.
- Keine Kauf- oder Verkaufsempfehlungen, keine Anbindung echter Broker.

## 11 Erwartete Rückmeldung je Paket

1. Kurze Zusammenfassung der Änderungen (max. 10 Zeilen)
2. Liste der Dateien
3. Wie getestet (Befehle und Ergebnis)
4. Offene Fragen und getroffene Annahmen
5. Was das Team manuell tun muss, z. B. eine Umgebungsvariable in Azure setzen
