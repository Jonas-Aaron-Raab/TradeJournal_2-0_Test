# Deployment und lokale Entwicklung – Prototyp R1

Diese Anleitung beschreibt, wie das Trade Journal lokal gestartet und auf Azure
bereitgestellt wird. Sie ergänzt die *Anleitung Prototyp R1* (Kapitel 4, 5 und 7).

> **Grundregel:** Keine Passwörter, Verbindungszeichenfolgen oder Tokens ins Repository!
> `.env` und `apps/api/local.settings.json` stehen in der `.gitignore`.

---

## 1 Lokale Entwicklung

### 1.1 Einmalig einrichten

| Was | Befehl / Hinweis |
|---|---|
| Node.js **20 LTS** | `node -v` muss `v20.x` zeigen (siehe Hinweis unten) |
| Functions Core Tools + SWA CLI | `npm i -g azure-functions-core-tools@4 @azure/static-web-apps-cli` |
| Docker Desktop | für den lokalen SQL Server |

> **Hinweis Node-Version:** Die SWA CLI verweigert den Start der Functions mit Node 22/24
> („incompatible with your current Node.js“). Mit [nvm-windows](https://github.com/coreybutler/nvm-windows)
> lässt sich Node 20 parallel installieren: `nvm install 20` und `nvm use 20`.
> Notlösung ohne Node 20: Functions selbst starten (`cd apps/api && func start`) und
> `swa start --api-devserver-url http://localhost:7071` verwenden.

```powershell
# 1. Abhängigkeiten (erzeugt auch den Prisma-Client)
npm install

# 2. Lokale Konfiguration anlegen und Passwort anpassen
copy .env.example .env
copy apps\api\local.settings.example.json apps\api\local.settings.json
#    -> In beiden Dateien dasselbe lokale Passwort verwenden

# 3. SQL Server im Docker-Container starten (liest MSSQL_SA_PASSWORD aus der .env)
docker compose up -d

# 4. Datenbank anlegen und Mustertrades einspielen
npm run db:migrate
npm run seed -- --provider github --provider-user-id demo-user-1 --anzeigename "Demo"

# 5. Test-Datenbank für die Integrationstests vorbereiten
npm run db:test:migrate
```

### 1.2 Starten

```powershell
npm run build          # Frontend (apps/web/dist) und API (apps/api/dist) bauen
swa start              # http://localhost:4280
```

- Die App **immer über Port 4280** öffnen (nicht über den Vite-Port), sonst funktioniert die Anmeldung nicht.
- `swa start` liefert das gebaute Frontend aus `apps/web/dist` aus, genau wie in Azure.
  Bei Änderungen am Frontend in einem zweiten Terminal `npm run dev:web:watch` laufen lassen,
  dann wird bei jedem Speichern neu gebaut (Seite im Browser neu laden).
- Nach Änderungen an der API: `npm run build -w apps/api` und `swa start` neu starten.
- **Anmeldung lokal:** Unter `/.auth/login/github` zeigt die SWA CLI ein Formular. Dort eine
  beliebige *User ID* eintippen (z. B. `demo-user-1` für das Seed-Konto). Mit einer zweiten ID
  lässt sich die Datentrennung testen.

### 1.3 Prüfen (Definition of Done)

```powershell
npm run lint
npm run format:check
npm run typecheck
npm test               # Unit- + Integrationstests (Integrationstests brauchen DATABASE_URL_TEST)
npm run test:e2e       # Playwright, braucht laufendes "swa start" (einmalig: npx playwright install chromium)
```

Ohne `DATABASE_URL_TEST` werden die Integrationstests übersprungen (nicht fehlgeschlagen).

---

## 2 Azure einrichten (einmalig, Cloud-Team)

Details und Screenshots: *Anleitung Prototyp R1*, Kapitel 4. Kurzfassung:

1. **Ressourcengruppe** `rg-tradejournal` (Region West Europe; falls gesperrt: Germany West Central oder Sweden Central – dann überall dieselbe).
2. **Azure SQL Database** `sqldb-tradejournal` mit „Kostenloses Angebot anwenden“, Server `sql-tradejournal-<kürzel>`,
   SQL- und Entra-Authentifizierung, Admin z. B. `tjadmin`. Bei Erreichen des Freikontingents: *pausieren*.
3. **Netzwerk:** Öffentlicher Zugriff „Ausgewählte Netzwerke“, *Azure-Diensten den Zugriff gestatten* = an,
   eigene Client-IP nur für Migration/Seed eintragen und danach wieder entfernen.
4. **App-Benutzer** im Abfrage-Editor (als `tjadmin`):
   ```sql
   CREATE USER tj_app WITH PASSWORD = '<starkes Passwort>';
   ALTER ROLE db_datareader ADD MEMBER tj_app;
   ALTER ROLE db_datawriter ADD MEMBER tj_app;
   ```
5. **Static Web App** `swa-tradejournal`, Plan *Free*, Quelle GitHub (Repo, Branch `main`),
   Build-Voreinstellung *Benutzerdefiniert*: App `apps/web`, API `apps/api`, Ausgabe `dist`.
6. **Workflow und Token anpassen** (wichtig!):
   - Der Assistent legt eine eigene Datei `.github/workflows/azure-static-web-apps-<name>.yml` an
     und ein Secret `AZURE_STATIC_WEB_APPS_API_TOKEN_<NAME>`. Diese **Workflow-Datei löschen**,
     wir verwenden `.github/workflows/ci-cd.yml`.
   - In GitHub › Settings › Secrets and variables › Actions ein Secret
     **`AZURE_STATIC_WEB_APPS_API_TOKEN`** anlegen. Wert: im Azure-Portal › Static Web App ›
     Übersicht › *Bereitstellungstoken verwalten* kopieren.
7. **Umgebungsvariablen** (Static Web App › Einstellungen › Umgebungsvariablen, Produktion *und* Vorschau):

   | Name | Wert |
   |---|---|
   | `DATABASE_URL` | `sqlserver://sql-tradejournal-<kürzel>.database.windows.net:1433;database=sqldb-tradejournal;user=tj_app;password={<Passwort>};encrypt=true;connectTimeout=60` |
   | `TZ` | `Europe/Berlin` |

   Sonderzeichen im Passwort stehen in geschweiften Klammern `{…}`. `connectTimeout=60` fängt
   das Aufwachen der pausierten Datenbank ab.

---

## 3 Erstes Deployment

1. Pull Request nach `main` mergen. Der Workflow *CI/CD* (GitHub › Actions) führt Lint, Typecheck,
   Tests, E2E-Test aus und deployt danach. Er muss grün sein.
2. Eigene IP in der SQL-Firewall freigeben.
3. **Migration manuell** mit dem Admin-Konto ausführen (PowerShell, im Repo-Wurzelordner):
   ```powershell
   $env:DATABASE_URL="sqlserver://sql-tradejournal-<kürzel>.database.windows.net:1433;database=sqldb-tradejournal;user=tjadmin;password={<Admin-Passwort>};encrypt=true;connectTimeout=60"
   npx prisma migrate deploy --schema packages/db/prisma/schema.prisma
   ```
   Die Migrationen laufen in R1 bewusst nicht in der Pipeline: Die GitHub-Runner haben
   wechselnde IP-Adressen und würden an der Firewall scheitern.
4. Auf `https://<app>.azurestaticapps.net` mit dem Demo-Konto anmelden, dann `/.auth/me` öffnen
   und `identityProvider` und `userId` notieren.
5. Mustertrades für dieses Konto einspielen (gleiches PowerShell-Fenster, Admin-Verbindung):
   ```powershell
   npm run seed -- --provider github --provider-user-id <userId>
   ```
   (bei Microsoft-Konto `--provider aad`)
6. IP-Freigabe in der Firewall wieder entfernen und das PowerShell-Fenster schließen
   (damit die Admin-URL nicht in der Umgebung bleibt).

Neue Migrationen später genauso einspielen (Schritt 2, 3 und 6).

---

## 4 Kontrolle nach dem Deployment

| Prüfung | Erwartung |
|---|---|
| `https://<app>/api/v1/health` | `{"status":"ok","datenbank":"ok"}` (beim ersten Aufruf evtl. bis zu 1 min) |
| `/journal` ohne Anmeldung | Weiterleitung auf `/login` |
| Browser-Entwicklertools › Netzwerk › Antwort-Header | `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy` vorhanden (lokal setzt die SWA CLI sie nicht) |
| zweites Konto ruft `/trades/<ID vom Demo-Konto>` auf | „Diesen Trade gibt es nicht (mehr).“, API 404 |

**Am Präsentationstag:** 15 Minuten vorher `/api/v1/health` aufrufen, damit die pausierte Datenbank aufwacht.

---

## 5 Typische Probleme

| Problem | Lösung |
|---|---|
| Deploy-Action scheitert beim Build | Frontend/API werden im Workflow selbst gebaut (`skip_app_build`/`skip_api_build`). Prüfen, ob `npm run api:paket` lokal läuft. |
| API liefert nach dem Deploy 404 | Im Workflow-Log prüfen, ob `deploy/api` mit `host.json`, `package.json` und `dist/index.js` hochgeladen wurde. |
| „Query engine not found“ / „did not initialize yet“ | Prisma-Client fehlt im Paket. `binaryTargets` im Schema enthält die Linux-Ziele; die Fehlermeldung nennt das benötigte Ziel – ggf. ergänzen und neu deployen. |
| `/.auth/login` lokal ohne Wirkung | Über `http://localhost:4280` öffnen, nicht über den Vite-Port. |
| Login-Seite lokal leer | Frontend nicht gebaut: `npm run build -w apps/web`. |
| Verbindung zur DB verweigert | Firewall: eigene IP fehlt bzw. „Azure-Diensten den Zugriff gestatten“ ist aus. |
| Kaufdatum „heute“ wird abgelehnt | Zeitzone: `TZ=Europe/Berlin` setzen (der Code rechnet zusätzlich mit Europe/Berlin). |
