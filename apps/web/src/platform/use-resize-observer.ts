import { useEffect, useEffectEvent } from "react";

export const useResizeObserver = (
  target: Element | null | undefined,
  onResize: () => void,
  getExtraTargets?: (
    element: Element
  ) => readonly (Element | null | undefined)[]
) => {
  const handleResize = useEffectEvent(onResize);
  const resolveExtraTargets = useEffectEvent(
    (element: Element) => getExtraTargets?.(element) ?? []
  );

  useEffect(() => {
    if (!(target && typeof ResizeObserver !== "undefined")) {
      return;
    }

    const observer = new ResizeObserver(() => {
      handleResize();
    });

    observer.observe(target);

    for (const extraTarget of resolveExtraTargets(target)) {
      if (extraTarget) {
        observer.observe(extraTarget);
      }
    }

    return () => observer.disconnect();
  }, [target]);
};
