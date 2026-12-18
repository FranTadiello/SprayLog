import { createContext } from "react";

export type Theme = "normal" | "contrast";

export const THEME_STORAGE_KEY = "spraylog:theme";

export interface ThemeContextValue {
  theme: Theme;
  isContrast: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

export const ThemeContext = createContext<ThemeContextValue | null>(null);
