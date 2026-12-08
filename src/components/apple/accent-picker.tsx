'use client';

import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Check } from '@phosphor-icons/react';
import {
  ACCENT_OPTIONS,
  useAccent,
  type AccentKey,
} from '@/components/apple/accent-provider';
import { cn } from '@/lib/utils';

interface AccentPickerProps {
  variant?: 'cards' | 'dots';
  className?: string;
}

export function AccentPicker({
  variant = 'cards',
  className,
}: AccentPickerProps) {
  const { accent, setAccent } = useAccent();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === 'dark';

  if (variant === 'dots') {
    return (
      <div
        role="radiogroup"
        aria-label="Color principal"
        className={cn('flex items-center justify-between gap-2 px-1', className)}
      >
        <span className="text-[11px] font-medium text-muted-foreground">
          Acento
        </span>
        <div className="flex items-center gap-2">
          {ACCENT_OPTIONS.map((option) => {
            const active = accent === option.key;
            const swatch = isDark ? option.swatchDark : option.swatchLight;
            return (
              <button
                key={option.key}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Color ${option.label}`}
                title={option.label}
                onClick={() => setAccent(option.key as AccentKey)}
                style={{ backgroundColor: swatch }}
                className={cn(
                  'h-4.5 w-4.5 rounded-full transition-transform cursor-pointer apple-press',
                  'ring-1 ring-black/10 dark:ring-white/20',
                  active
                    ? 'scale-115 ring-2 ring-foreground ring-offset-2 ring-offset-surface'
                    : 'opacity-80 hover:opacity-100 hover:scale-105'
                )}
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Color principal"
      className={cn('grid grid-cols-2 sm:grid-cols-5 gap-2', className)}
    >
      {ACCENT_OPTIONS.map((option) => {
        const active = accent === option.key;
        const swatch = isDark ? option.swatchDark : option.swatchLight;
        return (
          <button
            key={option.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setAccent(option.key)}
            className={cn(
              'flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer apple-press',
              active
                ? 'border-primary bg-accent text-foreground'
                : 'border-border bg-surface-secondary/50 text-muted-foreground hover:text-foreground hover:bg-surface-secondary'
            )}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                style={{ backgroundColor: swatch }}
                className="h-3.5 w-3.5 rounded-full shrink-0 ring-1 ring-black/10 dark:ring-white/20"
              />
              <span className="truncate">{option.label}</span>
            </span>
            {active && (
              <Check weight="bold" className="h-3.5 w-3.5 text-primary shrink-0" />
            )}
          </button>
        );
      })}
    </div>
  );
}
