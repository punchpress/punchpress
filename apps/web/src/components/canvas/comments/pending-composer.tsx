import type { Editor } from "@punchpress/engine";
import { useEditor } from "../../../editor-react/use-editor";
import { useEditorValue } from "../../../editor-react/use-editor-value";
import { CommentComposer } from "./comment-composer";
import { CommentPopoverFrame } from "./comment-popover-frame";
import { useAnchorHostPoint } from "./use-comment-pins";

export const PendingComposer = () => {
  const editor = useEditor();
  const anchor = useEditorValue(selectPendingAnchor);
  const point = useAnchorHostPoint(anchor);

  if (!(anchor && point)) {
    return null;
  }

  return (
    <>
      <span
        aria-hidden="true"
        className="bg-foreground/80 ring-background absolute size-6 rounded-full rounded-bl-none shadow-md ring-2"
        style={{ left: point.left, top: point.top - 24 }}
      />
      <CommentPopoverFrame label="New comment" point={point}>
        <CommentComposer
          label="Post comment"
          onSubmit={(body) => {
            editor.collaboration.postComment(anchor, body);
            editor.collaboration.closeComments();
          }}
          placeholder="Add a comment"
        />
      </CommentPopoverFrame>
    </>
  );
};

const selectPendingAnchor = (
  _: Editor,
  state: ReturnType<Editor["getState"]>
) => state.comments.pending?.anchor ?? null;
