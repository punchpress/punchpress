import {
  type ArtboardNodeDocument,
  createSnapshotFromNodes,
  encodeDataUrl,
  getMimeTypeForRasterPath,
  hydrateNodeFromPunchAttributes,
  type NodeDocument,
  normalizeNodesForSchema,
  PUNCH_SVG_NAMESPACE,
  type PunchRecord,
  type PunchSnapshot,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { XMLSerializer } from "@xmldom/xmldom";
import { importElement } from "../../import/svg/import-elements";
import { buildRecords } from "../../import/svg/import-records";
import { createImportSession } from "../../import/svg/import-session";
import { importSvg } from "../../import/svg/import-svg";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  getChildElements,
  parseSvgXml,
} from "../../import/svg/parse-xml";
import { ROOT_STYLE, resolveStyle } from "../../import/svg/resolve-styles";
import { translate } from "../../import/svg/svg-matrix";
import { readViewBox } from "../../import/svg/svg-viewport";
import { createId } from "../../nodes/text/model";
import type { BakedNodeVisual } from "../svg-export/export-context";
import { computeRenderHashFromDomElement } from "../svg-export/render-hash";

export interface ExternalVisualEditInfo {
  nodeId: string;
  nodeType: string;
}

export interface FrameOverride {
  background?: string | null;
  height?: number;
  id?: string;
  locked?: boolean;
  name?: string;
  width?: number;
  x?: number;
  y?: number;
}

export interface ParseSvgDocumentOptions {
  frameOverride?: FrameOverride;
  resolveAssetBytes?: (
    relativePath: string
  ) => Promise<Uint8Array | null> | Uint8Array | null;
}

export interface ParsedSvgDocument {
  bakedVisualsByNodeId: Map<string, BakedNodeVisual>;
  commentRecords: PunchRecord[];
  externalVisualEdits: ExternalVisualEditInfo[];
  fontFiles: string[];
  isPunchPressSvg: boolean;
  nodes: NodeDocument[];
  permissiveImportedCount: number;
  rehydratedFromSourceIds: string[];
  snapshot: PunchSnapshot;
}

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

const xmlSerializer = new XMLSerializer();

export const isPunchPressSvg = (svgSource: string): boolean => {
  return (
    svgSource.includes(PUNCH_SVG_NAMESPACE) ||
    svgSource.includes("punch:type=") ||
    svgSource.includes("punch:format=") ||
    svgSource.includes("punch:frame-id=")
  );
};

const isPunchRootElement = (root: Element): boolean => {
  if (
    root.getAttribute("xmlns:punch") === PUNCH_SVG_NAMESPACE ||
    root.hasAttribute("punch:format") ||
    root.hasAttribute("punch:frame-id")
  ) {
    return true;
  }

  return hasAnyPunchTypeDescendant(root);
};

const hasAnyPunchTypeDescendant = (element: Element): boolean => {
  for (const child of getChildElements(element)) {
    if (child.hasAttribute("punch:type")) {
      return true;
    }

    if (hasAnyPunchTypeDescendant(child)) {
      return true;
    }
  }

  return false;
};

const collectPunchAttributes = (element: Element): Record<string, string> => {
  const attrs: Record<string, string> = {};
  const namedNodeMap = element.attributes;

  for (let index = 0; index < namedNodeMap.length; index += 1) {
    const attr = namedNodeMap.item(index);
    if (!attr) {
      continue;
    }

    if (
      attr.name.startsWith("punch:") ||
      attr.namespaceURI === PUNCH_SVG_NAMESPACE
    ) {
      const key = attr.name.startsWith("punch:")
        ? attr.name
        : `punch:${attr.localName}`;
      attrs[key] = attr.value;
    }
  }

  return attrs;
};

const serializeInnerMarkup = (element: Element): string => {
  let markup = "";

  for (let child = element.firstChild; child; child = child.nextSibling) {
    markup += xmlSerializer.serializeToString(child);
  }

  return markup;
};

const findOwnRoleElement = (
  element: Element,
  targetRole: string
): Element | null => {
  for (const child of getChildElements(element)) {
    if (child.hasAttribute("punch:type")) {
      continue;
    }

    if (child.getAttribute("punch:role") === targetRole) {
      return child;
    }

    const nested = findOwnRoleElement(child, targetRole);
    if (nested) {
      return nested;
    }
  }

  return null;
};

const findDirectOrNestedImageHref = (element: Element): string | null => {
  for (const child of getChildElements(element)) {
    if (child.hasAttribute("punch:type")) {
      continue;
    }

    const tag = child.localName || child.tagName;
    if (
      tag === "image" &&
      child.getAttribute("punch:role") !== "layer-mask-image"
    ) {
      return child.getAttribute("href") ?? child.getAttribute("xlink:href");
    }

    const nested = findDirectOrNestedImageHref(child);
    if (nested) {
      return nested;
    }
  }

  return null;
};

const resolveHrefToDataUrl = async (
  href: string | null | undefined,
  resolveAssetBytes?: ParseSvgDocumentOptions["resolveAssetBytes"],
  fallbackMimeType?: string
): Promise<string | null> => {
  if (!href) {
    return null;
  }

  if (
    href.startsWith("data:") ||
    href.startsWith("http://") ||
    href.startsWith("https://")
  ) {
    return href;
  }

  if (!resolveAssetBytes) {
    return href;
  }

  const normalizedPath = href.replace(/^\.\//, "");
  const bytes = await resolveAssetBytes(normalizedPath);

  if (!bytes) {
    return href;
  }

  const mimeType = fallbackMimeType || getMimeTypeForRasterPath(normalizedPath);
  return encodeDataUrl(bytes, mimeType);
};

const parseFiniteAttr = (value: string | null, fallback: number): number => {
  if (value === null || value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseRootFrameNode = async (
  root: Element,
  options: ParseSvgDocumentOptions
): Promise<ArtboardNodeDocument | null> => {
  const frameId =
    options.frameOverride?.id ?? root.getAttribute("punch:frame-id");

  if (!frameId) {
    return null;
  }

  const viewBox = readViewBox(root);
  const width =
    options.frameOverride?.width ??
    parseFiniteAttr(root.getAttribute("width"), viewBox?.width ?? 1000);
  const height =
    options.frameOverride?.height ??
    parseFiniteAttr(root.getAttribute("height"), viewBox?.height ?? 1000);
  const x =
    options.frameOverride?.x ??
    parseFiniteAttr(root.getAttribute("punch:frame-x"), 0);
  const y =
    options.frameOverride?.y ??
    parseFiniteAttr(root.getAttribute("punch:frame-y"), 0);
  const rawBg = root.getAttribute("punch:frame-background");
  const background =
    options.frameOverride && "background" in options.frameOverride
      ? (options.frameOverride.background ?? null)
      : !rawBg || rawBg === "none"
        ? null
        : rawBg;
  const locked =
    options.frameOverride?.locked ??
    root.getAttribute("punch:frame-locked") === "true";
  const name =
    options.frameOverride?.name ??
    root.getAttribute("punch:frame-name") ??
    "Frame";
  const opacity = Math.min(
    1,
    Math.max(0, parseFiniteAttr(root.getAttribute("punch:frame-opacity"), 1))
  );
  const visible = root.getAttribute("punch:frame-visible") !== "false";

  const rawChannelsAttr = root.getAttribute("punch:selection-channels");
  let selectionChannels: ArtboardNodeDocument["selectionChannels"];

  if (rawChannelsAttr) {
    try {
      const parsedChannels = JSON.parse(rawChannelsAttr) as Array<{
        id: string;
        name: string;
        src: string;
      }>;
      if (Array.isArray(parsedChannels) && parsedChannels.length > 0) {
        selectionChannels = await Promise.all(
          parsedChannels.map(async (channel) => ({
            ...channel,
            src:
              (await resolveHrefToDataUrl(
                channel.src,
                options.resolveAssetBytes,
                "image/png"
              )) ?? channel.src,
          }))
        );
      }
    } catch {
      // Ignore malformed selection channel metadata.
    }
  }

  return {
    background,
    height,
    id: frameId,
    locked,
    name,
    opacity,
    parentId: ROOT_PARENT_ID,
    ...(selectionChannels ? { selectionChannels } : {}),
    transform: {
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      x,
      y,
    },
    type: "artboard",
    visible,
    width,
  };
};

const importRawElementSubtree = async (
  rootSvg: Element,
  element: Element,
  parentId: string,
  offsetX: number,
  offsetY: number,
  resolveAssetBytes?: ParseSvgDocumentOptions["resolveAssetBytes"]
): Promise<NodeDocument[]> => {
  // Resolve relative image hrefs before passing to the SVG importer if needed.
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

const parseCommentRecords = (root: Element): PunchRecord[] => {
  const raw = root.getAttribute("punch:comments");
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PunchRecord[]) : [];
  } catch {
    return [];
  }
};

export const mergeCommentRecordsIntoSnapshot = (
  snapshot: PunchSnapshot,
  commentRecords: readonly PunchRecord[]
): PunchSnapshot => {
  if (commentRecords.length === 0) {
    return snapshot;
  }

  const store = { ...snapshot.store };
  for (const record of commentRecords) {
    if (
      record &&
      typeof record.id === "string" &&
      (record.typeName === "comment-thread" || record.typeName === "comment")
    ) {
      store[record.id] = record;
    }
  }

  return { ...snapshot, store };
};

export const parseSvgDocument = async (
  svgSource: string,
  options: ParseSvgDocumentOptions = {}
): Promise<ParsedSvgDocument> => {
  const parsedXml = parseSvgXml(svgSource, DEFAULT_SVG_IMPORT_LIMITS);

  if ("error" in parsedXml) {
    throw new Error(parsedXml.error);
  }

  const { root } = parsedXml;
  const bakedVisualsByNodeId = new Map<string, BakedNodeVisual>();
  const externalVisualEdits: ExternalVisualEditInfo[] = [];
  const rehydratedFromSourceIds: string[] = [];
  const fontFiles = new Set<string>();
  let permissiveImportedCount = 0;

  if (!isPunchRootElement(root)) {
    const imported = await importSvg(svgSource);
    const assetsById = new Map(
      imported.records.assets.map((asset) => [asset.id, asset])
    );
    const importedNodes: NodeDocument[] = imported.records.nodes.map(
      (record) => {
        const {
          index: _index,
          meta: _meta,
          typeName: _typeName,
          ...node
        } = record;
        if (node.type === "image") {
          const asset = assetsById.get(node.assetId);
          return (
            asset?.props.src
              ? {
                  ...node,
                  mimeType: asset.props.mimeType,
                  src: asset.props.src,
                }
              : node
          ) as NodeDocument;
        }
        return node as NodeDocument;
      }
    );

    const normalized = normalizeNodesForSchema(
      importedNodes as any[]
    ) as NodeDocument[];

    return {
      bakedVisualsByNodeId,
      commentRecords: [],
      externalVisualEdits,
      fontFiles: [],
      isPunchPressSvg: false,
      nodes: normalized,
      permissiveImportedCount: normalized.length,
      rehydratedFromSourceIds,
      snapshot: createSnapshotFromNodes(normalized),
    };
  }

  const nodes: NodeDocument[] = [];
  const rootFrame = await parseRootFrameNode(root, options);

  if (rootFrame) {
    nodes.push(rootFrame);
  }

  const rootOffsetX = rootFrame
    ? rootFrame.transform.x
    : parseFiniteAttr(root.getAttribute("punch:offset-x"), 0);
  const rootOffsetY = rootFrame
    ? rootFrame.transform.y
    : parseFiniteAttr(root.getAttribute("punch:offset-y"), 0);
  const rootParentId = rootFrame ? rootFrame.id : ROOT_PARENT_ID;

  const walkChildren = async (
    container: Element,
    parentId: string,
    offsetX: number,
    offsetY: number
  ) => {
    for (const child of getChildElements(container)) {
      const tag = child.localName || child.tagName;

      if (SKIPPED_TOP_TAGS.has(tag)) {
        continue;
      }

      const role = child.getAttribute("punch:role");

      if (role === "background" || role === "vector-children") {
        continue;
      }

      if (role === "clip-group") {
        await walkClipGroup(child, parentId, offsetX, offsetY);
        continue;
      }

      if (role && STRUCTURAL_WRAPPER_ROLES.has(role)) {
        await walkChildren(child, parentId, offsetX, offsetY);
        continue;
      }

      if (child.hasAttribute("punch:type")) {
        await hydratePunchElement(child, parentId, offsetX, offsetY);
        continue;
      }

      // Permissive per-node hydration for standard SVG elements without punch:*
      const rawNodes = await importRawElementSubtree(
        root,
        child,
        parentId,
        offsetX,
        offsetY,
        options.resolveAssetBytes
      );

      for (const rawNode of rawNodes) {
        nodes.push(rawNode);
        permissiveImportedCount += 1;
      }
    }
  };

  const walkClipGroup = async (
    clipGroupEl: Element,
    parentId: string,
    offsetX: number,
    offsetY: number
  ) => {
    const clipBase = findOwnRoleElement(clipGroupEl, "clip-base");
    if (clipBase) {
      const baseNodeEl = findFirstPunchNode(clipBase);
      if (baseNodeEl) {
        await hydratePunchElement(baseNodeEl, parentId, offsetX, offsetY);
      }
    }

    const clipStack = findOwnRoleElement(clipGroupEl, "clip-stack");
    if (clipStack) {
      await walkChildren(clipStack, parentId, offsetX, offsetY);
    }
  };

  const findFirstPunchNode = (element: Element): Element | null => {
    for (const child of getChildElements(element)) {
      if (child.hasAttribute("punch:type")) {
        return child;
      }

      const nested = findFirstPunchNode(child);
      if (nested) {
        return nested;
      }
    }

    return null;
  };

  const hydratePunchElement = async (
    element: Element,
    parentId: string,
    offsetX: number,
    offsetY: number
  ) => {
    const attrs = collectPunchAttributes(element);
    const nodeType = attrs["punch:type"];

    // Resolve image href (single-file data URI or folder-relative assets/<sha256>.<ext>)
    let imageHref: string | null = null;
    if (nodeType === "image") {
      const rawImageHref = findDirectOrNestedImageHref(element);
      imageHref = await resolveHrefToDataUrl(
        rawImageHref,
        options.resolveAssetBytes,
        attrs["punch:mime-type"]
      );
    }

    // Resolve layer mask href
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
        // Handled by hydrateNodeFromPunchAttributes
      }

      maskHref = await resolveHrefToDataUrl(
        attrMaskHref ?? rawMaskHref,
        options.resolveAssetBytes,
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
      fontFiles.add(hydrated.fontFile);
    }

    // Resolve selection channel asset hrefs if present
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
              options.resolveAssetBytes,
              "image/png"
            )) ?? channel.src,
        }))
      );
      node = { ...node, selectionChannels: resolvedChannels };
    }

    // Check source-hash and render-hash
    if (!hydrated.sourceHashMatches) {
      rehydratedFromSourceIds.push(node.id);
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
        externalVisualEdits.push({ nodeId: node.id, nodeType: node.type });

        // Preserve external vector edits cleanly via the SVG importer.
        const importedEdits = await importRawElementSubtree(
          root,
          visualTarget,
          parentId,
          offsetX,
          offsetY,
          options.resolveAssetBytes
        );

        if (importedEdits.length > 0) {
          for (const editedNode of importedEdits) {
            nodes.push(editedNode);
          }
          return;
        }
      }
    }

    // Capture baked visual markup for text nodes so missing-font Cmd+S
    // preserves the previously baked <path> subtree.
    if (
      node.type === "text" &&
      hydrated.sourceHashMatches &&
      hydrated.sourceHash
    ) {
      const markup = serializeInnerMarkup(element);
      if (markup.length > 0) {
        bakedVisualsByNodeId.set(node.id, {
          markup,
          renderHash: hydrated.renderHash,
          sourceHash: hydrated.sourceHash,
        });
      }
    }

    nodes.push(node);

    if (node.type === "group" || node.type === "artboard") {
      await walkChildren(element, node.id, offsetX, offsetY);
      return;
    }

    if (node.type === "vector") {
      const vectorChildrenEl = findOwnRoleElement(element, "vector-children");
      if (vectorChildrenEl) {
        for (const pathEl of getChildElements(vectorChildrenEl)) {
          if (pathEl.hasAttribute("punch:type")) {
            await hydratePunchElement(pathEl, node.id, offsetX, offsetY);
          }
        }
      }
    }
  };

  await walkChildren(root, rootParentId, rootOffsetX, rootOffsetY);

  // Deduplicate any ids if permissive imports collided with live ids
  const seenIds = new Set<string>();
  const idRemap = new Map<string, string>();
  const dedupedNodes = nodes.map((entry) => {
    const parentId = idRemap.get(entry.parentId) ?? entry.parentId;
    if (seenIds.has(entry.id)) {
      const freshId = createId();
      idRemap.set(entry.id, freshId);
      seenIds.add(freshId);
      return { ...entry, id: freshId, parentId };
    }
    seenIds.add(entry.id);
    return parentId === entry.parentId ? entry : { ...entry, parentId };
  });

  const normalized = normalizeNodesForSchema(
    dedupedNodes as any[]
  ) as NodeDocument[];
  const commentRecords = parseCommentRecords(root);
  const snapshot = mergeCommentRecordsIntoSnapshot(
    createSnapshotFromNodes(normalized),
    commentRecords
  );

  return {
    bakedVisualsByNodeId,
    commentRecords,
    externalVisualEdits,
    fontFiles: [...fontFiles],
    isPunchPressSvg: true,
    nodes: normalized,
    permissiveImportedCount,
    rehydratedFromSourceIds,
    snapshot,
  };
};
