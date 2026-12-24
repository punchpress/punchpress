import { type ReactNode, useRef } from "react";
import { useBeforeEveryPaint } from "@/editor-react/use-before-every-paint";
import { useEditor } from "../../../editor-react/use-editor";
import { useElementSize } from "../../../platform/use-element-size";
import { useCommentDismissal } from "./use-comment-dismissal";

const OFFSET_X = 32;
const EDGE_PX = 8;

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
  useCommentDismissal(ref);
  useElementSize(editor.hostRef);

  useBeforeEveryPaint(() => {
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
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- keeps typing inside the card away from window shortcuts
    <div
      aria-label={label}
      className="bg-popover text-popover-foreground pointer-events-auto absolute flex w-72 flex-col rounded-(--surface-radius) border text-(length:--chrome-text) shadow-lg/5 not-dark:bg-clip-padding"
      data-comment-popover=""
      onKeyDown={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
      ref={ref}
      role="dialog"
    >
      {children}
    </div>
  );
};
