import { useCallback, useInsertionEffect, useRef } from "react";

// WARNING: Apps that embed @punchpress/react may run React 19.2, whose useEffectEvent keeps calling the first render's closure inside memo() and forwardRef components. React 19.3.0 fixed it (seen 2026-12).
export const useLatestCallback = <Args extends unknown[], Result>(
  callback: (...args: Args) => Result
) => {
  const latestRef = useRef(callback);

  useInsertionEffect(() => {
    latestRef.current = callback;
  });

  return useCallback((...args: Args) => latestRef.current(...args), []);
};
