import { defineConfig } from "vitest/config";

// Vitest sucht in allen Paketen nach *.test.ts(x).
// Die Tests laufen nacheinander (fileParallelism aus), weil sich die
// Integrationstests sonst gegenseitig die Test-Datenbank leeren würden.
export default defineConfig({
  test: {
    include: ["packages/**/*.test.ts", "apps/**/*.test.ts", "apps/**/*.test.tsx"],
    exclude: ["**/node_modules/**", "tests/e2e/**"],
    setupFiles: ["./vitest.setup.ts"],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
