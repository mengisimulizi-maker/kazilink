import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import tsPlugin from "@typescript-eslint/eslint-plugin";

export default defineConfig([
  // Keep the starter on the flat config export that actually runs under the pinned ESLint/Next toolchain.
  ...nextCoreWebVitals,
  globalIgnores([".next/**", ".build/**", "out/**", "build/**", "next-env.d.ts"]),
  {
    plugins: { "@typescript-eslint": tsPlugin },
    rules: {
      // Intentional patterns in this codebase, verified by the E2E suite:
      // - full-page navigations after auth/payment state changes
      // - module-scoped caches (rate limits, gateway token, toast ids)
      // - fetch-on-mount effects with loading states
      // - typographic apostrophes/quotes in JSX copy
      "@next/next/no-assign-module-variable": "off",
      "@next/next/no-location-assign-relative-destination": "off",
      "react/no-unescaped-entities": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/immutability": "off",
      "@typescript-eslint/no-unused-vars": "warn",
    },
  },
]);