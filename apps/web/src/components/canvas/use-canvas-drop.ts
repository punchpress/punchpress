import type { Editor } from "@punchpress/engine";
import { type DragEvent as ReactDragEvent, useCallback } from "react";
import { useShowToast } from "@/components/ui/toast";
import { round } from "@/lib/math";
import {
  CANVAS_DROP_SUPPORTED_FILE_LABEL,
  getCanvasFileDropImport,
} from "./canvas-file-drop-importers";

const hasDraggedFiles = (dataTransfer: DataTransfer | null) => {
  return Boolean(dataTransfer?.types?.includes("Files"));
};

export const useCanvasDrop = ({
  editor,
  getCanvasPoint,
}: {
  editor: Editor;
  getCanvasPoint: (
    clientX: number,
    clientY: number
  ) => { x: number; y: number };
}) => {
  const showToast = useShowToast();
  const handleCanvasDragOver = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = "copy";
    },
    []
  );

  const handleCanvasDrop = useCallback(
    (event: ReactDragEvent<HTMLDivElement>) => {
      if (!hasDraggedFiles(event.dataTransfer)) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const droppedImport = getCanvasFileDropImport(
        Array.from(event.dataTransfer?.files || [])
      );

      if (!droppedImport) {
        showToast({
          message: `Drop a ${CANVAS_DROP_SUPPORTED_FILE_LABEL} file to import artwork.`,
          priority: "high",
          type: "error",
        });
        return;
      }

      const point = getCanvasPoint(event.clientX, event.clientY);
      const targetCenter = {
        x: round(point.x, 2),
        y: round(point.y, 2),
      };
      const { file, importer } = droppedImport;

      importer.importFile({ editor, file, targetCenter }).catch((error) => {
        console.error(error);
        showToast({
          message: `Import ${importer.label} failed: ${
            error instanceof Error ? error.message : "Unknown file error."
          }`,
          priority: "high",
          type: "error",
        });
      });
    },
    [editor, getCanvasPoint, showToast]
  );

  return {
    handleCanvasDragOver,
    handleCanvasDrop,
  };
};
