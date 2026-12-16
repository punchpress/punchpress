import {
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { notifyLayerListScroll } from "@/editor-react/layer-scroll-activity";
import {
  nextVirtualRange,
  virtualRange,
  type VirtualWindow,
} from "./layer-layout";

export const useLayerScrollWindow = ({
  offsets,
  onScroll,
  open,
  viewportRef,
}: {
  offsets: number[];
  onScroll: (scrollTop: number) => void;
  open: boolean;
  viewportRef: RefObject<HTMLDivElement | null>;
}) => {
  const scrollTopRef = useRef(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [windowRange, setWindowRange] = useState<VirtualWindow>(() =>
    virtualRange(offsets, 0, 0)
  );

  useLayoutEffect(() => {
    const viewportElement = viewportRef.current;

    if (!open || !viewportElement) {
      return;
    }

    const updateViewportHeight = () => {
      setViewportHeight(viewportElement.clientHeight);
    };

    updateViewportHeight();

    const resizeObserver = new ResizeObserver(updateViewportHeight);
    resizeObserver.observe(viewportElement);

    return () => {
      resizeObserver.disconnect();
    };
  }, [open, viewportRef]);

  useLayoutEffect(() => {
    const currentScrollTop = viewportRef.current?.scrollTop ?? 0;
    scrollTopRef.current = currentScrollTop;
    setWindowRange((current) => {
      const next = virtualRange(offsets, currentScrollTop, viewportHeight);
      return current.startIndex === next.startIndex &&
        current.endIndex === next.endIndex
        ? current
        : next;
    });
  }, [offsets, viewportHeight, viewportRef]);

  const handleViewportScroll = useCallback(
    (event: React.UIEvent<HTMLDivElement>) => {
      const nextScrollTop = event.currentTarget.scrollTop;
      scrollTopRef.current = nextScrollTop;
      notifyLayerListScroll();
      onScroll(nextScrollTop);
      setWindowRange((current) =>
        nextVirtualRange(current, offsets, nextScrollTop, viewportHeight)
      );
    },
    [offsets, onScroll, viewportHeight]
  );

  return {
    handleViewportScroll,
    scrollTopRef,
    viewportHeight,
    windowRange,
  };
};
