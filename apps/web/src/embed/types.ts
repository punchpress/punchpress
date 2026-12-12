import type { Editor, PunchAssetStore } from "@punchpress/engine";
import type { PunchFontFace } from "@punchpress/punch-schema";
import type { ComponentType, ReactElement, ReactNode } from "react";

export type PunchColorScheme = "light" | "dark" | "system";

export type PunchPressSlot = ComponentType | null;

export interface PunchPressContextMenuProps {
  // The trigger element: a node's hit area or the selection's transform box.
  children: ReactElement;
  nodeId: string | null;
}

// Canvas slots. Defaults are empty: a bare canvas has no menus or toolbars.
export interface PunchPressEditorComponents {
  ContextMenu?: ComponentType<PunchPressContextMenuProps> | null;
  InFrontOfTheCanvas?: PunchPressSlot;
  SelectionToolbar?: PunchPressSlot;
  // Docked at the bottom of the canvas; the selection toolbar anchors above it.
  Toolbar?: PunchPressSlot;
}

// Studio (the standalone app's UI) adds its chrome slots.
export interface PunchPressComponents extends PunchPressEditorComponents {
  CommandMenu?: PunchPressSlot;
  Inspector?: PunchPressSlot;
  ToolRail?: PunchPressSlot;
  TopBar?: PunchPressSlot;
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
  components?: PunchPressEditorComponents;
  editor?: Editor;
  fontFaces?: PunchFontFace[];
  localFonts?: boolean;
  onMount?: PunchPressMountHandler;
  snapshot?: string;
}

export interface PunchPressProps extends Omit<
  PunchPressEditorProps,
  "components"
> {
  components?: PunchPressComponents;
}
