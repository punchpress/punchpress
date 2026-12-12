import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PunchAssetStore } from "@punchpress/engine";
import { SAFE_ID, writeAtomically } from "./rooms";

const MAX_UPLOAD_BYTES = 64 * 1024 * 1024;
// Raster image types only: anything a browser would render as a document
// (HTML, SVG) served from this origin could run script.
const IMAGE_TYPES = new Set([
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// tldraw `simple-server-example/assets.ts`: bytes on disk by id, content
// type beside them. Ids are single path segments, so no traversal.
export const createUploads = (dataDir: string) => {
  const dir = join(dataDir, "uploads");
  mkdirSync(dir, { recursive: true });

  const save = async (id: string, blob: Blob) => {
    writeAtomically(join(dir, id), new Uint8Array(await blob.arrayBuffer()));
    writeAtomically(
      join(dir, `${id}.type`),
      blob.type || "application/octet-stream"
    );
  };

  return {
    // The asset store server-side agent peers upload through.
    assetStore: (publicUrl: () => string): PunchAssetStore => ({
      upload: async (_asset, blob) => {
        const id = crypto.randomUUID();
        await save(id, blob);
        return { src: `${publicUrl()}/uploads/${id}` };
      },
    }),

    handle: async (request: Request, id: string): Promise<Response> => {
      if (!SAFE_ID.test(id)) {
        return new Response("Invalid upload id", { status: 400 });
      }

      if (request.method === "PUT") {
        const length = Number(request.headers.get("content-length"));

        if (!(length > 0)) {
          return new Response("Content-Length required", { status: 411 });
        }

        if (length > MAX_UPLOAD_BYTES) {
          return new Response("Upload too large", { status: 413 });
        }

        const type = request.headers.get("content-type") ?? "";

        if (!IMAGE_TYPES.has(type)) {
          return new Response("Unsupported upload type", { status: 415 });
        }

        const blob = await request.blob();

        if (blob.size > MAX_UPLOAD_BYTES) {
          return new Response("Upload too large", { status: 413 });
        }

        if (existsSync(join(dir, id))) {
          return new Response("Upload exists", { status: 409 });
        }

        await save(id, new Blob([blob], { type }));
        return Response.json({ ok: true });
      }

      if (request.method === "GET") {
        if (!existsSync(join(dir, id))) {
          return new Response("Not found", { status: 404 });
        }

        const type = readFileSync(join(dir, `${id}.type`), "utf8");

        return new Response(Bun.file(join(dir, id)), {
          headers: {
            "cache-control": "public, max-age=31536000, immutable",
            "content-type": IMAGE_TYPES.has(type)
              ? type
              : "application/octet-stream",
            "x-content-type-options": "nosniff",
          },
        });
      }

      return new Response("Method not allowed", { status: 405 });
    },
  };
};
