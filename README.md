# Trade-Journal-
-Trade Dokumentation mit Bild vom Aktien kurs, mit Einstiegs und ausstiegspunkt.
-Broker verbinden
-Strategie Verfaltung
-Empfohlener Kauf und Verkauf von Aktien durch Trends
-Automatische erfassung von Trades und Dokumentation
-Ziele Setzten in Bezug auf Gewinn
-Relative und Apsolute sicht auf die Zahlen
-Filter einbauen nach Monaten Tage Wochen usw. Wie bei TradeRepublik
-Kandel charts
-Compatative Trading mit seinen Freunden, wo man sich vergleichenkann
-KI einbinden um strategien zu entwicklen und Ki einbinden um Empfehlungen zu geben nach Analyse seines Portfolios 
-Nachrichten Einbinden von News 
-Einen Rechner einbauen wo man sein Alter eingibt wann man finanziell unabhängig sein will und das Wird dann berechnet mit angaben wieviel man monatlich investieren muss
-Abo modell mit einbauen und das mit paypal verbinden oder QR-Code

Projektplan:
-Budget
-Verwendete <Mittel>
-Meilensteine
-Testen mit was Projektbeschreibung mit allen Nötigen Infos
-grob Thema skiziren 
-Vorgehensmodell

Dezember und Januar zwischen schritte
10.11 Abends Fertigstellung


## Prototyp R1 – Entwicklung

Das Repository ist ein npm-Workspaces-Monorepo:

```
apps/web/          React-Frontend (Vite)
apps/api/          Azure Functions (HTTP-Endpunkte)
packages/domain/   Fachlogik + Zod-Schemas (ohne Azure)
packages/db/       Prisma-Schema, Migrationen, Seed
tests/e2e/         Playwright-Tests
docs/              Pflichtenheft, OpenAPI, Deployment-Anleitung
```

Ausführliche Anleitung (lokal + Azure): [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) ·
API-Beschreibung: [docs/openapi.yaml](docs/openapi.yaml)

### Schnellstart

Voraussetzungen: Node.js 20, Docker Desktop,
`npm i -g azure-functions-core-tools@4 @azure/static-web-apps-cli`

```powershell
npm install
copy .env.example .env
copy apps\api\local.settings.example.json apps\api\local.settings.json
docker compose up -d
npm run db:migrate
npm run seed -- --provider github --provider-user-id demo-user-1
npm run build
swa start                      # http://localhost:4280
```

### Wichtige Befehle

| Befehl | Was passiert |
|---|---|
| `npm run lint` | ESLint über das ganze Repo |
| `npm run typecheck` | TypeScript-Prüfung aller Pakete |
| `npm test` | Unit- und Integrationstests (Vitest) |
| `npm run test:e2e` | Playwright-Test des Demo-Ablaufs (braucht `swa start`) |
| `npm run build` | Frontend und API bauen |
| `npm run db:migrate` | Prisma-Migrationen lokal anwenden |
| `npm run db:test:migrate` | Test-Datenbank für die Integrationstests migrieren |
| `npm run seed -- --provider <p> --provider-user-id <id>` | 7 Mustertrades für ein Konto anlegen |
| `npm run api:paket` | Deploy-Paket der API bauen (`deploy/api`) |
| `swa start` | Frontend, API und Anmeldung lokal (http://localhost:4280) |
