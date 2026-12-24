import { afterAll, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { DesktopImageToolRequest } from "@punchpress/desktop-ipc";
import type { WebContents } from "electron";
import {
  encodePng,
  FAKE_KEY,
  startFakeService,
} from "../../tests/image-tools/fake-service";
import { mockElectronModule } from "../test-electron-mock";

const userData = mkdtempSync(path.join(tmpdir(), "punchpress-image-tools-"));
const service = startFakeService();
const hosts: string[] = [];

mockElectronModule({
  app: { getPath: () => userData },
  net: {
    fetch: (url: string, init: RequestInit) => {
      const { host, pathname, search } = new URL(url);
      hosts.push(host);
      return fetch(service.url + pathname + search, init);
    },
  },
  safeStorage: {
    decryptString: (bytes: Buffer) => bytes.toString().replace("sealed:", ""),
    encryptString: (text: string) => Buffer.from(`sealed:${text}`),
    getSelectedStorageBackend: () => "keychain",
    isEncryptionAvailable: () => true,
  },
});

const { runImageTool } = await import("./image-tools");
const { hasApiKey, saveApiKey } = await import("./api-key");
const { buildToolRequest } = await import("./image-tool-request");

const png = encodePng(new Uint8Array(4 * 6).fill(200), 3, 2);
const run = (request: DesktopImageToolRequest, signal?: AbortSignal) =>
  runImageTool(
    request,
    signal ?? new AbortController().signal,
    {} as WebContents
  );

beforeEach(() => {
  service.seen.length = 0;
  service.state.status = undefined;
  service.state.delayMs = undefined;
  writeFileSync(
    path.join(userData, "vectorizer-key.bin"),
    `sealed:${FAKE_KEY}`
  );
});

afterAll(() => service.server.stop(true));

test("a key saved for the vectorizer works for every tool", async () => {
  expect(hasApiKey()).toBe(true);
  expect(await run({ options: {}, png, tool: "vectorize" })).toHaveProperty(
    "json"
  );
  const cutout = await run({ png, tool: "remove-background" });
  expect("png" in cutout && cutout.png.length).toBeGreaterThan(8);
  const alone = await run({ png, tool: "analyze" });
  expect("json" in alone && JSON.parse(alone.json)).toMatchObject({
    height: 2,
    kind: "inspect",
    width: 3,
  });
  const pair = await run({ original: png, png, tool: "analyze" });
  expect("json" in pair && JSON.parse(pair.json).kind).toBe("delta");
  expect(service.seen.map(({ parts, path: url }) => [url, ...parts])).toEqual([
    ["/v1/vectorize", "body"],
    ["/v1/remove-background", "body"],
    ["/v1/analyze-image", "body"],
    ["/v1/analyze-image", "reference", "candidate"],
  ]);
  expect(new Set(hosts)).toEqual(new Set(["api.punchpress.app"]));
});

test("the Inspector gets the original first and the cutout second", async () => {
  const original = encodePng(new Uint8Array(4 * 6).fill(255), 3, 2);
  const upload = buildToolRequest({ original, png, tool: "inspect" });
  const body = "body" in upload ? (upload.body as FormData) : new FormData();
  const parts = [...body.entries()] as unknown as [string, File][];
  expect(parts.map(([field, file]) => [field, file.name])).toEqual([
    ["image", "Original.png"],
    ["compare", "Cutout.png"],
  ]);
  expect(await parts[0][1].bytes()).toEqual(new Uint8Array(original));
});

test("nothing is uploaded without a key or with an oversized image", async () => {
  saveApiKey(null);
  expect(await run({ png, tool: "remove-background" })).toEqual({
    error: "Save your key in Settings → Image tools.",
  });
  expect(saveApiKey("pp_short")).toBe(false);
  expect(saveApiKey(FAKE_KEY)).toBe(true);
  const half = new Uint8Array(11 * 1024 * 1024);
  expect(await run({ original: half, png: half, tool: "analyze" })).toEqual({
    error: "Use an image under 20 MB.",
  });
  expect(service.seen).toEqual([]);
});

test("a refused request explains what to do and a cancel stops the upload", async () => {
  for (const [status, message] of [
    [401, "Check your API key"],
    [404, "isn’t available yet"],
    [422, "No clear subject"],
    [429, "still being processed"],
    [503, "is starting"],
    [500, "Please retry"],
  ] as const) {
    service.state.status = status;
    const reply = await run({ png, tool: "remove-background" });
    expect("error" in reply && reply.error).toContain(message);
  }
  service.state.status = undefined;
  service.state.delayMs = 5000;
  const received = Promise.withResolvers<void>();
  const stopped = Promise.withResolvers<void>();
  service.state.onRequest = received.resolve;
  service.state.onAbort = stopped.resolve;
  const controller = new AbortController();
  const pending = run({ png, tool: "remove-background" }, controller.signal);
  await received.promise;
  controller.abort();
  expect(await pending).toEqual({ error: "Canceled." });
  await stopped.promise;
});
