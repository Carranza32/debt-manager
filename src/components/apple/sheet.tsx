'use client';

import React, { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { X } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

interface AppleSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MAX_WIDTH_CLASSES: Record<NonNullable<AppleSheetProps['maxWidth']>, string> = {
  sm: 'md:max-w-sm',
  md: 'md:max-w-md',
  lg: 'md:max-w-lg',
};

/**
 * Responsive Apple-style Sheet:
 * - Mobile (<768px): Draggable bottom sheet with 1:1 tracking and momentum projection dismiss.
 * - Desktop (>=768px): Centered dialog with critically damped spring scale/opacity.
 */
export function AppleSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidth = 'md',
  className,
}: AppleSheetProps) {
  const titleId = useId();
  const descriptionId = useId();
  const dragControls = useDragControls();
  const [mounted, setMounted] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    setMounted(true);
    const mql = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(mql.matches);
    update();
    mql.addEventListener('change', update);
    return () => mql.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 480) {
      onOpenChange(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
        >
          {/* Dimming Scrim */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onOpenChange(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[3px]"
          />

          {/* Sheet / Dialog Surface */}
          <motion.div
            initial={
              isMobile
                ? { y: '100%', opacity: 0.9 }
                : { opacity: 0, scale: 0.96, y: 6 }
            }
            animate={
              isMobile
                ? { y: 0, opacity: 1 }
                : { opacity: 1, scale: 1, y: 0 }
            }
            exit={
              isMobile
                ? { y: '100%', opacity: 0.9 }
                : { opacity: 0, scale: 0.97, y: 4 }
            }
            transition={{
              type: 'spring',
              bounce: 0,
              duration: isMobile ? 0.34 : 0.28,
            }}
            drag={isMobile ? 'y' : false}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.06, bottom: 0.35 }}
            onDragEnd={isMobile ? handleDragEnd : undefined}
            className={cn(
              'relative z-10 flex flex-col w-full apple-frost-sheet text-foreground',
              'rounded-t-[24px] md:rounded-[20px]',
              'max-h-[90dvh] overflow-hidden',
              MAX_WIDTH_CLASSES[maxWidth],
              className
            )}
          >
            {/* Non-scrolling drag zone: handle + header */}
            <div
              onPointerDown={(e) => {
                if (isMobile) dragControls.start(e);
              }}
              className={cn('shrink-0', isMobile && 'touch-none select-none')}
            >
              {/* Mobile Drag Handle */}
              {isMobile && (
                <div className="flex justify-center pt-2.5 pb-1 bg-transparent">
                  <div className="h-1 w-9 rounded-full bg-foreground/20" />
                </div>
              )}

              {/* Header */}
              <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3 border-b border-border md:px-6 md:pt-5">
                <div className="min-w-0">
                  <h2
                    id={titleId}
                    className="text-[17px] font-semibold text-foreground text-title"
                  >
                    {title}
                  </h2>
                  {description && (
                    <p
                      id={descriptionId}
                      className="mt-1 text-xs text-muted-foreground leading-relaxed"
                    >
                      {description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onOpenChange(false)}
                  aria-label="Cerrar"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-muted-foreground hover:text-foreground apple-press cursor-pointer"
                >
                  <X weight="bold" className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body (independent native scroll on touch devices) */}
            <div
              className="flex-1 overflow-y-auto overscroll-contain touch-pan-y px-5 py-4 md:px-6 md:py-5"
              style={
                isMobile
                  ? { paddingBottom: 'max(env(safe-area-inset-bottom), 1.25rem)' }
                  : undefined
              }
            >
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
