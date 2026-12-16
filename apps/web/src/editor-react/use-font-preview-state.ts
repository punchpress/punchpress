import type {
  LocalFontDescriptor,
  LocalFontOption,
} from "@punchpress/punch-schema";
import { useCallback, useSyncExternalStore } from "react";
import { useEditor } from "./use-editor";

type FontInput = LocalFontDescriptor | LocalFontOption;
type FontPreviewState = "error" | "idle" | "loading" | "ready";

const EMPTY_SUBSCRIBE = () => () => undefined;

export const useFontPreviewState = (
  font: FontInput | null | undefined
): FontPreviewState | null => {
  const editor = useEditor();
  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      if (!font) {
        return EMPTY_SUBSCRIBE();
      }
      return editor.nodes.fonts.subscribeFontState(font, onStoreChange);
    },
    [editor, font]
  );
  const getSnapshot = useCallback((): FontPreviewState | null => {
    if (!font) {
      return null;
    }
    return editor.nodes.fonts.getPreviewState(font);
  }, [editor, font]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
};
