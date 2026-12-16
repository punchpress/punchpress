import type { DesktopExportTarget } from "@punchpress/desktop-ipc";
import { MissingDocumentFontsError } from "@punchpress/punch-schema";
import { useCallback } from "react";
import { useShowToast } from "@/components/ui/toast";
import { useEditor } from "@/editor-react/use-editor";
import { useWorkspace } from "@/workspace/use-workspace";
import { runExportTargetForFrames } from "./export-targets";

export const useRunExportTarget = () => {
  const documentName = useWorkspace().activeTab.baseName;
  const editor = useEditor();
  const showToast = useShowToast();

  return useCallback(
    (target: DesktopExportTarget, frameIds: readonly string[]) => {
      runExportTargetForFrames({ documentName, editor, frameIds, target })
        .then((result) => {
          if (!result.ok) {
            showToast({
              message: result.message,
              priority: "high",
              type: "error",
            });
            return;
          }

          const resultUrl = result.url;
          showToast({
            ...(resultUrl
              ? {
                  actionProps: {
                    children: "Open",
                    onClick: () => {
                      window.electron?.exportTargets
                        ?.openUrl(resultUrl)
                        .catch((error) => console.error(error));
                    },
                  },
                }
              : target.folder
                ? {
                    actionProps: {
                      children: "Open folder",
                      onClick: () => {
                        window.electron?.exportTargets
                          .reveal(target.id)
                          .catch((error) => console.error(error));
                      },
                    },
                  }
                : {}),
            message: result.message,
            type: "success",
          });
        })
        .catch((error) => {
          console.error(error);
          const message =
            error instanceof MissingDocumentFontsError
              ? `Cannot export to ${target.name}: missing fonts (${error.missingFonts
                  .map((font) => font.fullName)
                  .join(", ")}).`
              : `${target.name} failed: ${
                  error instanceof Error
                    ? error.message
                    : "Unknown export error."
                }`;

          showToast({
            message,
            priority: "high",
            type: "error",
          });
        });
    },
    [documentName, editor, showToast]
  );
};
