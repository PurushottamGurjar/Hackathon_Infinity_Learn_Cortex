import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { applyThemeVars, getTheme, THEME_LIST } from './themes';

const ThemeContext = createContext(null);

const STORAGE_KEY = 'cortex-theme-v2';

export function ThemeProvider({ children, defaultTheme = 'infinity' }) {
  const [themeId, setThemeId] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || defaultTheme;
    } catch {
      return defaultTheme;
    }
  });

  const theme = useMemo(() => getTheme(themeId), [themeId]);

  useEffect(() => {
    applyThemeVars(theme);
    try {
      // Persist resolved theme so removed theme ids fall back cleanly
      localStorage.setItem(STORAGE_KEY, theme.id);
      if (themeId !== theme.id) setThemeId(theme.id);
    } catch {
      /* ignore */
    }
  }, [theme, themeId]);

  const value = useMemo(
    () => ({
      theme,
      themeId: theme.id,
      themes: THEME_LIST,
      setTheme: setThemeId,
    }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
