import { useEffect, useState } from "react";

export interface ElementSize {
  height: number;
  width: number;
}

export const useElementSize = (element: HTMLElement | null): ElementSize => {
  const [size, setSize] = useState<ElementSize>(() => ({
    height: element?.clientHeight ?? 0,
    width: element?.clientWidth ?? 0,
  }));

  useEffect(() => {
    if (!element) {
      setSize({ height: 0, width: 0 });
      return;
    }

    const updateSize = () => {
      setSize((current) => {
        const nextWidth = element.clientWidth;
        const nextHeight = element.clientHeight;
        if (current.width === nextWidth && current.height === nextHeight) {
          return current;
        }
        return { height: nextHeight, width: nextWidth };
      });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  return size;
};
