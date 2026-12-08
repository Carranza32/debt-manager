'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from 'motion/react';
import { CheckCircle, Target } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}

/**
 * Smoothly interpolates numeric readouts on mount/update using Motion,
 * respecting prefers-reduced-motion.
 */
export function AnimatedNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  className,
}: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const motionValue = useMotionValue(prefersReduced ? value : 0);
  const [display, setDisplay] = useState<string>(() =>
    (prefersReduced ? value : 0).toLocaleString('es-SV', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );

  useEffect(() => {
    const format = (num: number) =>
      num.toLocaleString('es-SV', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

    if (prefersReduced) {
      motionValue.set(value);
      setDisplay(format(value));
      return;
    }

    const controls = animate(motionValue, value, {
      duration: 0.7,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        setDisplay(format(latest));
      },
    });

    return () => controls.stop();
  }, [value, decimals, prefersReduced, motionValue]);

  return (
    <span className={cn('text-numeric', className)}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

interface ProgressRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  sublabel?: string;
  className?: string;
}

/**
 * Apple Fitness-inspired Activity Ring animated with a critically damped spring.
 */
export function ProgressRing({
  percentage,
  size = 132,
  strokeWidth = 11,
  sublabel = 'pagado',
  className,
}: ProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;

  return (
    <div
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center select-none',
        className
      )}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-foreground/10"
        />
        <motion.circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: clamped === 0 ? 0 : Math.max(0.02, clamped / 100) }}
          transition={{ type: 'spring', bounce: 0, duration: 1.0 }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <AnimatedNumber
          value={clamped}
          suffix="%"
          className="text-2xl font-bold text-foreground text-display"
        />
        {sublabel && (
          <span className="text-[11px] font-medium text-muted-foreground mt-0.5">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export interface DebtKillItem {
  id: string;
  nombre: string;
  paidPct: number;
  liquidated: boolean;
  isTarget: boolean;
}

/**
 * Compact visual chain showing liquidated accounts, current #1 target, and upcoming debts.
 */
export function DebtKillTracker({ items }: { items: DebtKillItem[] }) {
  if (items.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <Link
          key={item.id}
          href={`/deudas/${item.id}`}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors apple-press',
            item.liquidated
              ? 'bg-emerald-500/12 border-emerald-500/25 text-success'
              : item.isTarget
              ? 'bg-accent border-primary/30 text-accent-foreground font-semibold'
              : 'bg-surface-secondary/80 border-border text-muted-foreground hover:text-foreground'
          )}
        >
          {item.liquidated ? (
            <CheckCircle weight="fill" className="h-3.5 w-3.5 shrink-0" />
          ) : item.isTarget ? (
            <Target weight="duotone" className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50 shrink-0" />
          )}
          <span className={cn('truncate max-w-[115px]', item.liquidated && 'line-through')}>
            {item.nombre}
          </span>
          {!item.liquidated && (
            <span className="text-[10px] opacity-80 text-numeric">
              {item.paidPct}%
            </span>
          )}
        </Link>
      ))}
    </div>
  );
}

const BURST_PARTICLES = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx / 12) * Math.PI * 2;
  const distance = idx % 2 === 0 ? 74 : 52;
  return {
    id: idx,
    x: Math.round(Math.cos(angle) * distance),
    y: Math.round(Math.sin(angle) * distance),
    size: idx % 3 === 0 ? 7 : 5,
    isEmerald: idx % 2 === 0,
  };
});

/**
 * Brief compositor-only geometric celebration burst triggered after a successful payment.
 */
export function CelebrationBurst({ burstKey }: { burstKey: number }) {
  const prefersReduced = useReducedMotion();
  const [visibleKey, setVisibleKey] = useState(0);

  useEffect(() => {
    if (burstKey <= 0 || prefersReduced) return;
    setVisibleKey(burstKey);
    const timer = window.setTimeout(() => setVisibleKey(0), 900);
    return () => window.clearTimeout(timer);
  }, [burstKey, prefersReduced]);

  if (visibleKey === 0 || prefersReduced) return null;

  return (
    <div
      key={visibleKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden"
    >
      {BURST_PARTICLES.map((p) => (
        <motion.span
          key={p.id}
          initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
          animate={{ x: p.x, y: p.y, scale: 1, opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          style={{
            width: p.size,
            height: p.size,
            backgroundColor: p.isEmerald ? '#34C759' : 'var(--primary)',
          }}
          className="absolute rounded-full"
        />
      ))}
    </div>
  );
}
