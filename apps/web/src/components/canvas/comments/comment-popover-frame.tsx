import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useEditor } from "../../../editor-react/use-editor";
import { useCommentDismissal } from "./use-comment-dismissal";

const OFFSET_X = 32;
const EDGE_PX = 8;

// A floating card beside a pin, kept inside the canvas as it resizes. It
// owns the keyboard while focused, so typing and Backspace never reach
// canvas shortcuts; Escape or a press outside closes it.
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
  useRenderOnResize(editor.hostRef);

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

const useRenderOnResize = (element: HTMLElement | null) => {
  const [, setRevision] = useState(0);

  useEffect(() => {
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() =>
      setRevision((revision) => revision + 1)
    );
    observer.observe(element);

    return () => observer.disconnect();
  }, [element]);
};
