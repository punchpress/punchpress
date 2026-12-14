import { useEffect, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import type { Size } from "./export-size";

interface Preview extends Size {
  url: string;
  svg: string;
}
export const useExportPreview = (
  ids: readonly string[],
  transparent: boolean
): { image?: Preview; error?: string; sourceSize?: Size } => {
  const editor = useEditor();
  const [state, setState] = useState<{
    ids: readonly string[];
    transparent: boolean;
    image?: Preview;
    error?: string;
  }>();
  useEffect(() => {
    let disposed = false;
    let url: string | undefined;
    editor.document
      .exportLayers(ids, { transparent })
      .then((image) => {
        if (disposed) return;
        url = URL.createObjectURL(
          new Blob(
            [image.svg.replace("<svg ", '<svg preserveAspectRatio="none" ')],
            { type: "image/svg+xml" }
          )
        );
        setState({ ids, transparent, image: { ...image, url } });
      })
      .catch((error) => {
        if (!disposed)
          setState({
            ids,
            transparent,
            error:
              error instanceof Error
                ? error.message
                : "Could not prepare the export.",
          });
      });
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [editor, ids, transparent]);
  if (state?.ids !== ids) return {};
  const sourceSize = state.image;
  return state.transparent === transparent
    ? { image: state.image, error: state.error, sourceSize }
    : { sourceSize };
};

export const useBlobUrl = (blob?: Blob) => {
  const [state, setState] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setState({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return state?.blob === blob ? state?.url : undefined;
};
