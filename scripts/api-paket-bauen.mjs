// Baut das Deploy-Paket für die API (Ordner deploy/api).
//
// Warum? Bei npm-Workspaces liegen die node_modules im Wurzelordner. Azure Static Web Apps
// braucht die API aber als eigenständigen Ordner MIT node_modules und Prisma-Client.
// Deshalb:
//   1. API mit esbuild zu einer Datei bündeln (domain + db stecken mit drin)
//   2. host.json und dist/ nach deploy/api kopieren
//   3. dort nur @azure/functions + @prisma/client installieren
//   4. den fertig erzeugten Prisma-Client aus dem Wurzelordner dazukopieren
//      (die Prisma-CLI selbst kommt NICHT mit ins Paket, die wäre sonst ~300 MB groß)
//
// Aufruf: npm run api:paket
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ziel = join("deploy", "api");

// Installierte Version eines Pakets aus dem Wurzelordner lesen
function version(paket) {
  const json = JSON.parse(readFileSync(join("node_modules", paket, "package.json"), "utf8"));
  return json.version;
}

function ausfuehren(befehl, ordner = ".") {
  console.log(`> ${befehl}`);
  execSync(befehl, { stdio: "inherit", cwd: ordner });
}

// 1. API bauen
ausfuehren("npm run build -w apps/api");

// 2. Ordner frisch anlegen und Dateien kopieren
rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel, { recursive: true });
cpSync(join("apps", "api", "host.json"), join(ziel, "host.json"));
cpSync(join("apps", "api", "dist"), join(ziel, "dist"), { recursive: true });

// 3. Eigene package.json nur mit dem, was zur Laufzeit gebraucht wird.
//    Gleiche Versionen wie im Wurzelordner, damit der Prisma-Client zusammenpasst.
const paketJson = {
  name: "trade-journal-api",
  version: "1.0.0",
  private: true,
  main: "dist/index.js",
  dependencies: {
    "@azure/functions": version("@azure/functions"),
    "@prisma/client": version("@prisma/client"),
  },
};
writeFileSync(join(ziel, "package.json"), JSON.stringify(paketJson, null, 2) + "\n");
ausfuehren("npm install --omit=dev --ignore-scripts --no-audit --no-fund --workspaces=false", ziel);

// 4. Prisma-Client übernehmen: Er wird bei "npm install" im Wurzelordner erzeugt
//    (postinstall -> prisma generate) und enthält dank "binaryTargets" im Schema
//    schon die Linux-Engines für Azure. Die Windows-Engine brauchen wir in Azure nicht.
const quelle = join("node_modules", ".prisma", "client");
if (!existsSync(join(quelle, "schema.prisma"))) {
  console.error("Prisma-Client fehlt. Bitte zuerst 'npm run db:generate' ausführen.");
  process.exit(1);
}
cpSync(quelle, join(ziel, "node_modules", ".prisma", "client"), {
  recursive: true,
  filter: (datei) => !datei.includes("windows") && !datei.includes(".tmp"),
});

console.log(`\nFertig: ${ziel} kann deployt werden.`);
