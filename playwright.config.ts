import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PUNCHPRESS_TEST_PORT ?? 4173);

export default defineConfig({
  testDir: "./apps/web/tests/e2e",
  fullyParallel: true,
  // oxlint-disable-next-line landmines/no-flake-masking -- existing CI Playwright retry policy pending E2E stabilization
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
  webServer: {
    command: `bun run --cwd apps/web dev --host 127.0.0.1 --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
