import {
  encodeDataUrl,
  getMimeTypeForRasterPath,
  type PunchRecord,
  type PunchSnapshot,
  serializePunchFile,
} from "@punchpress/punch-schema";
import {
  DEFAULT_SVG_IMPORT_LIMITS,
  getChildElements,
  parseSvgXml,
} from "../../import/svg/parse-xml";

export interface ShadowRecoverySnapshot {
  savedAt: string;
  snapshot: PunchSnapshot;
  version: 1;
}

// Produces a lightweight recovery snapshot with all inline raster data URLs
// stripped out, keeping 100% of editable PunchPress nodes, warps, styles,
// appearances, effects, and asset dimensions.
export const createShadowRecoverySnapshot = (
  snapshot: PunchSnapshot
): ShadowRecoverySnapshot => {
  const strippedStore: Record<string, PunchRecord> = {};

  for (const [id, record] of Object.entries(snapshot.store)) {
    if (record.typeName === "asset") {
      const src = record.props.src;
      strippedStore[id] = {
        ...record,
        props: {
          ...record.props,
          src: src && !src.startsWith("data:") ? src : null,
        },
      };
      continue;
    }

    if (
      record.typeName === "node" &&
      (record.type === "image" || record.type === "artboard") &&
      record.selectionChannels
    ) {
      strippedStore[id] = {
        ...record,
        selectionChannels: record.selectionChannels.map((channel) => ({
          ...channel,
          src: channel.src.startsWith("data:") ? "" : channel.src,
        })),
      } as PunchRecord;
      continue;
    }

    strippedStore[id] = record;
  }

  return {
    savedAt: new Date().toISOString(),
    snapshot: {
      schema: snapshot.schema,
      store: strippedStore,
    },
    version: 1,
  };
};

const collectSvgImageHrefs = (svgSource: string): string[] => {
  const parsed = parseSvgXml(svgSource, DEFAULT_SVG_IMPORT_LIMITS);
  if ("error" in parsed) {
    return [];
  }

  const hrefs: string[] = [];
  const visit = (element: Element) => {
    const tag = element.localName || element.tagName;
    if (tag === "image") {
      const href =
        element.getAttribute("href") ?? element.getAttribute("xlink:href");
      if (href) {
        hrefs.push(href);
      }
    }

    for (const child of getChildElements(element)) {
      visit(child);
    }
  };

  visit(parsed.root);
  return hrefs;
};

// Re-hydrates a shadow recovery snapshot when an external app stripped punch:*
// attributes from a saved SVG, re-attaching raster hrefs still present in the
// stripped SVG (or folder assets).
export const restoreFromShadowRecoverySnapshot = async (
  recovery: ShadowRecoverySnapshot,
  strippedSvgSource: string,
  resolveAssetBytes?: (
    relativePath: string
  ) => Promise<Uint8Array | null> | Uint8Array | null
): Promise<PunchSnapshot> => {
  const svgHrefs = collectSvgImageHrefs(strippedSvgSource);
  const store: Record<string, PunchRecord> = { ...recovery.snapshot.store };
  let hrefCursor = 0;

  for (const [id, record] of Object.entries(store)) {
    if (record.typeName !== "asset") {
      continue;
    }

    let resolvedSrc = record.props.src;

    if (!resolvedSrc && hrefCursor < svgHrefs.length) {
      resolvedSrc = svgHrefs[hrefCursor];
      hrefCursor += 1;
    }

    if (
      resolvedSrc &&
      !resolvedSrc.startsWith("data:") &&
      !resolvedSrc.startsWith("http") &&
      resolveAssetBytes
    ) {
      const bytes = await resolveAssetBytes(resolvedSrc.replace(/^\.\//, ""));
      if (bytes) {
        resolvedSrc = encodeDataUrl(
          bytes,
          record.props.mimeType || getMimeTypeForRasterPath(resolvedSrc)
        );
      }
    }

    store[id] = {
      ...record,
      props: {
        ...record.props,
        src: resolvedSrc,
      },
    };
  }

  // Validate round-trip through serializePunchFile to ensure consistency
  const restored: PunchSnapshot = {
    schema: recovery.snapshot.schema,
    store,
  };
  serializePunchFile(restored);
  return restored;
};
