import { ResolvedIcon } from "@/components/icons/editing";
import { Toggle } from "@/components/ui/toggle";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";

// Beside the Comment tool while it is active: brings resolved pins back.
export const ShowResolvedCommentsToggle = () => {
  const editor = useEditor();
  const { isCommentTool, showResolved } = useEditorValue(selectState);

  if (!isCommentTool) {
    return null;
  }

  return (
    <Toggle
      aria-label="Show resolved comments"
      onPressedChange={(pressed) => editor.setShowResolvedComments(pressed)}
      pressed={showResolved}
      size="icon-toolbar"
      title="Show resolved comments"
      variant="accent"
    >
      <ResolvedIcon strokeWidth={1.7} />
    </Toggle>
  );
};

const selectState = (
  _: unknown,
  state: { activeTool: string; comments: { showResolved: boolean } }
) => ({
  isCommentTool: state.activeTool === "comment",
  showResolved: state.comments.showResolved,
});
