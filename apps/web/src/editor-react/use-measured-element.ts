import {
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useState,
} from "react";
import { isStructurallyEqual } from "./is-structurally-equal";

export const useMeasuredElement = <Value>(
  target: HTMLElement | RefObject<HTMLElement | null>,
  initial: Value,
  read: (element: HTMLElement) => Value,
  enabled = true
) => {
  const [value, setValue] = useState(initial);
  const measure = useEffectEvent(read);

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
  }, [enabled, target]);

  return value;
};
