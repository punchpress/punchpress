import type { Editor } from "@punchpress/engine";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useEditor } from "../../../../editor-react/use-editor";
import { useToolbarAnchorLayout } from "../toolbar/use-toolbar-anchor-layout";
import { getTaskBarPosition } from "./task-bar-position";

interface SelectionScreenRect {
  height: number;
  width: number;
  x: number;
  y: number;
}

const EMPTY_SIZE = { height: 0, width: 0 };

/**
 * Where the task bar sits in canvas-host px, or null when there is no
 * selection to anchor to. Re-renders on selection, gesture, camera, and
 * document changes, and when the host or the bar itself resizes.
 */
export const useTaskBarLayout = () => {
  const editor = useEditor();
  const rect = useSelectionScreenRect(editor);
  const [barSize, setBarSize] = useState(EMPTY_SIZE);

  useToolbarAnchorLayout(editor);

  const barRef = useCallback((bar: HTMLDivElement | null) => {
    if (!(bar && typeof ResizeObserver !== "undefined")) {
      return;
    }

    const updateSize = () => {
      setBarSize((current) => {
        const nextHeight = bar.offsetHeight;
        const nextWidth = bar.offsetWidth;
        if (current.height === nextHeight && current.width === nextWidth) {
          return current;
        }
        return { height: nextHeight, width: nextWidth };
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(bar);
    return () => observer.disconnect();
  }, []);

  const host = editor.hostRef;
  const position =
    rect && host
      ? getTaskBarPosition(
          rect,
          { height: host.clientHeight, width: host.clientWidth },
          barSize
        )
      : null;

  return { barRef, isMeasured: barSize.width > 0, position };
};

const useSelectionScreenRect = (editor: Editor): SelectionScreenRect | null => {
  const subscribe = useCallback(
    (listener: () => void) => {
      const unsubscribers = [
        editor.subscribeInteractionPreview(listener),
        editor.subscribeViewportPresentation(listener),
        editor.sessionStore.subscribe(listener),
      ];

      return () => {
        for (const unsubscribe of unsubscribers) {
          unsubscribe();
        }
      };
    },
    [editor]
  );
  const getSnapshot = () => toRectKey(editor.pixelSelection.getTaskBarRect());
  const key = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return useMemo(
    () => (key ? (JSON.parse(key) as SelectionScreenRect) : null),
    [key]
  );
};

// A primitive snapshot keeps useSyncExternalStore stable between camera
// frames that do not move the rect by a whole pixel.
const toRectKey = (rect: SelectionScreenRect | null) =>
  rect
    ? JSON.stringify({
        height: Math.round(rect.height),
        width: Math.round(rect.width),
        x: Math.round(rect.x),
        y: Math.round(rect.y),
      })
    : "";
