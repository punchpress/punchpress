import type { SvgElement } from "../../appearance";
import type { Bounds, InkSource } from "../../nodes";

export interface BakedNodeVisual {
  markup: string;
  renderHash: string | null;
  sourceHash: string;
}

export interface ExportContext {
  editable?: boolean;
  paintFrameBackgrounds?: boolean;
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
  readInk: (nodeId: string) => Bounds | null;
  resolveAssetHref?: (src: string, mimeType?: string) => string;
}
