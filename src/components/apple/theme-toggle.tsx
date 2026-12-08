'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Desktop, Moon, Sun } from '@phosphor-icons/react';
import { SegmentedControl } from '@/components/apple/segmented-control';
import { cn } from '@/lib/utils';

type ThemeOption = 'system' | 'light' | 'dark';

interface ThemeToggleProps {
  variant?: 'segmented' | 'icon';
  layoutId?: string;
  className?: string;
}

export function ThemeToggle({
  variant = 'icon',
  layoutId = 'theme-toggle',
  className,
}: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (variant === 'segmented') {
    const active: ThemeOption =
      mounted && (theme === 'light' || theme === 'dark' || theme === 'system')
        ? theme
        : 'system';

    return (
      <SegmentedControl<ThemeOption>
        layoutId={layoutId}
        size="sm"
        fullWidth
        ariaLabel="Tema de apariencia"
        value={active}
        onChange={(next) => setTheme(next)}
        className={className}
        options={[
          {
            value: 'system',
            label: 'Auto',
            icon: (
              <Desktop
                weight={active === 'system' ? 'fill' : 'regular'}
                className="h-3.5 w-3.5"
              />
            ),
          },
          {
            value: 'light',
            label: 'Claro',
            icon: (
              <Sun
                weight={active === 'light' ? 'fill' : 'regular'}
                className="h-3.5 w-3.5"
              />
            ),
          },
          {
            value: 'dark',
            label: 'Oscuro',
            icon: (
              <Moon
                weight={active === 'dark' ? 'fill' : 'regular'}
                className="h-3.5 w-3.5"
              />
            ),
          },
        ]}
      />
    );
  }

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      title={isDark ? 'Modo claro' : 'Modo oscuro'}
      className={cn(
        'inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-secondary text-foreground/80 hover:text-foreground apple-press cursor-pointer',
        className
      )}
    >
      {mounted ? (
        isDark ? (
          <Sun weight="fill" className="h-4 w-4" />
        ) : (
          <Moon weight="fill" className="h-4 w-4" />
        )
      ) : (
        <Sun className="h-4 w-4 opacity-0" />
      )}
    </button>
  );
}
