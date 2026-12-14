import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import { desktopReleaseNotes } from "../../scripts/release/release-notes.mjs";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

const { version } = JSON.parse(
  readFileSync(resolve(__dirname, "package.json"), "utf8")
);
const notes = desktopReleaseNotes(
  readFileSync(resolve(__dirname, "../../CHANGELOG.md"), "utf8"),
  version
);

export default defineConfig({
  main: {
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, "src-electron/index.ts"),
        },
      },
    },
    plugins: [externalizeDepsPlugin({ exclude: ["@punchpress/desktop-ipc"] })],
  },
  preload: {
    define: { __PUNCHPRESS_RELEASE__: JSON.stringify({ version, notes }) },
    build: {
      rollupOptions: {
        input: {
          preload: resolve(__dirname, "src-electron/preload.ts"),
        },
        output: {
          // Sandboxed renderers cannot load ESM preload scripts; emit CJS.
          entryFileNames: "[name].cjs",
          format: "cjs",
        },
      },
    },
    plugins: [
      externalizeDepsPlugin({ exclude: ["@punchpress/desktop-ipc"] }),
      {
        name: "punchpress-release-notes",
        generateBundle() {
          this.emitFile({
            type: "asset",
            fileName: "release-notes.txt",
            source: notes,
          });
        },
      },
    ],
  },
  renderer: {
    cacheDir: resolve(__dirname, "node_modules/.vite-electron-renderer"),
    server: {
      host: "127.0.0.1",
      port: 5274,
      strictPort: true,
    },
    build: {
      rollupOptions: {
        input: {
          dummy: resolve(__dirname, "src-electron/renderer-dummy.js"),
        },
      },
    },
  },
});
