import { type RefObject, useCallback, useMemo, useRef, useState } from "react";
import { notifyLayerListScroll } from "@/editor-react/layer-scroll-activity";
import { useAppliedValue } from "@/editor-react/use-applied-value";
import { useMeasuredElement } from "@/editor-react/use-measured-element";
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
  const viewportHeight = useMeasuredElement(
    viewportRef,
    0,
    (element) => element.clientHeight,
    open
  );
  const layout = useMemo(
    () => ({ offsets, viewportHeight }),
    [offsets, viewportHeight]
  );
  const [windowRange, setWindowRange] = useState<VirtualWindow>(() =>
    virtualRange(offsets, 0, 0)
  );

  useAppliedValue(layout, () => {
    const currentScrollTop = viewportRef.current?.scrollTop ?? 0;
    scrollTopRef.current = currentScrollTop;
    setWindowRange((current) => {
      const next = virtualRange(offsets, currentScrollTop, viewportHeight);
      return current.startIndex === next.startIndex &&
        current.endIndex === next.endIndex
        ? current
        : next;
    });
  });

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
