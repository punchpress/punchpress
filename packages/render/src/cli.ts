#!/usr/bin/env bun
import { readFile, writeFile } from "node:fs/promises";
import { extname } from "node:path";
import { parseArgs } from "node:util";
import type { ExportRegion } from "@punchpress/engine";
import type { PunchFontFace } from "@punchpress/punch-schema";
import { loadFontDirectory, readFontFile } from "./font-directory";
import type { RenderRequest, RenderTarget } from "./render-request";
import { renderDocument } from "./renderer";

const USAGE = `Usage: punchpress render <file.punch> --out <file.png|file.svg>
  --frame <id|name>       frame to render (whole, or cropped by --region)
  --node <id|name>        render one node's drawn bounds
  --region x,y,w,h        box in document units (frame-relative with --frame)
  --format png|svg        defaults to the --out extension
  --scale <n>             pixels per document unit (default 1)
  --dpi <n>               PNG pixels per inch (default 72 × scale)
  --fonts <dir>           font files (.otf .ttf .woff) to use; repeatable
  --font <file>           one font file; repeatable`;

const main = async (argv: string[]) => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args: argv,
    options: {
      dpi: { type: "string" },
      font: { multiple: true, type: "string" },
      fonts: { multiple: true, type: "string" },
      format: { type: "string" },
      help: { short: "h", type: "boolean" },
      frame: { type: "string" },
      node: { type: "string" },
      out: { type: "string" },
      region: { type: "string" },
      scale: { type: "string" },
    },
  });
  const [command, file] = positionals;

  if (values.help || command !== "render" || !file || !values.out) {
    throw new UsageError(USAGE);
  }

  const format = values.format ?? extname(values.out).slice(1).toLowerCase();

  if (format !== "png" && format !== "svg") {
    throw new UsageError(`Unknown format "${format}". Use png or svg.`);
  }

  const request: RenderRequest = {
    document: new Uint8Array(await readFile(file)),
    dpi: values.dpi ? Number(values.dpi) : undefined,
    fontFaces: await readFontFaces(values.fonts ?? [], values.font ?? []),
    format,
    scale: values.scale ? Number(values.scale) : 1,
    target: getTarget(values),
  };
  const result = await renderDocument(request);

  await writeFile(values.out, result.bytes);
  console.log(`${values.out} ${result.width}×${result.height}`);
};

const getTarget = (values: {
  frame?: string;
  node?: string;
  region?: string;
}): RenderTarget => {
  const region = values.region ? parseRegion(values.region) : undefined;

  if (values.node) {
    if (values.frame || values.region) {
      throw new UsageError(
        "--node cannot be combined with --frame or --region."
      );
    }

    return { node: values.node };
  }

  if (values.frame) {
    return { frame: values.frame, region };
  }

  if (region) {
    return { region };
  }

  throw new UsageError("Pass --frame, --node, or --region.");
};

const parseRegion = (value: string): ExportRegion => {
  const parts = value.split(",");
  const [x, y, width, height] = parts.map((part) =>
    part.trim() === "" ? Number.NaN : Number(part)
  );

  if (
    parts.length !== 4 ||
    ![x, y, width, height].every(Number.isFinite) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new UsageError(`--region must be x,y,width,height; got "${value}".`);
  }

  return { height, width, x, y };
};

const readFontFaces = async (directories: string[], files: string[]) => {
  const faces: PunchFontFace[][] = await Promise.all([
    ...directories.map(loadFontDirectory),
    ...files.map(async (path) => [await readFontFile(path)]),
  ]);

  return faces.flat();
};

class UsageError extends Error {}

main(process.argv.slice(2)).catch((error) => {
  console.error(
    error instanceof UsageError
      ? error.message
      : `punchpress render: ${error.message}`
  );
  if ("missingFonts" in error) {
    for (const font of error.missingFonts) {
      console.error(`  missing font: ${font.family} ${font.style}`);
    }
  }
  process.exitCode = 1;
});
