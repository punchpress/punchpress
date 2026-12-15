import type {
  AssetRecord,
  LocalFontDescriptor,
  NodeRecord,
} from "@punchpress/punch-schema";

export interface SvgImportLimits {
  maxBytes: number;
  maxDepth: number;
  maxElements: number;
}

export interface SvgImportOptions {
  resolveImage?: (path: string) => string | undefined;
  limits?: Partial<SvgImportLimits>;
  name?: string;
  resolveFont?: (font: LocalFontDescriptor) => LocalFontDescriptor | null;
  target?:
    | { kind: "point"; x: number; y: number }
    | {
        bounds: { height: number; width: number; x: number; y: number };
        frameId: string;
        kind: "frame";
      };
}

export type SvgImportIssue =
  | {
      count: number;
      element: string;
      kind: "unsupported-element";
      path: string;
    }
  | {
      fallback: string | null;
      id: string;
      kind: "unsupported-paint";
      paint: "pattern" | "radial-gradient";
    }
  | { count: number; format: string; kind: "unsupported-image"; path: string }
  | {
      count: number;
      kind: "approximated";
      path: string;
      what: SvgApproximation;
    }
  | { count: number; kind: "empty-geometry"; path: string }
  | { href: string; kind: "external-image"; path: string }
  | { font: LocalFontDescriptor; kind: "missing-font" }
  | { kind: "invalid"; message: string };

type SvgApproximation =
  | "gradient-spread"
  | "mixed-run-style"
  | "skew"
  | "text-baseline"
  | "text-path"
  | "text-position";

export interface SvgImportResult {
  fonts: LocalFontDescriptor[];
  issues: SvgImportIssue[];
  records: { assets: AssetRecord[]; nodes: NodeRecord[] };
  rootId: string | null;
}
