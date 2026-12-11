import {
  CheckIcon,
  CloseIcon,
  DeleteIcon,
  ResetIcon,
} from "@/components/icons/editing";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import { CommentComposer } from "./comment-composer";
import { CommentPopoverFrame } from "./comment-popover-frame";
import { ThreadCommentList } from "./thread-comment-list";
import type { HostPin } from "./use-comment-pins";

const STATUS_CHIPS = {
  fixed: {
    className: "bg-(--success)/14 text-(--success-foreground)",
    label: "Fixed, review",
  },
  fixing: {
    className: "bg-(--warning)/14 text-(--warning-foreground)",
    label: "Fixing",
  },
  open: null,
  resolved: { className: "bg-muted text-muted-foreground", label: "Resolved" },
};

// The open thread: its comments, a reply box, Resolve or Reopen, Delete.
// A just-resolved thread stays open until closed; it takes no replies until
// reopened.
export const ThreadPopover = ({ pin }: { pin: HostPin }) => {
  const editor = useEditor();
  const threadId = pin.thread.id;
  const chip = STATUS_CHIPS[pin.status];
  const isResolved = pin.status === "resolved";

  return (
    <CommentPopoverFrame label={`Comment ${pin.number}`} point={pin}>
      <div className="flex items-center gap-1 border-b px-2 py-1.5">
        <span className="px-1 font-semibold tabular-nums">#{pin.number}</span>
        {chip ? (
          <span
            className={cn(
              "rounded-(--chrome-radius) px-1.5 py-px font-medium text-[11px]",
              chip.className
            )}
            data-comment-status={pin.status}
          >
            {chip.label}
          </span>
        ) : null}
        <span className="flex-1" />
        <Button
          onClick={() =>
            isResolved
              ? editor.reopenThread(threadId)
              : editor.resolveThread(threadId)
          }
          variant="ghost"
        >
          {isResolved ? <ResetIcon /> : <CheckIcon />}
          {isResolved ? "Reopen" : "Resolve"}
        </Button>
        <Button
          aria-label="Delete thread"
          onClick={() => {
            editor.deleteThread(threadId);
            editor.closeComments();
          }}
          size="icon-chrome"
          title="Delete thread"
          variant="ghost"
        >
          <DeleteIcon />
        </Button>
        <Button
          aria-label="Close"
          onClick={() => editor.closeComments()}
          size="icon-chrome"
          title="Close"
          variant="ghost"
        >
          <CloseIcon />
        </Button>
      </div>
      <ThreadCommentList threadId={threadId} />
      {isResolved ? null : (
        <div className="border-t">
          <CommentComposer
            label="Reply"
            onSubmit={(body) => editor.postComment({ threadId }, body)}
            placeholder="Reply"
          />
        </div>
      )}
    </CommentPopoverFrame>
  );
};
