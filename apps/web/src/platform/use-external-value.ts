import { type RefObject, useEffect, useEffectEvent } from "react";

export const useExternalValue = <Value>(
  value: Value | undefined,
  lastEmittedRef: RefObject<Value | null>,
  onExternalValue: (value: Value) => void
) => {
  const adopt = useEffectEvent(onExternalValue);

  useEffect(() => {
    if (value === undefined) {
      return;
    }

    if (value === lastEmittedRef.current) {
      lastEmittedRef.current = null;
      return;
    }

    adopt(value);
  }, [lastEmittedRef, value]);
};
