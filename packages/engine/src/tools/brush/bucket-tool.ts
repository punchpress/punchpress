import {
  Tool,
  selectToolFromShortcut,
  type ToolCanvasPointerDownInfo,
  type ToolKeyDownInfo,
} from "../tool";

export class BucketTool extends Tool {
  onCanvasPointerDown({ point, event }: ToolCanvasPointerDownInfo) {
    const { paint } = this.editor.pixelSelection;
    const sample = !!event?.altKey || paint.sampling;
    if (!event?.altKey) paint.setSampling(false);
    void paint.click(point, sample);
    return null;
  }
  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }
    return selectToolFromShortcut(this.editor, key, event);
  }
}
