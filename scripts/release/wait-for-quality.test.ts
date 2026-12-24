import { describe, expect, test } from "bun:test";
import { waitForQuality } from "./wait-for-quality.mjs";

const QUALITY_URL = "https://example.test/quality";

const waitThrough = (
  runs: ({ conclusion: string; status: string } | null)[],
  deadline = Number.POSITIVE_INFINITY
) => {
  const queue = runs.map((run) => run && { ...run, url: QUALITY_URL });

  return waitForQuality({
    commit: "abc123",
    deadline,
    pause: async () => {},
    readRun: async () => queue.shift() ?? null,
  });
};

describe("release waits for Quality", () => {
  test("continues once a missing, then running check passes", async () => {
    const run = await waitThrough([
      null,
      { conclusion: "", status: "in_progress" },
      { conclusion: "success", status: "completed" },
    ]);

    expect(run.url).toBe(QUALITY_URL);
  });

  test.each(["failure", "cancelled", "timed_out"])(
    "stops the release when Quality ends as %s",
    async (conclusion) => {
      await expect(
        waitThrough([{ conclusion, status: "completed" }])
      ).rejects.toThrow(conclusion);
    }
  );

  test("stops the release when Quality never finishes", async () => {
    await expect(waitThrough([], 0)).rejects.toThrow("did not finish");
  });
});
