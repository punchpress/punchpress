import { useLayoutEffect } from "react";
import { useLatestCallback } from "@/platform/use-latest-callback";

export const useAppliedValue = <Value>(
  value: Value,
  apply: (value: Value) => void
) => {
  const onChange = useLatestCallback(apply);

  useLayoutEffect(() => {
    onChange(value);
  }, [onChange, value]);
};
