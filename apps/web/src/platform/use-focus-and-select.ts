import { type RefObject, useLayoutEffect } from "react";

export const useFocusAndSelect = (
  inputRef: RefObject<HTMLInputElement | null>,
  active: boolean,
  { preventScroll = false }: { preventScroll?: boolean } = {}
) => {
  useLayoutEffect(() => {
    if (!active) {
      return;
    }

    inputRef.current?.focus({ preventScroll });
    inputRef.current?.select();
  }, [active, inputRef, preventScroll]);
};
