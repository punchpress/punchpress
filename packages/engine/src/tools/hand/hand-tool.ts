import { selectToolFromShortcut, Tool, type ToolKeyDownInfo } from "../tool";

export class HandTool extends Tool {
  onKeyDown({ event, key }: ToolKeyDownInfo) {
    if (key === "escape") {
      this.editor.tools.setActive("pointer");
      return true;
    }

    return selectToolFromShortcut(this.editor, key, event);
  }
}
