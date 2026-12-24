import { type RefObject, useEffect } from "react";
import { useLatestCallback } from "./use-latest-callback";

export const useExternalValue = <Value>(
  value: Value | undefined,
  lastEmittedRef: RefObject<Value | null>,
  onExternalValue: (value: Value) => void
) => {
  const adopt = useLatestCallback(onExternalValue);

  useEffect(() => {
    if (value === undefined) {
      return;
    }

    if (value === lastEmittedRef.current) {
      lastEmittedRef.current = null;
      return;
    }

    adopt(value);
  }, [adopt, lastEmittedRef, value]);
};
