import type { PluginCreator } from "postcss";

const WOFF_SOURCE = /format\(\s*["']woff["']\s*\)/;
const WOFF2_SOURCE = /format\(\s*["']woff2["']\s*\)/;
// Data URLs contain commas, so split only before the next source.
const SOURCE_SEPARATOR = /,\s*(?=url\(|local\()/;

// Library builds inline every asset; @fontsource repeats one 75 kB woff
// fallback in each subset's @font-face, so keep only the woff2 sources.
export const dropWoffFallbacks: PluginCreator<void> = () => ({
  AtRule: {
    "font-face": (rule) => {
      rule.walkDecls("src", (decl) => {
        const sources = decl.value.split(SOURCE_SEPARATOR);

        if (!sources.some((source) => WOFF2_SOURCE.test(source))) {
          return;
        }

        decl.value = sources
          .filter((source) => !WOFF_SOURCE.test(source))
          .join(", ")
          .trim();
      });
    },
  },
  postcssPlugin: "punchpress-drop-woff-fallbacks",
});

dropWoffFallbacks.postcss = true;
