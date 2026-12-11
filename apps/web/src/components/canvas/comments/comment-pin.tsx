import { CheckIcon } from "@/components/icons/editing";

import { cn } from "@/lib/utils";
import { useEditor } from "../../../editor-react/use-editor";
import type { HostPin } from "./use-comment-pins";

const STATUS_CLASSES = {
  fixed: "bg-(--success) text-white",
  fixing: "bg-(--warning) text-white",
  open: "bg-foreground text-background",
  resolved: "bg-muted text-muted-foreground",
};

const STATUS_LABELS = {
  fixed: "fixed, ready for review",
  fixing: "being fixed",
  open: "open",
  resolved: "resolved",
};

// A numbered speech-bubble pin whose tail (bottom-left corner) marks the
// spot. Fixing pins spin a ring; fixed pins turn green for review.
export const CommentPin = ({
  isOpen,
  pin,
}: {
  isOpen: boolean;
  pin: HostPin;
}) => {
  const editor = useEditor();

  return (
    <button
      aria-label={`Comment ${pin.number}, ${STATUS_LABELS[pin.status]}`}
      aria-pressed={isOpen}
      className={cn(
        "pointer-events-auto absolute flex size-6 cursor-pointer items-center justify-center rounded-full rounded-bl-none font-semibold text-[11px] tabular-nums shadow-md ring-2 ring-background",
        STATUS_CLASSES[pin.status],
        isOpen && "ring-(--canvas-selected)"
      )}
      data-comment-pin={pin.number}
      data-status={pin.status}
      onClick={() => editor.openThread(isOpen ? null : pin.thread.id)}
      style={{ left: pin.left, top: pin.top - 24 }}
      type="button"
    >
      {pin.status === "resolved" ? (
        <CheckIcon className="size-3.5" strokeWidth={2.5} />
      ) : (
        pin.number
      )}
      {pin.status === "fixing" ? (
        <span
          aria-hidden="true"
          className="absolute -inset-1 animate-spin rounded-full border-(--warning) border-2 border-t-transparent"
        />
      ) : null}
    </button>
  );
};
