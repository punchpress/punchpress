import { getCommentAuthorName, isAgentAuthorId } from "@punchpress/engine";
import { useEditor } from "../../../editor-react/use-editor";
import { useCommentRevision } from "./use-comment-pins";

// A thread's comments, oldest first, each with its author and an Agent badge
// for agent replies.
export const ThreadCommentList = ({ threadId }: { threadId: string }) => {
  const editor = useEditor();
  useCommentRevision();
  const comments = editor.getThreadComments(threadId);

  return (
    <ol
      className="flex max-h-72 flex-col gap-3 overflow-y-auto px-3 py-2.5"
      data-comment-scroll=""
    >
      {comments.map((comment) => (
        <li className="flex flex-col gap-0.5" key={comment.id}>
          <div className="flex items-center gap-1.5">
            <span className="font-semibold">
              {getCommentAuthorName(editor, comment)}
            </span>
            {isAgentAuthorId(comment.authorId) ? (
              <span className="rounded-(--chrome-radius) bg-(--info)/14 px-1 font-medium text-(--info-foreground) text-[10px] uppercase tracking-wide">
                Agent
              </span>
            ) : null}
          </div>
          <p className="whitespace-pre-wrap break-words text-foreground/90">
            {comment.body}
          </p>
        </li>
      ))}
    </ol>
  );
};
