import { PipetteIcon, ScanFaceIcon } from "lucide-react";
import { showToast, toastManager } from "@/components/ui/toast";

/**
 * Select menu commands that open UI or run async work. Menus and the
 * command palette run them by id.
 */
export const PIXEL_SELECTION_COMMANDS = [
  {
    icon: PipetteIcon,
    id: "select.color-range",
    keywords: ["select", "color range", "pixels", "eyedropper"],
    label: "Color Range…",
    run: (editor) => {
      if (!editor.pixelSelection.colorRange.open()) {
        showToast({ message: "Pick a layer on a Frame or a Raster first." });
      }
    },
  },
  {
    icon: ScanFaceIcon,
    id: "select.subject",
    keywords: ["select", "subject", "cut out", "pixels"],
    label: "Select Subject",
    run: async (editor) => {
      const loading = showToast({
        message: "Selecting subject…",
        timeout: 0,
        type: "loading",
      });

      try {
        const selected = await editor.pixelSelection.selectSubject();

        if (!selected) {
          showToast({ message: "Could not find a subject to select." });
        }
      } catch {
        showToast({ message: "Select Subject failed.", type: "error" });
      } finally {
        toastManager.close(loading);
      }
    },
  },
] as const;

export const runPixelSelectionCommand = (editor, id: string) =>
  PIXEL_SELECTION_COMMANDS.find((command) => command.id === id)?.run(editor);
