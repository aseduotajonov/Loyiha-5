import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Extra build output from NEXT_DIST_DIR (e.g. a check build beside dev).
    ".next-*/**",
    "out/**",
    "build/**",
    "tmp/**",
    "public/ielts-vendor/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
