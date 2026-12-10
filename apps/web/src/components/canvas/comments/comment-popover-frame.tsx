import { type ReactNode, useLayoutEffect, useRef } from "react";
import { useEditor } from "../../../editor-react/use-editor";

const OFFSET_X = 32;
const EDGE_PX = 8;

// A floating card beside a pin, kept inside the canvas. It owns the keyboard
// while focused, so typing and Backspace never reach canvas shortcuts;
// Escape closes it.
export const CommentPopoverFrame = ({
  children,
  label,
  point,
}: {
  children: ReactNode;
  label: string;
  point: { left: number; top: number };
}) => {
  const editor = useEditor();
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const host = editor.hostRef;

    if (!(element && host)) {
      return;
    }

    const maxLeft = host.clientWidth - element.offsetWidth - EDGE_PX;
    const maxTop = host.clientHeight - element.offsetHeight - EDGE_PX;
    element.style.left = `${Math.max(EDGE_PX, Math.min(point.left + OFFSET_X, maxLeft))}px`;
    element.style.top = `${Math.max(EDGE_PX, Math.min(point.top - 28, maxTop))}px`;
  });

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: keeps typing inside the card away from window shortcuts
    <div
      aria-label={label}
      className="text-(length:--chrome-text) pointer-events-auto absolute flex w-72 flex-col rounded-(--surface-radius) border bg-popover not-dark:bg-clip-padding text-popover-foreground shadow-lg/5"
      data-comment-popover=""
      onKeyDown={(event) => {
        event.stopPropagation();

        if (event.key === "Escape") {
          editor.closeComments();
        }
      }}
      onKeyUp={(event) => event.stopPropagation()}
      ref={ref}
      role="dialog"
    >
      {children}
    </div>
  );
};
