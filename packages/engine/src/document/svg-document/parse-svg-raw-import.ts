import type { NodeDocument } from "@punchpress/punch-schema";
import { importElement } from "../import/svg/import-elements";
import { buildRecords } from "../import/svg/import-records";
import { createImportSession } from "../import/svg/import-session";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  getChildElements,
} from "../import/svg/parse-xml";
import { ROOT_STYLE, resolveStyle } from "../import/svg/resolve-styles";
import { translate } from "../import/svg/svg-matrix";
import { readViewBox } from "../import/svg/svg-viewport";
import type { ParseSvgDocumentOptions } from "./parse-svg-document";
import { resolveHrefToDataUrl } from "./parse-svg-dom-helpers";

export const importRawElementSubtree = async (
  rootSvg: Element,
  element: Element,
  parentId: string,
  offsetX: number,
  offsetY: number,
  resolveAssetBytes?: ParseSvgDocumentOptions["resolveAssetBytes"]
): Promise<NodeDocument[]> => {
  if (resolveAssetBytes) {
    const queue: Element[] = [element];
    while (queue.length > 0) {
      const current = queue.pop() as Element;
      const tag = current.localName || current.tagName;
      if (tag === "image") {
        const href =
          current.getAttribute("href") ?? current.getAttribute("xlink:href");
        if (href && !href.startsWith("data:") && !href.startsWith("http")) {
          const resolved = await resolveHrefToDataUrl(href, resolveAssetBytes);
          if (resolved) {
            current.setAttribute("href", resolved);
          }
        }
      }
      for (const child of getChildElements(current)) {
        queue.push(child);
      }
    }
  }

  const viewBox = readViewBox(rootSvg) ?? {
    height: 1000,
    width: 1000,
    x: 0,
    y: 0,
  };
  const session = createImportSession(rootSvg, {}, DEFAULT_SVG_IMPORT_LIMITS);

  try {
    importElement(session, element, {
      matrix: translate(offsetX, offsetY),
      parentId,
      path: "svg",
      style: resolveStyle(rootSvg, ROOT_STYLE),
      viewport: { height: viewBox.height, width: viewBox.width },
    });
  } finally {
    session.dispose();
  }

  const { assets, nodes } = await buildRecords(session);
  const assetsById = new Map(assets.map((asset) => [asset.id, asset]));

  return nodes.map((draft) => {
    if (draft.type === "image" && typeof draft.assetId === "string") {
      const asset = assetsById.get(draft.assetId);
      if (asset?.props.src) {
        return {
          ...draft,
          mimeType: asset.props.mimeType,
          src: asset.props.src,
        } as unknown as NodeDocument;
      }
    }

    return draft as unknown as NodeDocument;
  });
};
