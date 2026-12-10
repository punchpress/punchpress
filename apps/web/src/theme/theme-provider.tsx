import { createContext, type ReactNode, useContext, useState } from "react";
import type { PunchColorScheme } from "@/embed/types";

const THEME_STORAGE_KEY = "punchpress-theme";

export type ThemePreference = PunchColorScheme;

const ThemePreferenceContext = createContext<{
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

// The standalone app's stored theme preference. `<PunchPress colorScheme>`
// applies it; embedding hosts own their own preference.
export const ThemePreferenceProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [theme, setThemeState] = useState<ThemePreference>(getStoredTheme);
  const setTheme = (nextTheme: ThemePreference) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    setThemeState(nextTheme);
  };

  return (
    <ThemePreferenceContext.Provider value={{ setTheme, theme }}>
      {children}
    </ThemePreferenceContext.Provider>
  );
};

export const useThemePreference = () => {
  return useContext(ThemePreferenceContext);
};
