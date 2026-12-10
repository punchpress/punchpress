import { createContext, useContext } from "react";

export type ResolvedColorScheme = "light" | "dark";

export const ColorSchemeContext = createContext<ResolvedColorScheme>("light");

export const useColorScheme = () => {
  return useContext(ColorSchemeContext);
};
