#!/usr/bin/env bun

import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { desktopReleaseNotes } from "./release-notes.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, "..", "..");
const artifactsDir = path.join(repoRoot, "apps", "desktop", "artifacts");

const main = async () => {
  const desktopPackage = await readJson("apps/desktop/package.json");
  const version = desktopPackage.version;
  const dmgName = `PunchPress-${version}-arm64.dmg`;
  const blockmapName = `${dmgName}.blockmap`;
  const zipName = `PunchPress-${version}-arm64-mac.zip`;
  const latestMacPath = path.join(artifactsDir, "latest-mac.yml");

  await assertFileHasContent(path.join(artifactsDir, dmgName), dmgName);
  await assertFileHasContent(
    path.join(artifactsDir, blockmapName),
    blockmapName
  );
  await assertFileHasContent(path.join(artifactsDir, zipName), zipName);

  const latestMac = await readFile(latestMacPath, "utf8");
  assertContains(
    latestMac,
    `version: ${version}`,
    "latest-mac.yml missing release version"
  );
  assertContains(
    latestMac,
    `path: ${zipName}`,
    "latest-mac.yml missing zip path"
  );
  assertContains(
    latestMac,
    `url: ${zipName}`,
    "latest-mac.yml missing zip url"
  );
  assertContains(latestMac, "sha512:", "latest-mac.yml missing sha512");

  const changelog = await readFile(path.join(repoRoot, "CHANGELOG.md"), "utf8");
  if (
    Bun.YAML.parse(latestMac).releaseNotes !==
    desktopReleaseNotes(changelog, version)
  ) {
    fail("latest-mac.yml release notes do not match CHANGELOG.md");
  }

  console.log("release:check-desktop-artifacts passed");
  console.log(
    `checked files: ${dmgName}, ${blockmapName}, ${zipName}, latest-mac.yml`
  );
};

await main();

async function readJson(relativePath) {
  const absolutePath = path.join(repoRoot, relativePath);
  return JSON.parse(await readFile(absolutePath, "utf8"));
}

async function assertFileHasContent(filePath, label) {
  const stats = await stat(filePath);
  if (!stats.isFile() || stats.size < 1) {
    fail(`${label} is missing or empty`);
  }
}

function assertContains(content, expected, message) {
  if (!content.includes(expected)) {
    fail(`${message}: ${expected}`);
  }
}

function fail(message) {
  console.error(`release:check-desktop-artifacts error: ${message}`);
  process.exit(1);
}
