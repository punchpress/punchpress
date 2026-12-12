import { execFileSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

const readDevPort = () => {
  try {
    return execFileSync("dev-port", ["1"], { encoding: "utf8" }).trim();
  } catch {
    return "4183";
  }
};

const port = Number(process.env.PUNCHPRESS_EMBED_TEST_PORT ?? readDevPort());

export default defineConfig({
  testDir: "./apps/web/tests/e2e-embed",
  fullyParallel: true,
  // oxlint-disable-next-line landmines/no-flake-masking -- existing CI Playwright retry policy pending E2E stabilization
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `bun run --cwd examples/embed-host dev --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
