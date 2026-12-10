import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { scopeCssToContainer } from "../../apps/web/build/scope-css-to-container";
import { dropWoffFallbacks } from "./build/drop-woff-fallbacks";
import { splitInlineSourceMapLiterals } from "./build/split-inline-source-map-literals";

const webSrc = path.resolve(import.meta.dirname, "../../apps/web/src");

export default defineConfig({
  build: {
    // Optional Node requires inside try/catch (paper.js reaching for acorn)
    // would otherwise reach host bundlers as unresolvable imports.
    commonjsOptions: { ignoreTryCatch: "remove" },
    copyPublicDir: false,
    lib: {
      cssFileName: "punchpress",
      entry: path.resolve(import.meta.dirname, "src/index.ts"),
      fileName: "index",
      formats: ["es"],
    },
    rollupOptions: {
      external: [/^react($|\/)/, /^react-dom($|\/)/],
    },
  },
  css: {
    postcss: {
      plugins: [scopeCssToContainer(), dropWoffFallbacks()],
    },
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  plugins: [react(), tailwindcss(), splitInlineSourceMapLiterals()],
  resolve: {
    alias: {
      "@": webSrc,
    },
  },
});
