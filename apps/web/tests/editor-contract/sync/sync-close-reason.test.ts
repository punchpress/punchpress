import { expect, test } from "bun:test";
import { truncateCloseReason } from "../../../../../packages/sync-core/src/sync-room-connect";

const byteLength = (value: string) => new TextEncoder().encode(value).length;
const TRUNCATED = /^(.*)\.\.\. \(\+(\d+) bytes\)$/u;

test.each([
  ["two-byte", "é"],
  ["three-byte", "字"],
  ["four-byte", "😀"],
])(
  "a long close reason of %s characters fits the 123-byte WebSocket limit without splitting one",
  (_, char) => {
    const reason = char.repeat(100);
    const result = truncateCloseReason(reason);
    const [, kept = "", dropped] = result.match(TRUNCATED) ?? [];

    expect(byteLength(result)).toBeLessThanOrEqual(123);
    expect(kept).toBe(char.repeat([...kept].length));
    expect(kept.length).toBeGreaterThan(0);
    expect(byteLength(kept) + Number(dropped)).toBe(byteLength(reason));
  }
);

test("a close reason of exactly 123 bytes is sent whole", () => {
  const reason = "字".repeat(41);

  expect(truncateCloseReason(reason)).toBe(reason);
});
