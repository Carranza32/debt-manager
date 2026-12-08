'use client';

import React from 'react';
import { ThemeProvider } from 'next-themes';
import { MotionConfig } from 'motion/react';
import { AccentProvider } from '@/components/apple/accent-provider';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      storageKey="deudzero-theme"
    >
      <AccentProvider>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </AccentProvider>
    </ThemeProvider>
  );
}
