import { createContext, type ReactNode, useContext, useState } from "react";
import type { PunchColorScheme } from "@/embed/types";

export const selectionColors = [
  "Blue",
  "Violet",
  "Pink",
  "Orange",
  "Green",
  "Teal",
] as const;
type SelectionColor = (typeof selectionColors)[number];
export const navigatorStyles = ["Miniature", "Pixel art"] as const;
type NavigatorStyle = (typeof navigatorStyles)[number];
const navigatorKey = "punchpress.navigator.style";
const colorKey = "punchpress.selectionColor";
const THEME_STORAGE_KEY = "punchpress-theme";

export type ThemePreference = PunchColorScheme;

const ThemePreferenceContext = createContext<{
  navigatorStyle: NavigatorStyle;
  setNavigatorStyle: (style: NavigatorStyle) => void;
  selectionColor: SelectionColor;
  setSelectionColor: (value: SelectionColor) => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
} | null>(null);

const getStoredTheme = (): ThemePreference => {
  if (typeof window === "undefined") {
    return "system";
  }

  const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (
    storedTheme === "dark" ||
    storedTheme === "light" ||
    storedTheme === "system"
  ) {
    return storedTheme;
  }

  return "system";
};

export const ThemePreferenceProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [navigatorStyle, changeNavigatorStyle] = useState<NavigatorStyle>(() =>
    typeof window !== "undefined" &&
    window.localStorage.getItem(navigatorKey) === "Pixel art"
      ? "Pixel art"
      : "Miniature"
  );
  const setNavigatorStyle = (style: NavigatorStyle) => {
    window.localStorage.setItem(navigatorKey, style);
    changeNavigatorStyle(style);
  };
  const [selectionColor, changeColor] = useState<SelectionColor>(() =>
    typeof window === "undefined"
      ? "Blue"
      : (selectionColors.find(
          (value) => value === window.localStorage.getItem(colorKey)
        ) ?? "Blue")
  );
  const setSelectionColor = (value: SelectionColor) => {
    window.localStorage.setItem(colorKey, value);
    changeColor(value);
  };
  const [theme, setThemeState] = useState<ThemePreference>(getStoredTheme);
  const setTheme = (nextTheme: ThemePreference) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    setThemeState(nextTheme);
  };

  return (
    <ThemePreferenceContext.Provider
      value={{
        setTheme,
        theme,
        selectionColor,
        setSelectionColor,
        navigatorStyle,
        setNavigatorStyle,
      }}
    >
      {children}
    </ThemePreferenceContext.Provider>
  );
};

export const useThemePreference = () => {
  return useContext(ThemePreferenceContext);
};
