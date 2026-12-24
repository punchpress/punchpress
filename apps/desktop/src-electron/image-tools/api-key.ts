import {
  existsSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { app, safeStorage } from "electron";

const keyPattern = /^pp_[\w-]{43}$/;

// WARNING: On Linux, safeStorage can report encryption while using basic_text, which is not encrypted. Don't store the key then (2026-12).
const canStore = () =>
  safeStorage.isEncryptionAvailable() &&
  (process.platform !== "linux" ||
    safeStorage.getSelectedStorageBackend() !== "basic_text");

// WARNING: Keep this file name. Keys saved before the other image tools existed live here (2026-12).
const keyFile = () => path.join(app.getPath("userData"), "vectorizer-key.bin");

export const hasApiKey = () => existsSync(keyFile());

export const readApiKey = () => {
  try {
    return canStore()
      ? safeStorage.decryptString(readFileSync(keyFile()))
      : null;
  } catch {
    return null;
  }
};

export const saveApiKey = (key: string | null) => {
  const file = keyFile();
  try {
    if (key === null) {
      if (existsSync(file)) unlinkSync(file);
      return true;
    }
    if (typeof key !== "string" || !keyPattern.test(key) || !canStore())
      return false;
    writeFileSync(`${file}.tmp`, safeStorage.encryptString(key), {
      mode: 0o600,
    });
    renameSync(`${file}.tmp`, file);
    return true;
  } catch {
    return false;
  }
};
