import { useMemo, useState } from "react";
import { useEditor } from "@/editor-react/use-editor";
import type { ExportSource } from "./export-plan";

export const useExportSources = (ids: string[]) => {
  const editor = useEditor();
  const [frames] = useState(() =>
    editor.nodes.all.flatMap((node): ExportSource[] =>
      node.type === "artboard" && node.visible !== false
        ? [
            {
              ids: [node.id],
              name: node.name || "Frame",
              hasBackground: Boolean(node.background),
              size: { width: node.width, height: node.height },
            },
          ]
        : []
    )
  );
  const [selected] = useState(() =>
    frames.filter((frame) => ids.includes(frame.ids[0]))
  );
  const [selection] = useState<ExportSource>(() => ({
    ids,
    name:
      ids.length === 1
        ? "Selected layer"
        : "Selection · " + ids.length + " layers",
    hasBackground: selected.some((frame) => frame.hasBackground),
  }));
  const [checked, setChecked] = useState(() =>
    selected.length > 1 ? selected : frames
  );
  const [key, setKey] = useState(() =>
    selected.length === ids.length
      ? selected.length > 1
        ? "batch"
        : String(frames.indexOf(selected[0]))
      : "selection"
  );
  const batch = key === "batch";
  const targets = useMemo(() => {
    if (batch) return checked;
    return [key === "selection" ? selection : frames[Number(key)]];
  }, [batch, checked, frames, key, selection]);
  const [focus, setFocus] = useState<ExportSource>();
  const reference = targets[0] ?? frames[0] ?? selection;
  const options = [
    ...(selected.length !== 1 || ids.length > 1
      ? [{ label: selection.name, value: "selection" }]
      : []),
    ...(frames.length > 1
      ? [{ label: "Frames · " + checked.length + " selected", value: "batch" }]
      : []),
    ...frames.map((frame, index) => ({
      label: frame.name,
      value: String(index),
    })),
  ];
  const toggle = (frame: ExportSource) =>
    setChecked((current) =>
      current.includes(frame)
        ? current.filter((item) => item !== frame)
        : frames.filter((item) => item === frame || current.includes(item))
    );
  return {
    frames,
    targets,
    batch,
    options,
    key,
    setKey,
    toggle,
    reference,
    active: focus && targets.includes(focus) ? focus : reference,
    setFocus,
    hasBackground: targets.some((frame) => frame.hasBackground),
  };
};
export type ExportSources = ReturnType<typeof useExportSources>;
