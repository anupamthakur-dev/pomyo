import {
  createContext,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";

export type THEME = "light" | "dark" | "system";

type ThemeContextValue = {
  theme: THEME;
  setTheme: Dispatch<SetStateAction<THEME>>;
  toggleTheme: () => void;
};

const themeContext = createContext<ThemeContextValue | null>(null);
const storageKey = "theme";
const darkModeQuery = "(prefers-color-scheme: dark)";

function getSavedTheme(): THEME {
  try {
    const saved = window.localStorage.getItem(storageKey);

    if (saved === "light" || saved === "dark" || saved === "system") {
      return saved;
    }
  } catch {
    // Storage can be unavailable in some browser configurations.
  }

  return "light";
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<THEME>(getSavedTheme);

  useEffect(() => {
    const systemTheme = window.matchMedia(darkModeQuery);

    function applyTheme() {
      const deviceTheme = systemTheme.matches ? "dark" : "light";
      document.documentElement.dataset.theme =
        theme === "system" ? deviceTheme : theme;
    }

    applyTheme();

    try {
      window.localStorage.setItem(storageKey, theme);
    } catch {
      // The preference still applies for the current session.
    }

    if (theme === "system") {
      systemTheme.addEventListener("change", applyTheme);
      return () => systemTheme.removeEventListener("change", applyTheme);
    }
  }, [theme]);

  function toggleTheme() {
    const deviceTheme = window.matchMedia(darkModeQuery).matches
      ? "dark"
      : "light";

    setTheme((previous) => {
      const current = previous === "system" ? deviceTheme : previous;
      return current === "dark" ? "light" : "dark";
    });
  }

  return (
    <themeContext.Provider value={{ theme, setTheme, toggleTheme }}>
      {children}
    </themeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(themeContext);

  if (!context) {
    throw new Error("useTheme must be used within ThemeProvider.");
  }

  return context;
}