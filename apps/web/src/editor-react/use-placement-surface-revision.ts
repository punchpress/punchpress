import { useLayoutEffect, useState } from "react";
import { useEditor } from "./use-editor";

export const usePlacementSurfaceRevision = () => {
  const editor = useEditor();
  const [revision, setRevision] = useState(0);

  useLayoutEffect(
    () =>
      editor.nodes.subscribePlacementSurface(() => {
        setRevision((current) => current + 1);
      }),
    [editor]
  );

  return revision;
};
