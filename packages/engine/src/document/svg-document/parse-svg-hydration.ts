import {
  hydrateNodeFromPunchAttributes,
  type NodeDocument,
} from "@punchpress/punch-schema";
import { getChildElements } from "../import/svg/parse-xml";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { computeRenderHashFromDomElement } from "../svg-export/render-hash";
import type {
  ExternalVisualEditInfo,
  ParseSvgDocumentOptions,
} from "./parse-svg-document";
import {
  collectPunchAttributes,
  findDirectOrNestedImageHref,
  findFirstPunchNode,
  findOwnRoleElement,
  resolveHrefToDataUrl,
  serializeInnerMarkup,
} from "./parse-svg-dom-helpers";
import { importRawElementSubtree } from "./parse-svg-raw-import";

const SKIPPED_TOP_TAGS = new Set([
  "defs",
  "desc",
  "metadata",
  "style",
  "title",
]);

const STRUCTURAL_WRAPPER_ROLES = new Set([
  "artboard-clip",
  "clip-stack",
  "effects",
  "mask",
  "opacity",
]);

export interface PunchHydrationContext {
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  externalVisualEdits: ExternalVisualEditInfo[];
  fontFiles: Set<string>;
  nodes: NodeDocument[];
  options: ParseSvgDocumentOptions;
  permissiveImportedCount: number;
  rehydratedFromSourceIds: string[];
  root: Element;
}

export const walkPunchChildren = async (
  ctx: PunchHydrationContext,
  container: Element,
  parentId: string,
  offsetX: number,
  offsetY: number
): Promise<void> => {
  for (const child of getChildElements(container)) {
    const tag = child.localName || child.tagName;

    if (SKIPPED_TOP_TAGS.has(tag)) {
      continue;
    }

    const role = child.getAttribute("punch:role");

    if (
      role === "background" ||
      role === "vector-children" ||
      role === "clip-backdrop"
    ) {
      continue;
    }

    if (role === "clip-group") {
      await walkClipGroup(ctx, child, parentId, offsetX, offsetY);
      continue;
    }

    if (role && STRUCTURAL_WRAPPER_ROLES.has(role)) {
      await walkPunchChildren(ctx, child, parentId, offsetX, offsetY);
      continue;
    }

    if (child.hasAttribute("punch:type")) {
      await hydratePunchElement(ctx, child, parentId, offsetX, offsetY);
      continue;
    }

    const rawNodes = await importRawElementSubtree(
      ctx.root,
      child,
      parentId,
      offsetX,
      offsetY,
      ctx.options.resolveAssetBytes
    );

    for (const rawNode of rawNodes) {
      ctx.nodes.push(rawNode);
      ctx.permissiveImportedCount += 1;
    }
  }
};

const walkClipGroup = async (
  ctx: PunchHydrationContext,
  clipGroupEl: Element,
  parentId: string,
  offsetX: number,
  offsetY: number
): Promise<void> => {
  const clipBase = findOwnRoleElement(clipGroupEl, "clip-base");
  if (clipBase) {
    const baseNodeEl = findFirstPunchNode(clipBase);
    if (baseNodeEl) {
      await hydratePunchElement(ctx, baseNodeEl, parentId, offsetX, offsetY);
    }
  }

  const clipStack = findOwnRoleElement(clipGroupEl, "clip-stack");
  if (clipStack) {
    await walkPunchChildren(ctx, clipStack, parentId, offsetX, offsetY);
  }
};

const hydratePunchElement = async (
  ctx: PunchHydrationContext,
  element: Element,
  parentId: string,
  offsetX: number,
  offsetY: number
): Promise<void> => {
  const attrs = collectPunchAttributes(element);
  const nodeType = attrs["punch:type"];

  let imageHref: string | null = null;
  if (nodeType === "image") {
    const rawImageHref = findDirectOrNestedImageHref(element);
    imageHref = await resolveHrefToDataUrl(
      rawImageHref,
      ctx.options.resolveAssetBytes,
      attrs["punch:mime-type"]
    );
  }

  let maskHref: string | null = null;
  if (attrs["punch:mask"]) {
    const maskImageEl = findOwnRoleElement(element, "layer-mask-image");
    const rawMaskHref =
      maskImageEl?.getAttribute("href") ??
      maskImageEl?.getAttribute("xlink:href") ??
      null;
    let attrMaskHref: string | null = null;
    try {
      const parsedMask = JSON.parse(attrs["punch:mask"]) as { href?: string };
      attrMaskHref = parsedMask.href ?? null;
    } catch {
      attrMaskHref = null;
    }

    maskHref = await resolveHrefToDataUrl(
      attrMaskHref ?? rawMaskHref,
      ctx.options.resolveAssetBytes,
      "image/png"
    );
  }

  const hydrated = hydrateNodeFromPunchAttributes(attrs, {
    imageHref,
    maskHref,
    offsetX,
    offsetY,
    parentId,
  });

  if (hydrated.fontFile) {
    ctx.fontFiles.add(hydrated.fontFile);
  }

  let node = hydrated.node;
  if (
    (node.type === "image" || node.type === "artboard") &&
    node.selectionChannels &&
    node.selectionChannels.length > 0
  ) {
    const resolvedChannels = await Promise.all(
      node.selectionChannels.map(async (channel) => ({
        ...channel,
        src:
          (await resolveHrefToDataUrl(
            channel.src,
            ctx.options.resolveAssetBytes,
            "image/png"
          )) ?? channel.src,
      }))
    );
    node = { ...node, selectionChannels: resolvedChannels };
  }

  if (!hydrated.sourceHashMatches) {
    ctx.rehydratedFromSourceIds.push(node.id);
  } else if (
    hydrated.renderHash &&
    (node.type === "text" ||
      node.type === "shape" ||
      node.type === "path" ||
      node.type === "image" ||
      node.type === "vector")
  ) {
    const visualTarget =
      node.type === "vector"
        ? (findOwnRoleElement(element, "visual") ?? element)
        : element;
    const actualRenderHash = computeRenderHashFromDomElement(visualTarget);

    if (actualRenderHash !== hydrated.renderHash) {
      ctx.externalVisualEdits.push({ nodeId: node.id, nodeType: node.type });

      const importedEdits = await importRawElementSubtree(
        ctx.root,
        visualTarget,
        parentId,
        offsetX,
        offsetY,
        ctx.options.resolveAssetBytes
      );

      if (importedEdits.length > 0) {
        for (const editedNode of importedEdits) {
          ctx.nodes.push(editedNode);
        }
        return;
      }
    }
  }

  if (
    node.type === "text" &&
    hydrated.sourceHashMatches &&
    hydrated.sourceHash
  ) {
    const markup = serializeInnerMarkup(element);
    if (markup.length > 0) {
      ctx.bakedVisualsByNodeId.set(node.id, {
        markup,
        renderHash: hydrated.renderHash,
        sourceHash: hydrated.sourceHash,
      });
    }
  }

  ctx.nodes.push(node);

  if (node.type === "group" || node.type === "artboard") {
    await walkPunchChildren(ctx, element, node.id, offsetX, offsetY);
    return;
  }

  if (node.type === "vector") {
    const vectorChildrenEl = findOwnRoleElement(element, "vector-children");
    if (vectorChildrenEl) {
      for (const pathEl of getChildElements(vectorChildrenEl)) {
        if (pathEl.hasAttribute("punch:type")) {
          await hydratePunchElement(ctx, pathEl, node.id, offsetX, offsetY);
        }
      }
    }
  }
};
