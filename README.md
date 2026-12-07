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

### Voraussetzungen

- Node.js 20 LTS (`node -v`)
- Azure Functions Core Tools v4 und Static Web Apps CLI:
  `npm i -g azure-functions-core-tools@4 @azure/static-web-apps-cli`

### Wichtige Befehle

| Befehl | Was passiert |
|---|---|
| `npm install` | alle Abhängigkeiten installieren |
| `npm run lint` | ESLint über das ganze Repo |
| `npm run typecheck` | TypeScript-Prüfung aller Pakete |
| `npm test` | Unit- und Integrationstests (Vitest) |
| `npm run build` | Frontend und API bauen |
| `swa start` | Frontend, API und Anmeldung lokal starten (http://localhost:4280) |
