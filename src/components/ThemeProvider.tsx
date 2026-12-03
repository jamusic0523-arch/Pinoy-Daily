"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type ThemeMode = "auto" | "light" | "dark";

type ThemeContextType = {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  resolvedTheme: "light" | "dark";
};

const ThemeContext = createContext<ThemeContextType | null>(null);

const STORAGE_KEY = "pinoy-daily-theme";

function getTimeBasedTheme(): "light" | "dark" {
  const hour = Number(
    new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(new Date())
  );

  return hour >= 6 && hour < 18 ? "light" : "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("auto");
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved === "auto" || saved === "light" || saved === "dark") {
      setModeState(saved);
    }

    const updateTheme = () => {
      const savedMode = localStorage.getItem(STORAGE_KEY);
      const currentMode =
        savedMode === "light" || savedMode === "dark" || savedMode === "auto"
          ? savedMode
          : "auto";

      const nextTheme =
        currentMode === "auto" ? getTimeBasedTheme() : currentMode;

      setResolvedTheme(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
    };

    updateTheme();
    const interval = window.setInterval(updateTheme, 60_000);

    return () => window.clearInterval(interval);
  }, []);

  const setMode = useCallback((nextMode: ThemeMode) => {
    localStorage.setItem(STORAGE_KEY, nextMode);
    setModeState(nextMode);

    const nextTheme =
      nextMode === "auto" ? getTimeBasedTheme() : nextMode;

    setResolvedTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
  }, []);

  return (
    <ThemeContext.Provider value={{ mode, setMode, resolvedTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }

  return context;
}