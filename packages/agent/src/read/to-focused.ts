import type { Bounds, Editor } from "@punchpress/engine";
import type { NodeRecord, PunchRecord } from "@punchpress/punch-schema";
import { WorkingCopy } from "../edit/working-copy";

const SUMMARY_FIELDS = new Set([
  "name",
  "text",
  "visible",
  "locked",
  "opacity",
  "effects",
  "width",
  "height",
  "pixelWidth",
  "pixelHeight",
  "background",
  "shape",
]);
export type ReadDetail = "summary" | "full";

const ENVELOPE_KEYS = new Set([
  "typeName",
  "index",
  "meta",
  "transform",
  "type",
  "parentId",
  "id",
]);
const LOCAL_ORIGIN: Record<string, string> = {
  artboard: "top-left",
  image: "top-left",
  shape: "center",
  text: "center",
};

// tldraw `convertTldrawShapeToFocusedShape`: the record as the agent sees
// it. Fields stay the record's own; transform flattens to frame-local
// x/y/rotation/scale, and `bounds` adds the drawn box for layout.
export const toFocusedNode = (
  editor: Editor,
  copy: WorkingCopy,
  record: NodeRecord,
  readInk?: (id: string) => Bounds | null
) => {
  const frame = record.type === "artboard" ? null : copy.frameOf(record.id);
  const originX = frame && "transform" in frame ? frame.transform.x : 0;
  const originY = frame && "transform" in frame ? frame.transform.y : 0;
  const fields = Object.fromEntries(
    Object.entries(record).filter(
      ([key]) =>
        !ENVELOPE_KEYS.has(key) && (!readInk || SUMMARY_FIELDS.has(key))
    )
  );
  const transform = "transform" in record ? record.transform : null;
  const bounds = editor.getNodeWorldBounds(record.id);
  const ink = readInk?.(record.id);
  const localBox = (box: Bounds) => ({
    x: round(box.minX - originX),
    y: round(box.minY - originY),
    w: round(box.maxX - box.minX),
    h: round(box.maxY - box.minY),
  });

  return {
    id: record.id,
    type: record.type === "artboard" ? "frame" : record.type,
    parentId: record.parentId,
    frameId: frame?.id ?? null,
    ...(transform && {
      x: round(transform.x - originX),
      y: round(transform.y - originY),
      origin: LOCAL_ORIGIN[record.type] ?? "group-local",
      rotation: transform.rotation,
      ...(transform.scaleX !== 1 && { scaleX: transform.scaleX }),
      ...(transform.scaleY !== 1 && { scaleY: transform.scaleY }),
    }),
    ...fields,
    ...(bounds && { bounds: localBox(bounds) }),
    ...(ink && { inkBounds: localBox(ink) }),
  };
};

export const createReadCopy = (
  records: Readonly<Record<string, PunchRecord>>
) => new WorkingCopy(records);

const round = (value: number) => Math.round(value * 10) / 10;
