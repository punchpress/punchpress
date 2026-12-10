import { TOOL_DEFINITIONS, type ToolId } from "@punchpress/engine";
import { useMemo } from "react";
import { useEditor } from "./use-editor";
import { useValue } from "./use-value";

export interface ToolItem {
  id: ToolId;
  isActive: boolean;
  kbd: string;
  label: string;
  select: () => void;
}

// The canvas tools with the active one marked. Icons are the host's, keyed by `id`.
export const useTools = (): ToolItem[] => {
  const editor = useEditor();
  const activeTool = useValue((current) => current.activeTool as string);

  return useMemo(
    () =>
      TOOL_DEFINITIONS.map((tool) => ({
        ...tool,
        isActive: tool.id === activeTool,
        select: () => editor.setActiveTool(tool.id),
      })),
    [activeTool, editor]
  );
};
