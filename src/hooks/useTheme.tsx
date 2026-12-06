import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { readThemePreference, writeThemePreference } from "../services/preferences";
import type { Theme } from "../types";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getBootstrappedTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getBootstrappedTheme);
  const [hydrated, setHydrated] = useState(false);
  const hasLocalChangeRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    void readThemePreference()
      .then((stored) => {
        if (cancelled || !stored) return;
        // Do not override a user change that happened before hydration completed.
        if (!hasLocalChangeRef.current) {
          setTheme(stored);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHydrated(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;

    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    themeColor?.setAttribute("content", theme === "dark" ? "#0F100E" : "#D6CFBC");

    // Avoid overwriting persisted native-store preference with the bootstrap default
    // before we've read the real stored value.
    if (!hydrated) return;

    void writeThemePreference(theme).catch(() => {
      // The app remains usable if persistence is unavailable (for example,
      // restricted storage). The in-memory theme still applies for this session.
    });
  }, [theme, hydrated]);

  const setThemeAndMark = useCallback((nextTheme: Theme) => {
    hasLocalChangeRef.current = true;
    setTheme(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    hasLocalChangeRef.current = true;
    setTheme((current) => (current === "light" ? "dark" : "light"));
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme: setThemeAndMark, toggleTheme }),
    [theme, setThemeAndMark, toggleTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
