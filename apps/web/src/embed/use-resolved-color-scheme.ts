import { useLayoutEffect, useState } from "react";
import type { ResolvedColorScheme } from "./theme-context";
import type { PunchColorScheme } from "./types";

const DARK_QUERY = "(prefers-color-scheme: dark)";

export const useResolvedColorScheme = (
  colorScheme: PunchColorScheme,
  container: HTMLElement | null
): ResolvedColorScheme => {
  const [systemScheme, setSystemScheme] =
    useState<ResolvedColorScheme>("light");
  const view = container?.ownerDocument.defaultView;

  useLayoutEffect(() => {
    if (colorScheme !== "system" || !view) {
      return;
    }

    const mediaQuery = view.matchMedia(DARK_QUERY);
    const sync = () => {
      setSystemScheme(mediaQuery.matches ? "dark" : "light");
    };

    sync();
    mediaQuery.addEventListener("change", sync);
    return () => {
      mediaQuery.removeEventListener("change", sync);
    };
  }, [colorScheme, view]);

  return colorScheme === "system" ? systemScheme : colorScheme;
};
