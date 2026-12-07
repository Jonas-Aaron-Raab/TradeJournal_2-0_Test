import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Vite-Konfiguration fürs Frontend.
// Achtung: Zum Entwickeln die App über "swa start" öffnen (Port 4280),
// nicht direkt über den Vite-Port, sonst funktioniert die Anmeldung nicht.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    outDir: "dist",
  },
});
