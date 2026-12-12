import { useEffect, useState } from "react";
import { useEditor } from "./use-editor";

export const useViewportChangeRevision = () => {
  const editor = useEditor();
  const [viewportRevision, setViewportRevision] = useState(0);

  useEffect(() => {
    const handleViewportChange = () => {
      setViewportRevision((value) => value + 1);
    };
    editor.onViewportChange = handleViewportChange;

    return () => {
      if (editor.onViewportChange === handleViewportChange) {
        editor.onViewportChange = null;
      }
    };
  }, [editor]);

  return viewportRevision;
};
