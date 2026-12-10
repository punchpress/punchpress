import type { Editor } from "@punchpress/engine";
import type { ComponentType, ReactNode } from "react";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | JsonObject;

export interface JsonObject {
  [key: string]: JsonValue;
}

export interface AssetRecord {
  id: string;
  meta?: JsonObject;
  mimeType?: string;
  name?: string;
  src?: string;
}

// Copied from designs/pp-store-format.md (tldraw `TLAssetStore`).
export interface PunchAssetStore {
  remove?(assetIds: string[]): Promise<void>;
  resolve?(
    asset: AssetRecord,
    ctx: { shouldResolveToOriginal: boolean }
  ): Promise<string | null> | string | null;
  upload(
    asset: AssetRecord,
    file: File | Blob,
    signal?: AbortSignal
  ): Promise<{ src: string; meta?: JsonObject }>;
}

// Copied from designs/pp-store-format.md (tldraw `TLFontFace`).
export interface PunchFontFace {
  family: string;
  src: { url: string; format?: string };
  style?: string;
  weight?: string;
}

export type PunchColorScheme = "light" | "dark" | "system";

export type PunchPressSlot = ComponentType | null;

export interface PunchPressComponents {
  CommandMenu?: PunchPressSlot;
  InFrontOfTheCanvas?: PunchPressSlot;
  Inspector?: PunchPressSlot;
  ToolRail?: PunchPressSlot;
  TopBar?: PunchPressSlot;
  ZoomControl?: PunchPressSlot;
}

export type PunchPressMountHandler = (
  editor: Editor
) => (() => void) | undefined;

export interface PunchPressEditorProps {
  assets?: PunchAssetStore;
  autoFocus?: boolean;
  children?: ReactNode;
  className?: string;
  colorScheme?: PunchColorScheme;
  components?: PunchPressComponents;
  editor?: Editor;
  fontFaces?: PunchFontFace[];
  localFonts?: boolean;
  onMount?: PunchPressMountHandler;
  snapshot?: string;
}

export interface PunchPressProps extends PunchPressEditorProps {
  hideUi?: boolean;
}
