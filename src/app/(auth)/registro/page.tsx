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
import { registro } from '@/app/actions/auth';
import { BrandMark } from '@/components/apple/brand-mark';
import { ThemeToggle } from '@/components/apple/theme-toggle';

export default function RegistroPage() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const password = formData.get('password') as string;
    const confirmPassword = formData.get('confirmPassword') as string;

    if (password !== confirmPassword) {
      toast.error('Las contraseñas no coinciden.');
      return;
    }

    startTransition(async () => {
      try {
        await registro(formData);
        toast.success('Cuenta creada. Bienvenido a DeudZero');
        router.push('/');
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al crear la cuenta');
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
              Crear cuenta en DeudZero
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Ordena tus deudas, quincenas y gastos desde el primer día.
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
                  autoComplete="new-password"
                  minLength={6}
                  required
                  disabled={isPending}
                  placeholder="Mínimo 6 caracteres"
                  className="h-11 w-full pl-10 pr-3 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="confirmPassword"
                className="text-xs font-medium text-muted-foreground"
              >
                Confirmar contraseña
              </label>
              <div className="relative">
                <LockSimple className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={isPending}
                  placeholder="Repite tu contraseña"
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
                'Creando cuenta...'
              ) : (
                <>
                  <span>Crear cuenta</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-border text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta?{' '}
            <Link
              href="/login"
              className="font-semibold text-primary hover:opacity-80"
            >
              Inicia sesión
            </Link>
          </div>
        </div>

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
