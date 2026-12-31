import { createContext, startTransition, useContext, useEffect, useState, type ReactNode } from 'react';

type Theme = 'light' | 'dark';

interface ThemeContextValue {
  theme: Theme;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'dark',
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setTheme] = useState<Theme>();
  const theme = preference ?? 'light';

  useEffect(() => {
    const html = document.documentElement;
    if (!preference) {
      // index.html applies the stored or system theme before first paint.
      startTransition(() => setTheme(html.dataset.theme === 'dark' ? 'dark' : 'light'));
      return;
    }
    html.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // The theme still works when storage is unavailable.
    }
  }, [theme, preference]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
