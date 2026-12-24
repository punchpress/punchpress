import { useEffectEvent, useLayoutEffect } from "react";

export const useAppliedValue = <Value>(
  value: Value,
  apply: (value: Value) => void
) => {
  const onChange = useEffectEvent(apply);

  useLayoutEffect(() => {
    onChange(value);
  }, [value]);
};
