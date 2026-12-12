import { cp, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
// Packs mcpb/ into artifacts/punchpress.mcpb for Claude Desktop.
import { $ } from "bun";

const root = path.resolve(import.meta.dir, "..");
const staging = await mkdtemp(path.join(os.tmpdir(), "punchpress-mcpb-"));
const { version } = JSON.parse(
  await readFile(path.join(root, "package.json"), "utf8")
);
const manifest = JSON.parse(
  await readFile(path.join(root, "mcpb/manifest.json"), "utf8")
);

await cp(path.join(root, "mcpb/server"), path.join(staging, "server"), {
  recursive: true,
});
await cp(
  path.join(root, "build_resources/icon.png"),
  path.join(staging, "icon.png")
);
await writeFile(
  path.join(staging, "manifest.json"),
  JSON.stringify({ ...manifest, version }, null, 2)
);

const output = path.join(root, "artifacts/punchpress.mcpb");
await mkdir(path.dirname(output), { recursive: true });
await $`rm -f ${output} && zip -qr ${output} .`.cwd(staging);
console.log(output);
