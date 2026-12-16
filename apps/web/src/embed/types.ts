import type { Editor, PunchAssetStore } from "@punchpress/engine";
import type { PunchFontFace } from "@punchpress/punch-schema";
import type { ComponentType, ReactElement, ReactNode } from "react";

export type PunchColorScheme = "light" | "dark" | "system";

export type PunchPressSlot = ComponentType | null;

export interface PunchPressContextMenuProps {
  children: ReactElement;
  nodeId: string | null;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
}

export interface PunchPressEditorComponents {
  ContextMenu?: ComponentType<PunchPressContextMenuProps> | null;
  InFrontOfTheCanvas?: PunchPressSlot;
  SelectionToolbar?: PunchPressSlot;
  Toolbar?: PunchPressSlot;
}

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
