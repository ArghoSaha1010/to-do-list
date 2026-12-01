'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type ThemePreference = 'system' | 'light' | 'dark';
type ThemeContextValue = { preference: ThemePreference; resolved: 'light' | 'dark'; setPreference: (value: ThemePreference) => void; toggle: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);
const storageKey = 'work-log-theme';

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<ThemePreference>('system');
  const [resolved, setResolved] = useState<'light' | 'dark'>('light');

  useEffect(() => {
    const saved = window.localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark' || saved === 'system') setPreference(saved);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const next = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
      document.documentElement.dataset.theme = next;
      document.documentElement.style.colorScheme = next;
      setResolved(next);
    };
    apply();
    media.addEventListener('change', apply);
    window.localStorage.setItem(storageKey, preference);
    return () => media.removeEventListener('change', apply);
  }, [preference]);

  const toggle = useCallback(() => setPreference((current) => current === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark') : current === 'dark' ? 'light' : 'dark'), []);
  const value = useMemo(() => ({ preference, resolved, setPreference, toggle }), [preference, resolved, toggle]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside ThemeProvider');
  return context;
}
