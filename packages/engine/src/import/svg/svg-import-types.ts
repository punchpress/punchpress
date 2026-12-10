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
  limits?: Partial<SvgImportLimits>;
  name?: string;
  // Returns the installed or hosted face for a requested font, or null when
  // the host has none. Without it, fonts are synthesized and not flagged.
  resolveFont?: (font: LocalFontDescriptor) => LocalFontDescriptor | null;
  // No target keeps SVG user units with the viewport's top-left at 0,0.
  target?:
    | { kind: "point"; x: number; y: number }
    | {
        bounds: { height: number; width: number; x: number; y: number };
        frameId: string;
        kind: "frame";
      };
}

// `path` is the containing element (`svg/g#layers`); repeats there fold into
// one issue with a `count`.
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
  // The single top-level group, or null when nothing was importable.
  rootId: string | null;
}
