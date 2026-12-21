import { useLayoutEffect, useState } from "react";
import { useEditor } from "./use-editor";

export const useFitArea = () => {
  const editor = useEditor();
  const [area, setArea] = useState({ x: 0, y: 0, width: 0, height: 0 });
  useLayoutEffect(() => {
    const host = editor.hostRef;
    if (!host) return;
    const update = () => {
      const rect = editor.getViewportFitArea?.();
      if (rect) setArea(rect);
    };
    const observer = new ResizeObserver(update);
    observer.observe(host);
    for (const panel of host
      .closest("[data-designer-content]")
      ?.querySelectorAll(
        "aside, [data-titlebar], .studio-dock, .navigator-map"
      ) ?? [])
      observer.observe(panel);
    update();
    return () => observer.disconnect();
  }, [editor]);
  return area;
};
