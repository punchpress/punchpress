import { useEffect } from "react";
import { NewFileDialog } from "@/workspace/new-file-dialog";
import { useEditor } from "../../editor-react/use-editor";
import { useTheme } from "../../theme/theme-provider";
import { getCanvasCursorStyle } from "../canvas/canvas-cursor-assets";
import { ColorRangeDialog } from "../color-range/color-range-dialog";
import { CommandMenu } from "../command-menu/command-menu";
import { Designer, DesignerContent } from "../designer/designer";
import { StudioLayout } from "../layouts/studio/studio-layout";
import { useDocumentCommands } from "../panels/document-commands/use-document-commands";
import { MissingFontsExportDialog } from "../panels/missing-fonts-export-dialog";
import { UnsavedDocumentDialog } from "../panels/unsaved-document-dialog";
import { PerformanceHud } from "../performance/performance-hud";
import { ModifySelectionDialog } from "../pixel-selection/modify-selection-dialog";
import { PixelSelectionDialogHost } from "../pixel-selection/pixel-selection-dialog-host";

const SHELL_CHROME_VARS = {
  desktop: {
    "--desktop-chrome-height": "40px",
    "--desktop-drag-left-inset": "88px",
  },
  web: {
    "--desktop-chrome-height": "40px",
    "--desktop-drag-left-inset": "0px",
  },
};

export const EditorShell = () => {
  const editor = useEditor();
  useTheme();
  const isDesktopShell =
    typeof window !== "undefined" && Boolean(window.electron?.versions);
  const shellChromeVars = isDesktopShell
    ? SHELL_CHROME_VARS.desktop
    : SHELL_CHROME_VARS.web;
  const cursorStyle = getCanvasCursorStyle();
  const documentCommands = useDocumentCommands();

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    const root = document.documentElement;
    const previousValues = new Map<string, string>();

    for (const [name, value] of Object.entries(cursorStyle)) {
      if (typeof value !== "string") {
        continue;
      }

      previousValues.set(name, root.style.getPropertyValue(name));
      root.style.setProperty(name, value);
    }

    return () => {
      for (const [name, value] of previousValues) {
        if (value) {
          root.style.setProperty(name, value);
        } else {
          root.style.removeProperty(name);
        }
      }
    };
  }, [cursorStyle]);

  useEffect(() => {
    const preventBrowserPinchZoom = (event: WheelEvent) => {
      if (
        event.ctrlKey &&
        event.target instanceof Element &&
        event.target.closest("[data-editor-shell-root]")
      ) {
        event.preventDefault();
      }
    };

    document.addEventListener("wheel", preventBrowserPinchZoom, {
      capture: true,
      passive: false,
    });

    return () => {
      document.removeEventListener("wheel", preventBrowserPinchZoom, true);
    };
  }, []);

  return (
    <Designer
      data-editor-shell-root=""
      style={{
        ...cursorStyle,
        ...shellChromeVars,
        "--editor-accent": editor.accent,
        cursor: "var(--canvas-cursor-default)",
      }}
    >
      <DesignerContent>
        <StudioLayout documentCommands={documentCommands} />

        <PerformanceHud />
        <CommandMenu />
        <ColorRangeDialog />
        <ModifySelectionDialog />
      </DesignerContent>
      <NewFileDialog {...documentCommands.newFileDialogProps} />
      <MissingFontsExportDialog
        {...documentCommands.missingFontsExportDialogProps}
      />
      <UnsavedDocumentDialog {...documentCommands.unsavedDocumentDialogProps} />
      <PixelSelectionDialogHost />
    </Designer>
  );
};
