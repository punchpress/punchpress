import { type RefObject, useLayoutEffect, useState } from "react";
import { useLatestCallback } from "@/platform/use-latest-callback";
import { isStructurallyEqual } from "./is-structurally-equal";

export const useMeasuredElement = <Value>(
  target: HTMLElement | RefObject<HTMLElement | null>,
  initial: Value,
  read: (element: HTMLElement) => Value,
  enabled = true
) => {
  const [value, setValue] = useState(initial);
  const measure = useLatestCallback(read);

  useLayoutEffect(() => {
    const element = "current" in target ? target.current : target;

    if (!(enabled && element)) {
      return;
    }

    const update = () => {
      const next = measure(element);
      setValue((current) =>
        isStructurallyEqual(current, next) ? current : next
      );
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled, measure, target]);

  return value;
};
