import { createContext, useContext, useEffect, useState } from 'react';
const Ctx = createContext({});
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState('system'); // 'light' | 'dark' | 'system'
  const [resolvedTheme, setResolvedTheme] = useState('dark');
  const [mounted, setMounted] = useState(false);

  const applyTheme = (t) => {
    let resolved = t;
    if (t === 'system') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    setResolvedTheme(resolved);
    document.documentElement.setAttribute('data-theme', resolved);
  };

  useEffect(() => {
    const saved = localStorage.getItem('wt-theme') || 'system';
    setThemeState(saved);
    setMounted(true);
    
    // System listener
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      const current = localStorage.getItem('wt-theme') || 'system';
      if (current === 'system') applyTheme('system');
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    if (mounted) {
      applyTheme(theme);
      localStorage.setItem('wt-theme', theme);
    }
  }, [theme, mounted]);

  const toggle = () => {
    setThemeState(prev => {
      if (prev === 'system') return 'light';
      if (prev === 'light') return 'dark';
      return 'system';
    });
  };

  if (!mounted) return null;

  return (
    <Ctx.Provider value={{ theme, resolvedTheme, setTheme: setThemeState, toggle }}>
      {children}
    </Ctx.Provider>
  );
}
export const useTheme = () => useContext(Ctx);
