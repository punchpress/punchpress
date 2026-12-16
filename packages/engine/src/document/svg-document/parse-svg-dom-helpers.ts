import {
  type ArtboardNodeDocument,
  layerColorSchema,
  encodeDataUrl,
  getMimeTypeForRasterPath,
  PUNCH_SVG_NAMESPACE,
  type PunchRecord,
  ROOT_PARENT_ID,
} from "@punchpress/punch-schema";
import { XMLSerializer } from "@xmldom/xmldom";
import { getChildElements } from "../import/svg/parse-xml";
import { readViewBox } from "../import/svg/svg-viewport";
import type { ParseSvgDocumentOptions } from "./parse-svg-document";

const xmlSerializer = new XMLSerializer();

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

export const isPunchRootElement = (root: Element): boolean => {
  if (
    root.getAttribute("xmlns:punch") === PUNCH_SVG_NAMESPACE ||
    root.hasAttribute("punch:format") ||
    root.hasAttribute("punch:frame-id")
  ) {
    return true;
  }

  return hasAnyPunchTypeDescendant(root);
};

export const collectPunchAttributes = (
  element: Element
): Record<string, string> => {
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

export const serializeInnerMarkup = (element: Element): string => {
  let markup = "";

  for (let child = element.firstChild; child; child = child.nextSibling) {
    markup += xmlSerializer.serializeToString(child);
  }

  return markup;
};

export const findOwnRoleElement = (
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

export const findDirectOrNestedImageHref = (
  element: Element
): string | null => {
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

export const findFirstPunchNode = (element: Element): Element | null => {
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

export const resolveHrefToDataUrl = async (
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

export const parseFiniteAttr = (
  value: string | null,
  fallback: number
): number => {
  if (value === null || value === "") {
    return fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const parseCommentRecords = (root: Element): PunchRecord[] => {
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

export const parseRootFrameNode = async (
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
      selectionChannels = undefined;
    }
  }

  const color = layerColorSchema.safeParse(
    root.getAttribute("punch:layer-color")
  );
  return {
    ...(color.success ? { layerColor: color.data } : {}),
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
