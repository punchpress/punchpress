import { RedoIcon, UndoIcon } from "@/components/icons/editing";
import { Icon } from "@/components/icons/icon";
import { Button } from "@/components/ui/button";
import { feedback } from "@/sound/interface-audio";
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
        onClick={() => {
          editor.undo();
          feedback("clack");
        }}
        size="icon-toolbar"
        title="Undo (⌘Z)"
        variant="ghost"
      >
        <Icon color="currentColor" icon={UndoIcon} strokeWidth={1.8} />
      </Button>
      <Button
        aria-label="Redo"
        disabled={!canRedo}
        onClick={() => {
          editor.redo();
          feedback("clack");
        }}
        size="icon-toolbar"
        title="Redo (⇧⌘Z)"
        variant="ghost"
      >
        <Icon color="currentColor" icon={RedoIcon} strokeWidth={1.8} />
      </Button>
    </>
  );
};
