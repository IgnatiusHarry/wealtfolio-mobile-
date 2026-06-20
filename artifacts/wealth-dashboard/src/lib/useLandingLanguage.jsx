import { useEffect, useState } from 'react';

const STORAGE_KEY = 'wealthfolio.landing.lang';

export function useLandingLanguage(defaultLanguage = 'id') {
  const [language, setLanguage] = useState(defaultLanguage);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'id') {
        setLanguage(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      document.documentElement.lang = defaultLanguage;
    }
  }, [defaultLanguage]);

  const updateLanguage = (nextLanguage) => {
    const value = nextLanguage === 'en' ? 'en' : 'id';
    setLanguage(value);
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.lang = value;
    }
  };

  return { language, setLanguage: updateLanguage };
}
