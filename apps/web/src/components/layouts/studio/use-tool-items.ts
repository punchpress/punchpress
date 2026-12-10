import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import {
  CANVAS_TOOLS,
  LASSO_OPTIONS,
  MARQUEE_OPTIONS,
  SHAPE_OPTIONS,
} from "../../canvas/canvas-tools";
import type { RailToolItem } from "./rail-tool-group";

type ToolKey = keyof typeof CANVAS_TOOLS;

// Rail items for the canvas tools, wired to the editor. `tools(...)` builds a
// family of plain tools; `shapes` is the shape family.
export const useToolItems = () => {
  const editor = useEditor();
  const activeTool = useEditorValue((_, state) => state.activeTool);
  const nextShapeKind = useEditorValue((_, state) => state.nextShapeKind);
  const marqueeShape = useEditorValue(
    (_, state) => state.selectionToolSettings.marqueeShape
  );
  const lassoKind = useEditorValue(
    (_, state) => state.selectionToolSettings.lassoKind
  );

  const tools = (...keys: ToolKey[]): RailToolItem[] => {
    return keys.map((key) => {
      const tool = CANVAS_TOOLS[key];

      return {
        activate: () => editor.setActiveTool(tool.id),
        icon: tool.icon,
        isActive: activeTool === tool.id,
        key: tool.id,
        label: tool.label,
        shortcut: tool.shortcut,
      };
    });
  };

  const shapes: RailToolItem[] = SHAPE_OPTIONS.map((option) => ({
    activate: () => {
      editor.setNextShapeKind(option.key);
      editor.setActiveTool("shape");
    },
    icon: option.icon,
    isActive: activeTool === "shape" && nextShapeKind === option.key,
    key: option.key,
    label: option.label,
    shortcut: option.shortcut,
  }));

  const marquees: RailToolItem[] = MARQUEE_OPTIONS.map((option) => ({
    activate: () => {
      editor.setSelectionToolSettings({ marqueeShape: option.key });
      editor.setActiveTool("marquee");
    },
    icon: option.icon,
    isActive: activeTool === "marquee" && marqueeShape === option.key,
    key: `marquee-${option.key}`,
    label: option.label,
    shortcut: option.shortcut,
  }));

  const lassos: RailToolItem[] = LASSO_OPTIONS.map((option) => ({
    activate: () => {
      editor.setSelectionToolSettings({ lassoKind: option.key });
      editor.setActiveTool("lasso");
    },
    icon: option.icon,
    isActive: activeTool === "lasso" && lassoKind === option.key,
    key: `lasso-${option.key}`,
    label: option.label,
    shortcut: option.shortcut,
  }));

  return { lassos, marquees, shapes, tools };
};
