import { HugeiconsIcon } from "@hugeicons/react";
import { RedoIcon, UndoIcon } from "@hugeicons-pro/core-stroke-rounded";
import { Button } from "@/components/ui/button";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";

export const HistoryButtons = () => {
  const editor = useEditor();
  const canUndo = useEditorValue((activeEditor) => activeEditor.canUndo);
  const canRedo = useEditorValue((activeEditor) => activeEditor.canRedo);

  return (
    <>
      <Button
        aria-label="Undo"
        disabled={!canUndo}
        onClick={() => editor.undo()}
        size="icon-toolbar"
        title="Undo (⌘Z)"
        variant="ghost"
      >
        <HugeiconsIcon color="currentColor" icon={UndoIcon} strokeWidth={1.8} />
      </Button>
      <Button
        aria-label="Redo"
        disabled={!canRedo}
        onClick={() => editor.redo()}
        size="icon-toolbar"
        title="Redo (⇧⌘Z)"
        variant="ghost"
      >
        <HugeiconsIcon color="currentColor" icon={RedoIcon} strokeWidth={1.8} />
      </Button>
    </>
  );
};
