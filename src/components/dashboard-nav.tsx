'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, CreditCard, Wallet, CalendarDays, Receipt, Sparkles, Settings } from 'lucide-react';

const navItems = [
  { href: '/', label: 'Inicio', icon: Home },
  { href: '/deudas', label: 'Deudas', icon: CreditCard },
  { href: '/ingresos', label: 'Ingresos', icon: Wallet },
  { href: '/obligaciones', label: 'Facturas', icon: CalendarDays },
  { href: '/gastos', label: 'Gastos OCR', icon: Receipt },
  { href: '/asesor', label: 'Asesor IA', icon: Sparkles },
  { href: '/configuracion', label: 'Ajustes', icon: Settings },
];

export function DashboardNav() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  return (
    <nav
      aria-label="Navegación principal"
      className="fixed bottom-0 md:bottom-5 inset-x-0 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 z-50 w-full md:w-auto md:min-w-[520px] bg-white/85 backdrop-blur-xl border-t md:border border-slate-200/80 md:border-white/30 md:rounded-2xl shadow-[0_-4px_20px_rgba(0,0,0,0.06)] md:shadow-xl transition-all duration-300"
      style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 0.5rem)' }}
    >
      <div className="flex items-center justify-between md:justify-center gap-0.5 md:gap-7 px-1.5 md:px-6 py-1.5 md:py-2">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center justify-center gap-1 px-1 sm:px-2 md:px-3 py-1 rounded-xl flex-1 md:flex-initial min-w-[44px] md:min-w-[56px] active:scale-95 transition-all duration-150 ${
                active ? 'text-blue-600 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-5.5 md:w-5.5 transition-transform ${active ? 'stroke-[2.4] scale-110' : 'stroke-[1.8]'}`} />
              <span className="text-[8.5px] sm:text-[9px] md:text-[10px] font-semibold tracking-tight font-sans leading-none truncate text-center">
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
