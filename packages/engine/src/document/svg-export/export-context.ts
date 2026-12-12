import type { SvgElement } from "../../appearance/appearance-elements";
import type { Bounds } from "../../appearance/appearance-types";
import type { InkSource } from "../../nodes/render-tree/output-ink";

export interface BakedNodeVisual {
  markup: string;
  renderHash: string | null;
  sourceHash: string;
}

// One SVG export: document lookups, the export-space offset, and one def id
// allocator, so mask, clip, filter, and paint ids cannot collide.
export interface ExportContext {
  editable?: boolean;
  fallbackVisuals?: ReadonlyMap<string, BakedNodeVisual>;
  fontFilesByFontId?: ReadonlyMap<string, string>;
  geometryById: Map<string, any>;
  getChildren: (parentId: string) => any[];
  getNode: (nodeId: string) => any;
  inkSource: InkSource;
  makeId: (key: string) => string;
  offsetX: number;
  offsetY: number;
  paintChildren: (parentId: string, context: ExportContext) => SvgElement[];
  // Stage-space output ink, shadows included.
  readInk: (nodeId: string) => Bounds | null;
  resolveAssetHref?: (src: string, mimeType?: string) => string;
}
