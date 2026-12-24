import { deflateSync, inflateSync } from "node:zlib";

export const FAKE_KEY = `pp_${"fake".repeat(10)}key`;

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const chunk = (type: string, data: Uint8Array) => {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const frame = Buffer.alloc(body.length + 8);
  frame.writeUInt32BE(data.length, 0);
  body.copy(frame, 4);
  frame.writeUInt32BE(Bun.hash.crc32(body), body.length + 4);
  return frame;
};

const paeth = (a: number, b: number, c: number) => {
  const p = a + b - c;
  const [da, db, dc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
  if (da <= db && da <= dc) return a;
  return db <= dc ? b : c;
};

export const decodePng = (bytes: Uint8Array) => {
  const png = Buffer.from(bytes);
  if (!png.subarray(0, 8).equals(SIGNATURE)) return null;
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const channels = png[25] === 6 ? 4 : 3;
  const parts: Buffer[] = [];
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    if (png.toString("latin1", at + 4, at + 8) === "IDAT")
      parts.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const rows = Buffer.alloc(stride * height);
  const rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let i = 0; i < stride; i += 1) {
      const at = y * stride + i;
      const a = i >= channels ? rows[at - channels] : 0;
      const b = y ? rows[at - stride] : 0;
      const c = y && i >= channels ? rows[at - stride - channels] : 0;
      const guess = [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter];
      rows[at] = raw[y * (stride + 1) + 1 + i] + guess;
    }
    for (let x = 0; x < width; x += 1) {
      const from = y * stride + x * channels;
      const to = (y * width + x) * 4;
      rgba.set(rows.subarray(from, from + 3), to);
      rgba[to + 3] = channels === 4 ? rows[from + 3] : 255;
    }
  }
  return { height, rgba, width };
};

export const encodePng = (rgba: Uint8Array, width: number, height: number) => {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6], 8);
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1)
    raw.set(
      rgba.subarray(y * width * 4, (y + 1) * width * 4),
      y * (width * 4 + 1) + 1
    );
  return Buffer.concat([
    SIGNATURE,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 1 })),
    chunk("IEND", new Uint8Array()),
  ]);
};

const removeCornerColor = ({ height, rgba, width }: Picture) => {
  const [r, g, b] = rgba;
  const output = rgba.slice();
  for (let i = 0; i < output.length; i += 4) {
    const distance =
      Math.abs(output[i] - r) +
      Math.abs(output[i + 1] - g) +
      Math.abs(output[i + 2] - b);
    output[i + 3] = Math.min(output[i + 3], distance * 3);
  }
  return encodePng(output, width, height);
};

const artwork = (width: number, height: number) => {
  const box = (x: number, y: number, w: number, h: number) => [
    [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
      [x, y],
    ],
  ];
  const layers = [
    {
      color: "#1f6f5c",
      loops: box(width * 0.2, height * 0.2, width * 0.6, height * 0.6),
    },
    {
      color: "#f2c14e",
      loops: box(width * 0.35, height * 0.35, width * 0.3, height * 0.3),
    },
  ];
  const paths = layers.map(
    ({ color, loops }) =>
      `<path fill="${color}" d="${loops[0].map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("")}Z"/>`
  );
  return {
    anchors: 8,
    contours: 2,
    height,
    layers,
    palette: layers.map(({ color }) => color),
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">${paths.join("")}</svg>`,
    width,
  };
};

const FIELDS: Record<string, string[]> = {
  "/v1/analyze-image": ["body", "reference,candidate"],
  "/v1/inspect-image": ["image", "image,compare"],
};

type Picture = NonNullable<ReturnType<typeof decodePng>>;

const isOpaque = ({ rgba }: Picture) => {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 255) return false;
  return true;
};

const map = (count: number) => ({ bounds: null, count, first: null });

const analyze = ({ height, rgba, width }: Picture) => {
  let clear = 0;
  let partial = 0;
  const [xs, ys]: [number[], number[]] = [[], []];
  for (let i = 0; i < width * height; i += 1) {
    const alpha = rgba[i * 4 + 3];
    if (alpha === 0) clear += 1;
    else {
      if (alpha < 255) partial += 1;
      const [x, y] = [i % width, Math.floor(i / width)];
      xs[0] = Math.min(xs[0] ?? x, x);
      xs[1] = Math.max(xs[1] ?? x, x);
      ys[0] = Math.min(ys[0] ?? y, y);
      ys[1] = Math.max(ys[1] ?? y, y);
    }
  }
  const bounds = xs.length ? [xs[0], ys[0], xs[1] + 1, ys[1] + 1] : null;
  return {
    components: 1,
    coverage: 1 - clear / (width * height),
    holes: 0,
    maps: { isolated: map(0), partial: map(partial) },
    support: { "0": { bounds, count: width * height - clear, first: null } },
    transparentPixels: clear + partial,
  };
};

const compare = (reference: Picture, candidate: Picture) => {
  const counts = { extra: 0, lost: 0, rgb: 0 };
  for (let i = 0; i < reference.rgba.length; i += 4) {
    const change = candidate.rgba[i + 3] - reference.rgba[i + 3];
    if (change < 0) counts.lost += 1;
    else if (change > 0) counts.extra += 1;
    else if (
      [0, 1, 2].some((c) => candidate.rgba[i + c] !== reference.rgba[i + c])
    )
      counts.rgb += 1;
  }
  const { extra, lost, rgb } = counts;
  return {
    closed: 0,
    count: extra + lost + rgb,
    examined: reference.width * reference.height,
    maps: { extra: map(extra), lost: map(lost), rgb: map(rgb) },
  };
};

export interface FakeServiceOptions {
  delayMs?: number;
  onAbort?: () => void;
  onRequest?: () => void;
  inspectorPage?: string;
  status?: number;
}

export const startFakeService = (options: FakeServiceOptions = {}) => {
  const state = { ...options };
  const seen: {
    aborted: boolean;
    hasLength: boolean;
    parts: string[];
    path: string;
  }[] = [];
  const fail = (status: number, error: string) =>
    Response.json({ error }, { status });
  const server = Bun.serve({
    fetch: async (request) => {
      const path = new URL(request.url).pathname;
      const isForm = request.headers
        .get("content-type")
        ?.startsWith("multipart/form-data");
      const parts = isForm
        ? Object.fromEntries((await request.formData()).entries())
        : { body: new Blob([await request.arrayBuffer()]) };
      const call = {
        aborted: false,
        hasLength: request.headers.has("content-length"),
        parts: Object.keys(parts),
        path,
      };
      seen.push(call);
      request.signal.addEventListener("abort", () => {
        call.aborted = true;
        state.onAbort?.();
      });
      state.onRequest?.();
      if (request.headers.get("authorization") !== `Bearer ${FAKE_KEY}`)
        return fail(401, "Invalid API key");
      if (FIELDS[path] && !FIELDS[path].includes(call.parts.join(",")))
        return fail(400, "Wrong form fields");
      if (state.delayMs) await Bun.sleep(state.delayMs);
      if (state.status) return fail(state.status, "Fake failure");
      const images = await Promise.all(
        Object.values(parts).map(async (part) =>
          decodePng(new Uint8Array(await (part as Blob).arrayBuffer()))
        )
      );
      const [image] = images;
      if (!image) return fail(422, "Unreadable image");
      if (
        images.some(
          (other) =>
            other?.width !== image.width || other?.height !== image.height
        )
      )
        return fail(422, "Images must be the same size");
      const { height, width } = image;
      switch (path) {
        case "/v1/vectorize":
          return Response.json(artwork(width, height));
        case "/v1/remove-background":
          return new Response(
            isOpaque(image)
              ? removeCornerColor(image)
              : encodePng(image.rgba, width, height),
            {
              headers: { "Content-Type": "image/png" },
            }
          );
        case "/v1/analyze-image": {
          const [reference, candidate] = images as Picture[];
          const kind = candidate ? "delta" : "inspect";
          const result = candidate
            ? compare(reference, candidate)
            : analyze(reference);
          return Response.json({
            height,
            kind,
            result: { height, kind, width, ...result },
            width,
          });
        }
        case "/v1/inspect-image":
          return new Response(
            state.inspectorPage ??
              `<!doctype html><title>Fake Inspector</title><p>${width} × ${height}</p>`,
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        default:
          return fail(404, "Not found");
      }
    },
    hostname: "127.0.0.1",
    idleTimeout: 0,
    maxRequestBodySize: 64 * 1024 * 1024,
    port: 0,
  });
  return { seen, server, state, url: `http://127.0.0.1:${server.port}` };
};
