import { describe, expect, test } from "bun:test";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { PACKAGED_FOLDER_ICON } from "./folder-icon";

const desktopRoot = path.resolve(import.meta.dir, "..");

const readPackagedResources = async () => {
  const config = Bun.YAML.parse(
    await readFile(path.join(desktopRoot, "electron-builder.yml"), "utf8")
  ) as { mac: { extraResources: { from: string; to: string }[] } };

  return config.mac.extraResources;
};

describe("folder icon", () => {
  test("the packaged app ships the icon it puts on design folders", async () => {
    const resource = (await readPackagedResources()).find(
      ({ to }) => to === PACKAGED_FOLDER_ICON
    );

    expect(resource).toBeDefined();
    const icon = await stat(path.join(desktopRoot, resource?.from ?? ""));
    expect(icon.size).toBeGreaterThan(0);
  });
});
