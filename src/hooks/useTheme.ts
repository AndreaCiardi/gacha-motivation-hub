import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

import { runInkThemeTransition, type InkOrigin } from "@/lib/inkTransition";

export type Theme = "light" | "dark";

const THEME_STORAGE_KEY = "gacha.theme";

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
    if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
      return "dark";
    }
  } catch {
    // Ignore storage access errors
  }
  return "light";
}

function applyThemeToDom(next: Theme) {
  document.documentElement.classList.toggle("dark", next === "dark");
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage access errors
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const toggleTheme = useCallback(
    (options?: { origin?: InkOrigin; reducedMotion?: boolean }) => {
      const nextTheme: Theme = theme === "dark" ? "light" : "dark";
      const commitTheme = () => {
        applyThemeToDom(nextTheme);
        flushSync(() => {
          setTheme(nextTheme);
        });
      };

      if (!options?.origin) {
        commitTheme();
        return;
      }

      runInkThemeTransition({
        origin: options.origin,
        reducedMotion: options.reducedMotion ?? false,
        targetTheme: nextTheme,
        commitTheme,
      });
    },
    [theme],
  );

  return { theme, toggleTheme };
}
