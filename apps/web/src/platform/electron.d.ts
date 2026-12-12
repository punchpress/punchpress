import type { PunchPressDesktopBridge } from "@punchpress/desktop-ipc";
import type { Editor } from "@punchpress/engine";

declare global {
  interface Window {
    __PUNCHPRESS_EDITOR__?: Editor;
    electron?: PunchPressDesktopBridge;
  }
}
