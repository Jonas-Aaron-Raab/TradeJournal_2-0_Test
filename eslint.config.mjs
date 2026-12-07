// ESLint-Konfiguration (Flat Config) für das ganze Monorepo
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default tseslint.config(
  // Diese Ordner werden nicht geprüft
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "deploy/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "packages/db/prisma/migrations/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.node },
    },
    rules: {
      // Variablen mit _ am Anfang dürfen ungenutzt sein
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
    },
  },
  // Extra Regeln für das React-Frontend
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: {
      globals: { ...globals.browser },
    },
    plugins: { "react-hooks": reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
    },
  },
);
