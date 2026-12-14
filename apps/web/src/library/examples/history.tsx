import { HistoryButtons } from "@/components/layouts/studio/history-buttons";
import { Button } from "@/components/ui/button";
import { useEditor } from "@/editor-react/use-editor";
import { useEditorValue } from "@/editor-react/use-editor-value";

export const Example = () => {
  const editor = useEditor();
  const count = useEditorValue((e) => e.nodes.all.length);
  return (
    <>
      <Button onClick={() => editor.nodes.addShape({ x: 200, y: 200 }, "star")}>
        Add star
      </Button>
      <HistoryButtons />
      <span>{Number(count)} layers</span>
    </>
  );
};
