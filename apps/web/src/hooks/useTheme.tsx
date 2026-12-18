import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type Theme = "normal" | "contrast";

export const THEME_STORAGE_KEY = "spraylog:theme";

interface ThemeContextValue {
  theme: Theme;
  isContrast: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readInitialTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "contrast" || stored === "normal") return stored;
  } catch {
    // Storage may be unavailable (private mode); fall through to the media query.
  }
  return window.matchMedia?.("(prefers-contrast: more)").matches ? "contrast" : "normal";
}

function applyTheme(theme: Theme) {
  if (theme === "contrast") document.documentElement.dataset.theme = "contrast";
  else delete document.documentElement.dataset.theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore: the choice still applies for this session.
    }
  }, []);

  const toggleTheme = useCallback(() => setTheme(theme === "contrast" ? "normal" : "contrast"), [theme, setTheme]);

  const value = useMemo(
    () => ({ theme, isContrast: theme === "contrast", setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside <ThemeProvider>");
  return ctx;
}
