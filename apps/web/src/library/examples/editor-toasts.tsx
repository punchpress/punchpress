import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  closeEditorToast,
  showEditorToast,
} from "@/components/ui/editor-toasts";
import { useEditor } from "@/editor-react/use-editor";

export const Example = () => {
  const editor = useEditor();
  const [id, setId] = useState<string>();
  return (
    <>
      <Button
        onClick={() => {
          closeEditorToast(editor, id);
          setId(
            showEditorToast(editor, {
              message: "Preparing artwork…",
              type: "loading",
              timeout: 0,
            })
          );
        }}
      >
        Start
      </Button>
      <Button
        disabled={!id}
        onClick={() => {
          closeEditorToast(editor, id);
          setId(undefined);
        }}
        variant="outline"
      >
        Dismiss
      </Button>
    </>
  );
};
