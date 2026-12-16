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
const colorKey = "punchpress.selectionColor";
const THEME_STORAGE_KEY = "punchpress-theme";

export type ThemePreference = PunchColorScheme;

const ThemePreferenceContext = createContext<{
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
      value={{ setTheme, theme, selectionColor, setSelectionColor }}
    >
      {children}
    </ThemePreferenceContext.Provider>
  );
};

export const useThemePreference = () => {
  return useContext(ThemePreferenceContext);
};
