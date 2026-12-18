import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { ThemeContext, THEME_STORAGE_KEY, type Theme } from "./themeContext";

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
