import { defineConfig } from "oxfmt";
import ultracite from "ultracite/oxfmt";

export default defineConfig({
  ...ultracite,
  ignorePatterns: [
    ...ultracite.ignorePatterns,
    "apps/desktop/build_resources",
    "apps/web/src/components/ui",
    "examples",
    "test-results",
    "playwright-report",
    "**/*.jsonc",
  ],
  overrides: [
    {
      files: ["**/*.{md,mdx}"],
      options: { proseWrap: "preserve" },
    },
  ],
  sortImports: {
    ...ultracite.sortImports,
    newlinesBetween: false,
  },
  tabWidth: 2,
});
