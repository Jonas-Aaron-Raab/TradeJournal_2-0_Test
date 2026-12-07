// Einstiegspunkt der Azure Functions App.
// Jede Datei in ./functions registriert ihre Endpunkte mit app.http(...).
// Hier werden einfach alle Dateien einmal importiert, damit esbuild sie mit einpackt.
import "./functions/health";
import "./functions/me";
import "./functions/trades";
import "./functions/trade";
import "./functions/nachschlagen";
