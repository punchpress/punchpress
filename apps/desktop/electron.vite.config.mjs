import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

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
    plugins: [externalizeDepsPlugin({ exclude: ["@punchpress/desktop-ipc"] })],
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
