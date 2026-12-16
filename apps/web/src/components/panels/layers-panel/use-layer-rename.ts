import { useLayoutEffect, useRef, useState } from "react";
import { useEditor } from "../../../editor-react/use-editor";

export const useLayerRename = (
  nodeId: string,
  label: string | undefined,
  controlledRenaming = false,
  onRenamingChange?: (nodeId: string | null) => void
) => {
  const editor = useEditor();
  const inputRef = useRef<HTMLInputElement>(null);
  const [localRenaming, setLocalRenaming] = useState(false);
  const [value, setValue] = useState("");
  const isRenaming = controlledRenaming || localRenaming;

  useLayoutEffect(() => {
    if (label === undefined) {
      return;
    }

    if (!isRenaming) {
      setValue(label);
      return;
    }

    inputRef.current?.focus({ preventScroll: true });
    inputRef.current?.select();
  }, [isRenaming, label]);

  const stopRenaming = () => {
    setLocalRenaming(false);
    if (controlledRenaming) {
      onRenamingChange?.(null);
    }
  };

  const commit = () => {
    editor.nodes.renameLayer(nodeId, value);
    stopRenaming();
  };

  const cancel = () => {
    setValue(label ?? "");
    stopRenaming();
  };

  return {
    inputProps: {
      onBlur: commit,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
        setValue(event.target.value),
      onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => {
        if (event.nativeEvent.isComposing) return;
        event.stopPropagation();
        if (event.key === "Enter") {
          commit();
        }

        if (event.key === "Escape") {
          cancel();
        }
      },
      onPointerDown: (event: React.PointerEvent) => event.stopPropagation(),
      ref: inputRef,
      value,
    },
    isRenaming,
    start: () => {
      window.requestAnimationFrame(() => {
        setLocalRenaming(true);
      });
    },
  };
};
