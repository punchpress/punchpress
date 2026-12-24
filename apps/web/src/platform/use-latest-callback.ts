import { useCallback, useInsertionEffect, useRef } from "react";

// WARNING: React 19.2.4 never refreshes useEffectEvent inside memo() or forwardRef components; it keeps calling the first render's closure, so hooks any component may use need this instead (seen 2026-12).
export const useLatestCallback = <Args extends unknown[], Result>(
  callback: (...args: Args) => Result
) => {
  const latestRef = useRef(callback);

  useInsertionEffect(() => {
    latestRef.current = callback;
  });

  return useCallback((...args: Args) => latestRef.current(...args), []);
};
