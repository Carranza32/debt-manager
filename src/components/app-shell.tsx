'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import {
  ArrowsLeftRight,
  Compass,
  CreditCard,
  GearSix,
  Plus,
  SignOut,
  Sparkle,
  Tag,
  type IconWeight,
} from '@phosphor-icons/react';
import { AccentPicker } from '@/components/apple/accent-picker';
import { BrandMark } from '@/components/apple/brand-mark';
import { ThemeToggle } from '@/components/apple/theme-toggle';
import {
  QuickActionCategory,
  QuickActionDebt,
  QuickActionSheet,
} from '@/components/quick-action-sheet';
import { logout } from '@/app/actions/auth';
import { cn } from '@/lib/utils';

interface AppShellProps {
  userEmail: string;
  activeDebts: QuickActionDebt[];
  categories: QuickActionCategory[];
  frequentMerchants: string[];
  merchantCategoriesMap: Record<string, string>;
  children: React.ReactNode;
}

interface NavPillar {
  id: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; weight?: IconWeight }>;
  activeWeight?: IconWeight;
  matches: (pathname: string) => boolean;
}

const PILLARS: NavPillar[] = [
  {
    id: 'hoy',
    href: '/',
    label: 'Hoy',
    icon: Compass,
    activeWeight: 'fill',
    matches: (p) => p === '/',
  },
  {
    id: 'deudas',
    href: '/deudas',
    label: 'Deudas',
    icon: CreditCard,
    activeWeight: 'fill',
    matches: (p) => p.startsWith('/deudas'),
  },
  {
    id: 'flujo',
    href: '/gastos',
    label: 'Flujo',
    icon: ArrowsLeftRight,
    activeWeight: 'bold',
    matches: (p) =>
      p.startsWith('/gastos') ||
      p.startsWith('/ingresos') ||
      p.startsWith('/obligaciones') ||
      p.startsWith('/categorias'),
  },
  {
    id: 'asesor',
    href: '/asesor',
    label: 'Asesor',
    icon: Sparkle,
    activeWeight: 'fill',
    matches: (p) => p.startsWith('/asesor'),
  },
];

function getMobileTitle(pathname: string): string {
  if (pathname === '/') return 'Hoy';
  if (pathname.startsWith('/deudas')) return 'Deudas';
  if (pathname.startsWith('/ingresos')) return 'Ingresos';
  if (pathname.startsWith('/obligaciones')) return 'Facturas';
  if (pathname.startsWith('/categorias')) return 'Categorías';
  if (pathname.startsWith('/gastos')) return 'Flujo';
  if (pathname.startsWith('/asesor')) return 'Asesor';
  if (pathname.startsWith('/configuracion')) return 'Ajustes';
  return 'DeudZero';
}

export function AppShell({
  userEmail,
  activeDebts,
  categories,
  frequentMerchants,
  merchantCategoriesMap,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);

  // Global Cmd+K / Ctrl+K shortcut for quick movement entry
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickActionOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const mobileTitle = getMobileTitle(pathname);
  const leftPillars = PILLARS.slice(0, 2);
  const rightPillars = PILLARS.slice(2, 4);

  return (
    <div className="min-h-screen bg-background text-foreground relative">
      {/* ── Subtle Static Ambient Aura (activates Liquid Glass across all screens) ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 right-[8%] h-[360px] w-[360px] rounded-full blur-[110px] opacity-18 dark:opacity-22"
          style={{ background: 'var(--primary)' }}
        />
        <div
          className="absolute top-[40%] -left-24 h-[320px] w-[320px] rounded-full blur-[120px] opacity-12 dark:opacity-16"
          style={{ background: '#34C759' }}
        />
      </div>

      {/* ── Desktop Left Sidebar ── */}
      <aside className="hidden md:flex fixed inset-y-0 left-0 z-40 w-[248px] flex-col apple-chrome border-r border-border">
        {/* Brand */}
        <div className="px-5 pt-6 pb-4 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2.5 group">
            <BrandMark size="sm" />
            <div className="flex flex-col">
              <span className="text-[15px] font-semibold tracking-tight text-foreground leading-none">
                DeudZero
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5 leading-none">
                Finanzas claras
              </span>
            </div>
          </Link>
        </div>

        {/* Primary Quick Action */}
        <div className="px-4 pb-4">
          <button
            type="button"
            onClick={() => setIsQuickActionOpen(true)}
            className="w-full h-10 px-3.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium flex items-center justify-between shadow-xs hover:opacity-95 apple-press cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Plus weight="bold" className="h-4 w-4" />
              <span>Registrar</span>
            </span>
            <kbd className="rounded-md bg-primary-foreground/15 text-primary-foreground px-1.5 py-0.5 text-[10px] font-medium tracking-wide">
              ⌘K
            </kbd>
          </button>
        </div>

        {/* 4 Primary Pillars */}
        <nav aria-label="Navegación principal" className="flex-1 px-3 space-y-1 overflow-y-auto">
          {PILLARS.map((item) => {
            const active = item.matches(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors apple-press',
                  active
                    ? 'text-primary'
                    : 'text-muted-foreground hover:text-foreground hover:bg-surface-secondary/60'
                )}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active"
                    transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
                    className="absolute inset-0 -z-10 rounded-xl bg-accent"
                  />
                )}
                <Icon
                  weight={active ? (item.activeWeight || 'fill') : 'regular'}
                  className="h-4.5 w-4.5 shrink-0"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="my-3 h-px bg-border mx-2" />

          <Link
            href="/categorias"
            className={cn(
              'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors apple-press',
              pathname.startsWith('/categorias')
                ? 'text-primary bg-accent'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface-secondary/60'
            )}
          >
            <Tag
              weight={pathname.startsWith('/categorias') ? 'fill' : 'regular'}
              className="h-4.5 w-4.5 shrink-0"
            />
            <span>Categorías</span>
          </Link>

          <Link
            href="/configuracion"
            className={cn(
              'relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors apple-press',
              pathname.startsWith('/configuracion')
                ? 'text-primary bg-accent'
                : 'text-muted-foreground hover:text-foreground hover:bg-surface-secondary/60'
            )}
          >
            <GearSix
              weight={pathname.startsWith('/configuracion') ? 'fill' : 'regular'}
              className="h-4.5 w-4.5 shrink-0"
            />
            <span>Ajustes</span>
          </Link>
        </nav>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-border space-y-3">
          <AccentPicker variant="dots" />
          <ThemeToggle variant="segmented" layoutId="sidebar-theme" />

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="min-w-0">
              <p className="text-xs font-medium text-foreground truncate">
                {userEmail}
              </p>
            </div>
            <form action={logout}>
              <button
                type="submit"
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
              >
                <SignOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* ── Mobile Translucent Top Bar ── */}
      <header className="md:hidden sticky top-0 z-40 h-14 apple-chrome border-b border-border px-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <BrandMark size="sm" />
          <span className="text-[16px] font-semibold text-title text-foreground truncate">
            {mobileTitle}
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <ThemeToggle variant="icon" />
          <Link
            href="/configuracion"
            aria-label="Ajustes"
            className={cn(
              'inline-flex h-9 w-9 items-center justify-center rounded-full apple-press',
              pathname.startsWith('/configuracion')
                ? 'bg-accent text-primary'
                : 'bg-surface-secondary text-foreground/80 hover:text-foreground'
            )}
          >
            <GearSix
              weight={pathname.startsWith('/configuracion') ? 'fill' : 'regular'}
              className="h-4 w-4"
            />
          </Link>
        </div>
      </header>

      {/* ── Main Content Container ── */}
      <main className="relative z-10 md:pl-[248px]">
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 md:px-8 py-6 md:py-8 pb-28 md:pb-12">
          {children}
        </div>
      </main>

      {/* ── Mobile Translucent Bottom Tab Bar (4 Pillars + Quick Add) ── */}
      <nav
        aria-label="Navegación inferior"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 apple-chrome border-t border-border"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.5rem)' }}
      >
        <div className="grid grid-cols-5 items-center px-2 pt-1.5">
          {leftPillars.map((item) => {
            const active = item.matches(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 py-1 min-h-[44px] rounded-xl apple-press',
                  active ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <Icon
                  weight={active ? (item.activeWeight || 'fill') : 'regular'}
                  className="h-5 w-5"
                />
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}

          {/* Center Elevated Quick Action */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => setIsQuickActionOpen(true)}
              aria-label="Registrar movimiento"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md apple-press cursor-pointer"
            >
              <Plus weight="bold" className="h-5 w-5" />
            </button>
          </div>

          {rightPillars.map((item) => {
            const active = item.matches(pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 py-1 min-h-[44px] rounded-xl apple-press',
                  active ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <Icon
                  weight={active ? (item.activeWeight || 'fill') : 'regular'}
                  className="h-5 w-5"
                />
                <span className="text-[11px] font-medium leading-none">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ── Global Quick Action Sheet ── */}
      <QuickActionSheet
        open={isQuickActionOpen}
        onOpenChange={setIsQuickActionOpen}
        activeDebts={activeDebts}
        categories={categories}
        frequentMerchants={frequentMerchants}
        merchantCategoriesMap={merchantCategoriesMap}
      />
    </div>
  );
}
