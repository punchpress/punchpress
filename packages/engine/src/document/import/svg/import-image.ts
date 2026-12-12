import { createId } from "../../../nodes/text/model";
import { decodeDataUri, type SniffedImage, sniffImage } from "./image-bytes";
import {
  getElementName,
  type ImportScope,
  type ImportSession,
  isHidden,
} from "./import-session";
import { applyMatrix, decompose, isSingular } from "./svg-matrix";
import { parseLength, placeNode, roundValue } from "./svg-values";
import { fitBox } from "./svg-viewport";

interface Rect {
  height: number;
  width: number;
  x: number;
  y: number;
}

const FIT_EPSILON = 1e-6;
const MAX_REPORTED_HREF = 120;
const DATA_URI = /^data:/i;

// A base64 PNG or JPEG `<image>` becomes an image node over a content-hashed
// asset. External hrefs are reported, never fetched.
export const importImage = (
  session: ImportSession,
  element: Element,
  scope: ImportScope
) => {
  const href =
    element.getAttribute("href") || element.getAttribute("xlink:href") || "";

  if (!DATA_URI.test(href)) {
    if (href) {
      session.report.add({
        href: href.slice(0, MAX_REPORTED_HREF),
        kind: "external-image",
        path: scope.path,
      });
    }
    return;
  }

  const decoded = decodeDataUri(href);
  const image: SniffedImage = decoded?.bytes
    ? sniffImage(decoded.bytes, decoded.declared)
    : { format: decoded?.declared ?? "unknown", kind: "unsupported" };

  if (image.kind === "unsupported" || !decoded?.bytes) {
    session.report.count({
      format: image.kind === "unsupported" ? image.format : "unknown",
      kind: "unsupported-image",
      path: scope.path,
    });
    return;
  }

  const viewport: Rect = {
    height:
      parseLength(element.getAttribute("height"), {
        percentOf: scope.viewport.height,
      }) ?? image.height,
    width:
      parseLength(element.getAttribute("width"), {
        percentOf: scope.viewport.width,
      }) ?? image.width,
    x:
      parseLength(element.getAttribute("x"), {
        percentOf: scope.viewport.width,
      }) ?? 0,
    y:
      parseLength(element.getAttribute("y"), {
        percentOf: scope.viewport.height,
      }) ?? 0,
  };

  if (viewport.width <= 0 || viewport.height <= 0 || isSingular(scope.matrix)) {
    session.report.count({ kind: "empty-geometry", path: scope.path });
    return;
  }

  const { base, frame } = fitImage(
    element.getAttribute("preserveAspectRatio"),
    viewport,
    image
  );
  const { rotation, scaleX, scaleY, skewed } = decompose(scope.matrix);

  if (skewed) {
    session.report.count({
      kind: "approximated",
      path: scope.path,
      what: "skew",
    });
  }

  const sx = Math.abs(scaleX);
  const width = frame.width * sx;
  const height = frame.height * scaleY;
  const node = {
    assetId: "",
    baseHeight: roundValue(base.height * scaleY),
    baseWidth: roundValue(base.width * sx),
    baseX: roundValue(base.x * sx),
    baseY: roundValue(base.y * scaleY),
    height: roundValue(height),
    id: createId(),
    name: getElementName(element) ?? "Image",
    opacity: scope.style.opacity,
    parentId: scope.parentId,
    pixelHeight: image.height,
    pixelWidth: image.width,
    transform: placeNode(
      applyMatrix(scope.matrix, frame),
      { x: width / 2, y: height / 2 },
      { rotation, scaleX: Math.sign(scaleX) || 1, scaleY: 1 }
    ),
    type: "image",
    visible: !isHidden(scope.style),
    width: roundValue(width),
  };

  session.addNode(node);
  session.images.push({
    bytes: decoded.bytes,
    mimeType: image.mimeType,
    name: node.name,
    node,
    pixelHeight: image.height,
    pixelWidth: image.width,
    src: `data:${image.mimeType};base64,${decoded.payload}`,
  });
  session.coverPoints(
    node.id,
    [
      { x: frame.x, y: frame.y },
      { x: frame.x + frame.width, y: frame.y },
      { x: frame.x, y: frame.y + frame.height },
      { x: frame.x + frame.width, y: frame.y + frame.height },
    ].map((point) => applyMatrix(scope.matrix, point))
  );
};

// `preserveAspectRatio`: a picture that fits (`meet`, `none`) becomes the
// node frame; one that overflows (`slice`) keeps the viewport as the frame
// and crops through the base box.
const fitImage = (
  value: string | null,
  viewport: Rect,
  pixels: { height: number; width: number }
) => {
  const [scaleX, , , scaleY, x, y] = fitBox(value, pixels, viewport);
  const base = {
    height: pixels.height * scaleY,
    width: pixels.width * scaleX,
    x,
    y,
  };
  const fits =
    base.width <= viewport.width + FIT_EPSILON &&
    base.height <= viewport.height + FIT_EPSILON;

  if (!fits) {
    return { base, frame: viewport };
  }

  return {
    base: { ...base, x: 0, y: 0 },
    frame: { ...base, x: viewport.x + x, y: viewport.y + y },
  };
};
