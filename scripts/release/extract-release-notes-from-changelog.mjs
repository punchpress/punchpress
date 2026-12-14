#!/usr/bin/env node

import { extractReleaseNotes } from "./release-notes.mjs";
import { readFlagValue, readText } from "./release-utils.mjs";

const argv = process.argv.slice(2);
const version = readFlagValue(argv, "--version");

if (argv.includes("--help") || argv.includes("-h")) {
  printUsage();
  process.exit(0);
}

const main = async () => {
  const changelog = await readText("CHANGELOG.md");
  const notes = extractReleaseNotes(changelog, version);
  process.stdout.write(`${notes}\n`);
};

await main();

function printUsage() {
  console.log(
    [
      "Usage: bun run release:notes [-- --version X.Y.Z]",
      "",
      "Examples:",
      "  bun run release:notes",
      "  bun run release:notes -- --version 0.2.0",
    ].join("\n")
  );
}
