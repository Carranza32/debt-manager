'use client';

import React, { useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowRight,
  EnvelopeSimple,
  LockSimple,
  ShieldCheck,
  Sparkle,
  TrendDown,
} from '@phosphor-icons/react';
import { login } from '@/app/actions/auth';
import { BrandMark } from '@/components/apple/brand-mark';
import { ThemeToggle } from '@/components/apple/theme-toggle';

export default function LoginPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      try {
        await login(formData);
        toast.success('Sesión iniciada');
        router.push('/');
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Credenciales inválidas');
      }
    });
  };

  return (
    <div className="relative min-h-screen bg-background text-foreground flex flex-col justify-between px-4 py-6 sm:px-6 overflow-hidden">
      {/* Static Ambient Aura for Liquid Glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div
          className="absolute -top-24 right-[10%] h-[340px] w-[340px] rounded-full blur-[110px] opacity-20 dark:opacity-25"
          style={{ background: 'var(--primary)' }}
        />
        <div
          className="absolute bottom-[8%] -left-20 h-[300px] w-[300px] rounded-full blur-[110px] opacity-14 dark:opacity-18"
          style={{ background: '#34C759' }}
        />
      </div>

      {/* Top Bar */}
      <div className="relative z-10 mx-auto w-full max-w-md flex justify-end">
        <ThemeToggle variant="icon" />
      </div>

      {/* Centered Card */}
      <div className="relative z-10 mx-auto w-full max-w-md space-y-6 my-auto py-8">
        <div className="flex flex-col items-center text-center space-y-3">
          <BrandMark size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-foreground text-display">
              DeudZero
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Inicia sesión para ver tu plan de deudas y flujo de caja.
            </p>
          </div>
        </div>

        <div className="apple-frost-hero p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="email"
                className="text-xs font-medium text-muted-foreground"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <EnvelopeSimple className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={isPending}
                  placeholder="ejemplo@correo.com"
                  className="h-11 w-full pl-10 pr-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="password"
                className="text-xs font-medium text-muted-foreground"
              >
                Contraseña
              </label>
              <div className="relative">
                <LockSimple className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  disabled={isPending}
                  placeholder="••••••••"
                  className="h-11 w-full pl-10 pr-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="mt-2 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {isPending ? (
                'Iniciando sesión...'
              ) : (
                <>
                  <span>Iniciar sesión</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-muted-foreground">
            ¿No tienes cuenta?{' '}
            <Link
              href="/registro"
              className="font-semibold text-primary hover:opacity-80"
            >
              Regístrate
            </Link>
          </div>
        </div>

        {/* Subtle 3-item feature strip */}
        <div className="grid grid-cols-3 gap-3 text-center text-[11px] text-muted-foreground px-2">
          <div className="flex flex-col items-center gap-1">
            <TrendDown weight="duotone" className="h-4.5 w-4.5 text-primary" />
            <span>Plan Avalancha</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <Sparkle weight="duotone" className="h-4.5 w-4.5 text-primary" />
            <span>Escáner OCR</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ShieldCheck weight="duotone" className="h-4.5 w-4.5 text-primary" />
            <span>Datos privados</span>
          </div>
        </div>
      </div>

      <div className="h-6" />
    </div>
  );
}
