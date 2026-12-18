import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import path from "node:path";
import { DESKTOP_INVOKE_CHANNELS as channels } from "@punchpress/desktop-ipc";
import { app, safeStorage, net } from "electron";
import { handleDesktopInvoke } from "./typed-ipc.js";

const keyPattern = /^pp_[\w-]{43}$/;
const statuses = new Map([
  [401, "Check your API key in Settings → Vectorizer."],
  [413, "Use a smaller image. The upload limit is 20 MB."],
  [422, "Try fewer colors or a smaller image."],
  [429, "A trace is still running. Retry in a moment."],
  [503, "The vectorizer is starting. Retry in a moment."],
]);

const canStore = () =>
  safeStorage.isEncryptionAvailable() &&
  (process.platform !== "linux" ||
    safeStorage.getSelectedStorageBackend() !== "basic_text");

export const registerVectorizer = () => {
  const file = path.join(app.getPath("userData"), "vectorizer-key.bin");
  const jobs = new Map<string, AbortController>();
  handleDesktopInvoke(channels.vectorizerConfigured, () => existsSync(file));
  handleDesktopInvoke(channels.vectorizerSave, (_event, key) => {
    try {
      if (key === null) {
        if (existsSync(file)) unlinkSync(file);
      } else {
        if (typeof key !== "string" || !keyPattern.test(key) || !canStore())
          return false;
        const encrypted = safeStorage.encryptString(key);
        writeFileSync(file + ".tmp", encrypted, { mode: 0o600 });
        renameSync(file + ".tmp", file);
      }
      return true;
    } catch {
      return false;
    }
  });
  handleDesktopInvoke(channels.vectorizerCancel, ({ sender }, id) => {
    jobs.get(sender.id + ":" + id)?.abort();
  });
  handleDesktopInvoke(
    channels.vectorizerTrace,
    async ({ sender }, { id, png, options }) => {
      if (!(png instanceof Uint8Array) || png.length > 20 * 1024 * 1024)
        return { error: "Use an image under 20 MB." };
      let key: string;
      try {
        if (!canStore()) throw new Error("Secure storage unavailable");
        key = safeStorage.decryptString(readFileSync(file));
      } catch {
        return { error: "Save your key in Settings → Vectorizer." };
      }
      const url = new URL("https://api.punchpress.app/v1/vectorize");
      for (const field of [
        "mode",
        "detail",
        "background",
        "colors",
        "threshold",
      ] as const) {
        const value = options[field];
        if (value !== undefined) url.searchParams.set(field, String(value));
      }
      const job = sender.id + ":" + id;
      const controller = new AbortController();
      jobs.set(job, controller);
      try {
        const response = await net.fetch(url.href, {
          method: "POST",
          credentials: "omit",
          redirect: "error",
          headers: {
            "Content-Type": "image/png",
            Accept: "application/json",
            Authorization: "Bearer " + key,
          },
          body: Buffer.from(png),
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(120000),
          ]),
        });
        if (!response.ok)
          return {
            error:
              statuses.get(response.status) ??
              "Vectorization failed. Please retry.",
          };
        return { json: await response.text() };
      } catch {
        return {
          error: "Couldn’t reach the vectorizer. Check your connection.",
        };
      } finally {
        jobs.delete(job);
      }
    }
  );
};
