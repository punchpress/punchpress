import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface RatchetConfig {
  readonly noComments: Readonly<Record<string, number>>;
  readonly paperInComponents: Readonly<Record<string, number>>;
  readonly useEffectInComponents: Readonly<Record<string, number>>;
}

const defaultRatchetsPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "ratchets.json"
);

const cache = new Map<string, RatchetConfig>();

export const loadRatchets = (): RatchetConfig => {
  const targetPath =
    process.env.PUNCHPRESS_RATCHETS_PATH || defaultRatchetsPath;
  const cached = cache.get(targetPath);
  if (cached) {
    return cached;
  }

  const parsed = JSON.parse(
    readFileSync(targetPath, "utf8")
  ) as Partial<RatchetConfig>;
  const config: RatchetConfig = {
    noComments: parsed.noComments ?? {},
    paperInComponents: parsed.paperInComponents ?? {},
    useEffectInComponents: parsed.useEffectInComponents ?? {},
  };
  cache.set(targetPath, config);
  return config;
};
