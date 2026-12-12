import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  extractOpenLinksFromArgv,
  fetchOpenLinkImage,
  parseOpenLink,
  validateOpenLinkPaths,
} from "./open-links";

const REMOTE_IMAGE = "https://cdn.example.com/assets/sample.33.0.png?sig=abc";

let tempDir = "";

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { force: true, recursive: true });
    tempDir = "";
  }
});

describe("punchpress:// open links", () => {
  test("parses an https image link and names it after the file", () => {
    expect(
      parseOpenLink(`punchpress://open?url=${encodeURIComponent(REMOTE_IMAGE)}`)
    ).toEqual({
      fileName: "sample.33.0.png",
      imageUrl: REMOTE_IMAGE,
      kind: "image-url",
    });
    const named = parseOpenLink(
      `punchpress://open?url=${encodeURIComponent(REMOTE_IMAGE)}&name=Sample%20Art.png`
    );
    expect(named).toEqual({
      fileName: "Sample Art.png",
      imageUrl: REMOTE_IMAGE,
      kind: "image-url",
    });
  });

  test("parses punchpress://open?path=... for single and multiple paths", () => {
    expect(parseOpenLink("punchpress://open?path=%2Ftmp%2Fposter.svg")).toEqual(
      {
        kind: "paths",
        paths: ["/tmp/poster.svg"],
      }
    );

    expect(
      parseOpenLink(
        "punchpress://open?path=%2Ftmp%2Fa.svg&path=%2Ftmp%2Fb.png&path=%2Ftmp%2Fa.svg"
      )
    ).toEqual({
      kind: "paths",
      paths: ["/tmp/a.svg", "/tmp/b.png"],
    });

    expect(
      parseOpenLink("punchpress://open?path=%2Ftmp%2Fmy-project-folder")
    ).toEqual({
      kind: "paths",
      paths: ["/tmp/my-project-folder"],
    });
  });

  test("rejects relative paths, null bytes, other actions, non-https sources, and junk", () => {
    expect(
      parseOpenLink("punchpress://open?path=relative/file.svg")
    ).toBeNull();
    expect(parseOpenLink("punchpress://open?path=../secret.svg")).toBeNull();
    expect(parseOpenLink("punchpress://open?path=")).toBeNull();
    expect(
      parseOpenLink("punchpress://open?path=%2Ftmp%2Fbad%00file.svg")
    ).toBeNull();
    expect(parseOpenLink("punchpress://delete?url=https://x.test/a.png")).toBe(
      null
    );
    expect(
      parseOpenLink("punchpress://open?url=http://evil.test/a.png")
    ).toBeNull();
    expect(
      parseOpenLink("punchpress://open?url=file:///etc/passwd")
    ).toBeNull();
    expect(parseOpenLink("punchpress://open")).toBeNull();
    expect(parseOpenLink("not a url")).toBeNull();
    expect(
      parseOpenLink("punchpress://open?url=http://localhost:5173/a.png")
    ).not.toBeNull();
  });

  test("validates existing files and directories and rejects missing or unsupported paths", async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "punchpress-links-"));
    const svgPath = path.join(tempDir, "design.svg");
    const pngPath = path.join(tempDir, "artwork.png");
    const folderPath = path.join(tempDir, "workspace");
    const scriptPath = path.join(tempDir, "run.sh");
    const missingPath = path.join(tempDir, "does-not-exist.svg");

    await writeFile(
      svgPath,
      "<svg xmlns='http://www.w3.org/2000/svg'/>",
      "utf8"
    );
    await writeFile(pngPath, new Uint8Array([137, 80, 78, 71]));
    await mkdir(folderPath);
    await writeFile(scriptPath, "#!/bin/sh\necho hi\n", "utf8");

    expect(await validateOpenLinkPaths([svgPath, pngPath, folderPath])).toEqual(
      {
        entries: [
          { kind: "document", path: svgPath },
          { kind: "image", path: pngPath },
          { kind: "directory", path: folderPath },
        ],
        ok: true,
      }
    );

    const missingResult = await validateOpenLinkPaths([svgPath, missingPath]);
    expect(missingResult.ok).toBe(false);
    if (!missingResult.ok) {
      expect(missingResult.invalidPath).toBe(missingPath);
      expect(missingResult.error).toContain("does not exist");
    }

    const unsupportedResult = await validateOpenLinkPaths([scriptPath]);
    expect(unsupportedResult.ok).toBe(false);
    if (!unsupportedResult.ok) {
      expect(unsupportedResult.invalidPath).toBe(scriptPath);
      expect(unsupportedResult.error).toContain("Unsupported file type");
    }
  });

  test("finds links among process arguments", () => {
    expect(
      extractOpenLinksFromArgv(["/app", "--flag", "punchpress://open?url=x"])
    ).toEqual(["punchpress://open?url=x"]);
  });

  test("downloads the image and refuses non-images", async () => {
    const request = {
      fileName: "sample.33.0.png",
      imageUrl: REMOTE_IMAGE,
    };
    const png = new Uint8Array([137, 80, 78, 71]);
    const opened = await fetchOpenLinkImage(
      request,
      async () =>
        new Response(png, { headers: { "content-type": "image/png" } })
    );

    expect(opened).toMatchObject({
      fileHandle: null,
      fileName: "sample.33.0.png",
      kind: "image",
      mimeType: "image/png",
    });
    expect(new Uint8Array(opened.contents)).toEqual(png);

    await expect(
      fetchOpenLinkImage(
        { fileName: "page", imageUrl: "https://x.test/page" },
        async () =>
          new Response("<html>", { headers: { "content-type": "text/html" } })
      )
    ).rejects.toThrow("not a PNG or JPG");
  });
});
