import type {
  LayerMaskDocument,
  VectorMaskDocument,
} from "@punchpress/punch-schema";
import type { Editor } from "../../editor";
import { createHeadlessPaperCompiler } from "../../headless-paper-compiler";
import { type MaskPlane, sampleBilinear } from "./mask-plane";
import { getDocumentToMask } from "./mask-space";
import { getVectorMaskPathData } from "./vector-mask";

type Point = { x: number; y: number };

export const isMaskVisibleAt = (
  editor: Editor,
  nodeId: string,
  point: Point
): boolean => {
  const node = editor.nodes.get(nodeId);
  if (!node) return false;

  const layer = "mask" in node && node.mask;
  if (layer && canHide(layer)) {
    const plane = editor.maskSurfaces.get(nodeId, layer);
    if (plane) {
      const local = getDocumentToMask(editor, node, layer)(point);
      if (!hitsLayerMask(plane, layer, local)) return false;
    } else if (!layer.outside) {
      return false;
    }
  }

  const vector = "vectorMask" in node && node.vectorMask;
  if (!vector || !canHide(vector)) return true;
  if (vector.contours.length === 0) return vector.invert;

  return hitsVectorMask(vector, getDocumentToMask(editor, node, vector)(point));
};

const canHide = (mask: LayerMaskDocument | VectorMaskDocument) =>
  mask.enabled && mask.density === 1;

const featherReach = (feather: number) => 3 * (feather / 2);

const hitsLayerMask = (
  { bounds, data }: MaskPlane,
  mask: LayerMaskDocument,
  point: Point
) => {
  const { width, height } = bounds;
  const x = point.x - bounds.x - 0.5;
  const y = point.y - bounds.y - 0.5;
  if (sampleBilinear({ data, height, width }, x, y, mask.outside) > 0) {
    return true;
  }
  if (!mask.feather) return false;

  const reach = featherReach(mask.feather);
  if (mask.outside && Math.min(x, y, width - 1 - x, height - 1 - y) < reach)
    return true;

  const first = Math.max(0, Math.ceil(y - reach));
  const last = Math.min(height - 1, Math.floor(y + reach));
  for (let row = first; row <= last; row++) {
    const radius = Math.sqrt(reach ** 2 - (row - y) ** 2);
    const start = Math.max(0, Math.ceil(x - radius));
    const end = Math.min(width - 1, Math.floor(x + radius));
    for (let col = start; col <= end; col++) {
      if (data[row * width + col]) return true;
    }
  }
  return false;
};

const compiler = createHeadlessPaperCompiler();
const vectorHits = new WeakMap<VectorMaskDocument, (point: Point) => boolean>();

const hitsVectorMask = (mask: VectorMaskDocument, point: Point) => {
  let test = vectorHits.get(mask);
  if (!test) {
    test = compiler.run((scope) => {
      scope.view.autoUpdate = false;
      const path = scope.PathItem.create(getVectorMaskPathData(mask.contours));
      path.fillRule = mask.fillRule;
      return (local: Point) => {
        if (path.contains(local) !== mask.invert) return true;
        if (!mask.feather) return false;
        const nearest = path.getNearestPoint(local);
        return Boolean(
          nearest && nearest.getDistance(local) <= featherReach(mask.feather)
        );
      };
    });
    vectorHits.set(mask, test);
  }

  return test(point);
};
