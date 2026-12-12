import { Tool, type ToolKeyDownInfo } from "../tool";
import type { SelectionPointerDown } from "./selection-gesture";

export class ColorRangeSamplerTool extends Tool {
  override onCanvasPointerDown({ event, point }: SelectionPointerDown) {
    this.editor.pixelSelection.colorRange.sampleAt(point, event);
    return null;
  }

  override onKeyDown({ key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.pixelSelection.colorRange.close();
      return true;
    }

    return false;
  }
}
