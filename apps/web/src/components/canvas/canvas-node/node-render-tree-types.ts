import type {
  buildAppearanceObjects,
  getLeafEffectPresentation,
} from "@punchpress/engine";
import type { CanvasFallbackTextProps } from "./canvas-fallback-text";

type LeafEffectPresentation = ReturnType<typeof getLeafEffectPresentation>;
type AppearanceObjects = ReturnType<typeof buildAppearanceObjects>;

export type RenderTreeItem =
  | {
      children: RenderTreeItem[];
      key: string;
      opacity: number;
      transform: string | null;
      type: "group";
    }
  | ({
      effects: LeafEffectPresentation;
      key: string;
      opacity: number;
      transform: string | null;
      type: "fallback-text";
    } & Omit<CanvasFallbackTextProps, "isEditing" | "opacity" | "transform">)
  | {
      baseHeight?: number;
      baseWidth?: number;
      baseX?: number;
      baseY?: number;
      height: number;
      key: string;
      nodeId: string;
      opacity: number;
      src: string;
      transform: string | null;
      type: "image";
      width: number;
    }
  | {
      effects: LeafEffectPresentation;
      key: string;
      objects: AppearanceObjects;
      opacity: number;
      transform: string | null;
      type: "objects";
    };
