import type { Plugin } from "vite";

const SOURCE_MAP_COMMENT = "//# sourceMappingURL=";

// paper.js builds a source map comment inside a string. Left whole, host dev
// servers read it as the bundle's own source map and fail to parse it. Runs
// after minification, which would fold an escape back into "=".
export const splitInlineSourceMapLiterals = (): Plugin => ({
  generateBundle: (options, bundle) => {
    for (const output of Object.values(bundle)) {
      if (output.type === "chunk") {
        output.code = output.code.replaceAll(
          SOURCE_MAP_COMMENT,
          "//# sourceMappingURL\\u003d"
        );
      }
    }
  },
  name: "punchpress-split-inline-source-map-literals",
});
