import React from 'react';
import { cn } from '@/lib/utils';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-[10px]',
  md: 'h-10 w-10 rounded-[13px]',
  lg: 'h-12 w-12 rounded-[16px]',
};

const ICON_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

/**
 * Minimal geometric balance-zero emblem in an Apple-style squircle.
 */
export function BrandMark({ size = 'sm', className }: BrandMarkProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center bg-primary text-primary-foreground shadow-sm select-none overflow-hidden',
        'ring-1 ring-inset ring-primary-foreground/20',
        SIZE_CLASSES[size],
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={cn('relative', ICON_CLASSES[size])}
      >
        <circle
          cx="12"
          cy="12"
          r="7.25"
          stroke="currentColor"
          strokeWidth="2.4"
        />
        <path
          d="M8.5 15.5L15.5 8.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
