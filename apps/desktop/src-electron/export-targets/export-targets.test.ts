import { afterEach, describe, expect, test } from "bun:test";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { mockElectronModule } from "../test-electron-mock";
import {
  buildExportCommandInvocation,
  splitCommandArgv,
} from "./command-parser";
import {
  parseExportCommandStdout,
  runExportTarget,
} from "./export-target-runner";

mockElectronModule();

const { createExportTargetsStore } = await import("./export-targets-store");

let tempDir = "";

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

const pathExists = async (candidate: string) => {
  try {
    await access(candidate);
    return true;
  } catch {
    return false;
  }
};

describe("Export Target command parser", () => {
  test("parses quoted arguments and substitutes {dir} without invoking a shell", () => {
    expect(
      splitCommandArgv("my-tool publish --label \"My Print\" '{dir}'")
    ).toEqual(["my-tool", "publish", "--label", "My Print", "{dir}"]);

    expect(
      buildExportCommandInvocation('my-tool publish "{dir}"', "/tmp/bundle-1")
    ).toEqual({
      args: ["publish", "/tmp/bundle-1"],
      executable: "my-tool",
    });

    expect(
      buildExportCommandInvocation("my-tool --dir={dir}", "/tmp/bundle-2")
    ).toEqual({
      args: ["--dir=/tmp/bundle-2"],
      executable: "my-tool",
    });

    // Appends bundleDir as final argument when {dir} is omitted
    expect(
      buildExportCommandInvocation("my-tool publish --fast", "/tmp/bundle-3")
    ).toEqual({
      args: ["publish", "--fast", "/tmp/bundle-3"],
      executable: "my-tool",
    });

    // Rejects unclosed quotes and empty commands
    expect(() => splitCommandArgv('my-tool "unclosed')).toThrow(
      "unclosed quote"
    );
    expect(() => buildExportCommandInvocation("   ", "/tmp/x")).toThrow(
      "empty"
    );
  });
});

describe("Export Target stdout parser", () => {
  test("parses JSON message + allowed url, plain text, and default fallback", () => {
    expect(
      parseExportCommandStdout(
        JSON.stringify({
          message: "Uploaded 2 designs",
          url: "https://example.com/batch/42",
        }),
        "My Library",
        2
      )
    ).toEqual({
      message: "Uploaded 2 designs",
      url: "https://example.com/batch/42",
    });

    // Strips unsafe non-http(s) URLs
    expect(
      parseExportCommandStdout(
        JSON.stringify({
          message: "Done",
          // oxlint-disable-next-line no-script-url -- testing rejection of unsafe javascript: URLs
          url: "javascript:alert(1)",
        }),
        "My Library",
        1
      )
    ).toEqual({
      message: "Done",
    });

    expect(
      parseExportCommandStdout("Published cleanly\n", "My Library", 1)
    ).toEqual({
      message: "Published cleanly",
    });

    expect(parseExportCommandStdout("   \n", "My Library", 2)).toEqual({
      message: "Sent 2 frames to My Library",
    });
  });
});

describe("Export Targets persistence store", () => {
  test("saves, updates, lists, and deletes targets cleanly", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-targets-"));
    const storePath = path.join(tempDir, "export-targets.json");
    const store = createExportTargetsStore(() => storePath);

    expect(await store.list()).toEqual([]);

    const afterAdd = await store.save({
      command: 'my-tool publish "{dir}"',
      includePng: true,
      includeSvg: true,
      name: "My Library",
    });
    expect(afterAdd).toHaveLength(1);
    const createdId = afterAdd[0].id;

    const afterEdit = await store.save({
      command: "my-tool sync",
      id: createdId,
      includePng: false,
      includeSvg: true,
      name: "Local Sync",
    });
    expect(afterEdit).toEqual([
      {
        command: "my-tool sync",
        id: createdId,
        includePng: false,
        includeSvg: true,
        name: "Local Sync",
      },
    ]);

    expect(await store.findById(createdId)).toMatchObject({
      name: "Local Sync",
    });

    const afterDelete = await store.remove(createdId);
    expect(afterDelete).toEqual([]);
  });
});

describe("Export Target bundle writer & safe runner", () => {
  test("writes exact bundle contents, substitutes {dir}, parses JSON toast, and cleans up temp dir", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-runner-"));
    const reportPath = path.join(tempDir, "received-bundle.json");
    const mockScriptPath = path.join(tempDir, "mock-exporter.mjs");

    // Mock executable script that records all bundle files + dir path and returns JSON toast
    await writeFile(
      mockScriptPath,
      `
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const reportFile = process.argv[2];
const bundleDir = process.argv[3];

const walk = (dir, prefix = "") => {
  const out = {};
  for (const entry of readdirSync(dir).sort()) {
    const full = path.join(dir, entry);
    const rel = prefix ? prefix + "/" + entry : entry;
    if (statSync(full).isDirectory()) {
      Object.assign(out, walk(full, rel));
    } else {
      out[rel] = readFileSync(full).toString("base64");
    }
  }
  return out;
};

writeFileSync(
  reportFile,
  JSON.stringify({ bundleDir, files: walk(bundleDir) }),
  "utf8"
);
process.stdout.write(
  JSON.stringify({
    message: "Synced 2 frames to My Library",
    url: "https://example.com/uploads/99",
  })
);
`,
      "utf8"
    );

    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const assetBytes = new Uint8Array([9, 8, 7, 6]);
    const fontBytes = new Uint8Array([0x4f, 0x54, 0x54, 0x4f]);
    const svgText =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"/>';

    const result = await runExportTarget({
      files: [
        { relativePath: "front-print.svg", text: svgText },
        { bytes: pngBytes, relativePath: "front-print.png" },
        { bytes: assetBytes, relativePath: "assets/deadbeef.png" },
        { bytes: fontBytes, relativePath: "fonts/cafebabe.otf" },
      ],
      frameCount: 2,
      target: {
        command: `"${process.execPath}" "${mockScriptPath}" "${reportPath}" "{dir}"`,
        id: "t1",
        includePng: true,
        includeSvg: true,
        name: "My Library",
      },
      tempBaseDir: tempDir,
    });

    expect(result).toEqual({
      exitCode: 0,
      message: "Synced 2 frames to My Library",
      ok: true,
      url: "https://example.com/uploads/99",
    });

    const recorded = JSON.parse(await readFile(reportPath, "utf8")) as {
      bundleDir: string;
      files: Record<string, string>;
    };

    expect(Object.keys(recorded.files).sort()).toEqual([
      "assets/deadbeef.png",
      "fonts/cafebabe.otf",
      "front-print.png",
      "front-print.svg",
    ]);
    expect(
      Buffer.from(recorded.files["front-print.svg"], "base64").toString("utf8")
    ).toBe(svgText);
    expect(
      new Uint8Array(Buffer.from(recorded.files["front-print.png"], "base64"))
    ).toEqual(pngBytes);
    expect(
      new Uint8Array(
        Buffer.from(recorded.files["assets/deadbeef.png"], "base64")
      )
    ).toEqual(assetBytes);
    expect(
      new Uint8Array(
        Buffer.from(recorded.files["fonts/cafebabe.otf"], "base64")
      )
    ).toEqual(fontBytes);

    // Temp bundle directory MUST be cleaned up after exit
    expect(await pathExists(recorded.bundleDir)).toBe(false);
  });

  test("appends bundleDir when {dir} is omitted, returns plain-text stdout, and does not shell-interpret arguments", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-runner-plain-"));
    const sentinelFile = path.join(tempDir, "should-not-exist");
    const mockScriptPath = path.join(tempDir, "echo-args.mjs");

    await writeFile(
      mockScriptPath,
      `
const args = process.argv.slice(2);
process.stdout.write("Exported to " + args[0] + " from " + args[1]);
`,
      "utf8"
    );

    const result = await runExportTarget({
      files: [{ relativePath: "frame.svg", text: "<svg/>" }],
      frameCount: 1,
      target: {
        // Contains shell metacharacters that would create sentinelFile if run through sh -c
        command: `"${process.execPath}" "${mockScriptPath}" "; touch ${sentinelFile}"`,
        id: "t2",
        includePng: false,
        includeSvg: true,
        name: "Plain Script",
      },
      tempBaseDir: tempDir,
    });

    expect(result.ok).toBe(true);
    expect(result.message).toContain("; touch");
    expect(await pathExists(sentinelFile)).toBe(false);
  });

  test("reports stderr on failure and still cleans up temp bundle directory", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-runner-fail-"));
    const recordedDirFile = path.join(tempDir, "failed-dir.txt");
    const mockScriptPath = path.join(tempDir, "fail-exporter.mjs");

    await writeFile(
      mockScriptPath,
      `
import { writeFileSync } from "node:fs";
writeFileSync(process.argv[2], process.argv[3], "utf8");
process.stderr.write("API key rejected");
process.exit(2);
`,
      "utf8"
    );

    const result = await runExportTarget({
      files: [{ relativePath: "frame.svg", text: "<svg/>" }],
      frameCount: 1,
      target: {
        command: `"${process.execPath}" "${mockScriptPath}" "${recordedDirFile}" "{dir}"`,
        id: "t3",
        includePng: true,
        includeSvg: true,
        name: "Remote Publisher",
      },
      tempBaseDir: tempDir,
    });

    expect(result).toEqual({
      exitCode: 2,
      message: "Remote Publisher failed: API key rejected",
      ok: false,
    });

    const failedBundleDir = (await readFile(recordedDirFile, "utf8")).trim();
    expect(await pathExists(failedBundleDir)).toBe(false);
  });
});

test("folder destinations store one design without overwriting earlier deliveries", async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "send-design-"));
  const store = createExportTargetsStore(() =>
    path.join(tempDir, "targets.json")
  );
  await store.save({
    id: "library",
    folder: tempDir,
    name: "Library",
    command: "",
    output: "design",
    includeSvg: false,
    includePng: false,
  });
  const target = (await store.list())[0];
  expect(target.output).toBe("design");
  expect(target.folder).toBe(tempDir);
  await writeFile(path.join(tempDir, "Birthday.design"), "original");
  const deliver = (relativePath: string) =>
    runExportTarget({
      target,
      frameCount: 20,
      files: [{ relativePath, bytes: new Uint8Array([7, 8, 9]) }],
    });
  expect((await deliver("Birthday.design")).ok).toBe(true);
  expect(await readFile(path.join(tempDir, "Birthday.design"), "utf8")).toBe(
    "original"
  );
  expect([
    ...(await readFile(path.join(tempDir, "Birthday (2).design"))),
  ]).toEqual([7, 8, 9]);
  expect((await deliver("../escape.design")).ok).toBe(false);
});
