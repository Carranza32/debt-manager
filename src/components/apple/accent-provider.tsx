'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type AccentKey = 'emerald' | 'titanium' | 'teal' | 'indigo' | 'amber';

export interface AccentOption {
  key: AccentKey;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    key: 'emerald',
    label: 'Esmeralda',
    swatchLight: '#0D9468',
    swatchDark: '#30D189',
  },
  {
    key: 'titanium',
    label: 'Titanium',
    swatchLight: '#1D1D1F',
    swatchDark: '#F5F5F7',
  },
  {
    key: 'teal',
    label: 'Teal',
    swatchLight: '#0D7C7B',
    swatchDark: '#2DD4BF',
  },
  {
    key: 'indigo',
    label: 'Índigo',
    swatchLight: '#5856D6',
    swatchDark: '#7D7AFF',
  },
  {
    key: 'amber',
    label: 'Ámbar',
    swatchLight: '#C26D00',
    swatchDark: '#FF9F0A',
  },
];

export const ACCENT_STORAGE_KEY = 'deudzero-accent';

const VALID_ACCENTS = new Set<AccentKey>([
  'emerald',
  'titanium',
  'teal',
  'indigo',
  'amber',
]);

interface AccentContextValue {
  accent: AccentKey;
  setAccent: (next: AccentKey) => void;
}

const AccentContext = createContext<AccentContextValue>({
  accent: 'emerald',
  setAccent: () => {},
});

export function AccentProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccentState] = useState<AccentKey>('emerald');

  useEffect(() => {
    try {
      const stored = localStorage.getItem(ACCENT_STORAGE_KEY) as AccentKey | null;
      const initial: AccentKey =
        stored && VALID_ACCENTS.has(stored) ? stored : 'emerald';
      setAccentState(initial);
      document.documentElement.dataset.accent = initial;
    } catch {
      document.documentElement.dataset.accent = 'emerald';
    }
  }, []);

  const setAccent = (next: AccentKey) => {
    setAccentState(next);
    document.documentElement.dataset.accent = next;
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AccentContext.Provider value={{ accent, setAccent }}>
      {children}
    </AccentContext.Provider>
  );
}

export function useAccent() {
  return useContext(AccentContext);
}
