'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CalendarBlank,
  CaretRight,
  SignOut,
  Tag,
  User,
  Wallet,
} from '@phosphor-icons/react';
import { guardarConfiguracion } from '@/app/actions/debts';
import { logout } from '@/app/actions/auth';
import type { StrategyType, UserSettings } from '@/types/debt';
import { AccentPicker } from '@/components/apple/accent-picker';
import { SegmentedControl } from '@/components/apple/segmented-control';
import { ThemeToggle } from '@/components/apple/theme-toggle';

interface ConfiguracionClientProps {
  settings: UserSettings;
  email: string;
}

export default function ConfiguracionClient({
  settings,
  email,
}: ConfiguracionClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [strategy, setStrategy] = useState<StrategyType>(
    settings.estrategia || 'avalancha'
  );

  const hasChanged = strategy !== (settings.estrategia || 'avalancha');

  const handleSave = () => {
    startTransition(async () => {
      try {
        await guardarConfiguracion({
          ingreso_mensual: settings.ingreso_mensual,
          excedente_mensual: settings.excedente_mensual,
          estrategia: strategy,
        });
        toast.success('Preferencias guardadas');
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar configuración');
      }
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
          Ajustes
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Apariencia, estrategia de pago y accesos de tu cuenta.
        </p>
      </div>

      {/* Group 1: Apariencia */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-muted-foreground px-1">
          Apariencia
        </h2>
        <div className="apple-frost-hero divide-y divide-border overflow-hidden">
          <div className="p-4 sm:px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">Tema</p>
              <p className="text-xs text-muted-foreground">
                Sincroniza con tu dispositivo o elige modo claro u oscuro.
              </p>
            </div>
            <div className="sm:w-56">
              <ThemeToggle variant="segmented" layoutId="settings-theme" />
            </div>
          </div>

          <div className="p-4 sm:px-5 space-y-3">
            <div>
              <p className="text-sm font-medium text-foreground">
                Color principal
              </p>
              <p className="text-xs text-muted-foreground">
                Personaliza el acento de botones, enlaces e indicadores activos.
              </p>
            </div>
            <AccentPicker variant="cards" />
          </div>
        </div>
      </section>

      {/* Group 2: Estrategia de amortización */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-muted-foreground px-1">
          Estrategia de amortización
        </h2>
        <div className="apple-frost p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-foreground">
              Método por defecto
            </p>
            <SegmentedControl<StrategyType>
              layoutId="settings-strategy"
              ariaLabel="Estrategia de amortización"
              value={strategy}
              onChange={setStrategy}
              options={[
                { value: 'avalancha', label: 'Avalancha' },
                { value: 'bola_nieve', label: 'Bola de Nieve' },
              ]}
            />
          </div>

          <div className="rounded-xl bg-surface-secondary/70 border border-border p-4 text-xs text-muted-foreground leading-relaxed">
            {strategy === 'avalancha' ? (
              <p>
                Prioriza las deudas con la{' '}
                <strong className="font-semibold text-foreground">
                  tasa de interés más alta
                </strong>
                . Matemáticamente te ahorra más dinero en intereses y reduce el
                tiempo total de pago.
              </p>
            ) : (
              <p>
                Prioriza las deudas con el{' '}
                <strong className="font-semibold text-foreground">
                  saldo pendiente más bajo
                </strong>
                . Te ayuda a liquidar cuentas pequeñas rápido para mantener el
                impulso.
              </p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSave}
              disabled={isPending || !hasChanged}
              className="h-9 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-45 disabled:cursor-default"
            >
              {isPending ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      </section>

      {/* Group 3: Gestión financiera */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-muted-foreground px-1">
          Gestión financiera
        </h2>
        <div className="apple-frost divide-y divide-border overflow-hidden">
          <Link
            href="/ingresos"
            className="flex items-center justify-between px-5 py-3.5 hover:bg-surface-secondary/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-success">
                <Wallet weight="duotone" className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Ingresos y quincenas
                </p>
                <p className="text-xs text-muted-foreground">
                  Configura tus entradas periódicas de dinero
                </p>
              </div>
            </div>
            <CaretRight weight="bold" className="h-4 w-4 text-muted-foreground" />
          </Link>

          <Link
            href="/obligaciones"
            className="flex items-center justify-between px-5 py-3.5 hover:bg-surface-secondary/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-primary">
                <CalendarBlank weight="duotone" className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Facturas fijas
                </p>
                <p className="text-xs text-muted-foreground">
                  Alquiler, servicios y compromisos mensuales
                </p>
              </div>
            </div>
            <CaretRight weight="bold" className="h-4 w-4 text-muted-foreground" />
          </Link>

          <Link
            href="/categorias"
            className="flex items-center justify-between px-5 py-3.5 hover:bg-surface-secondary/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/12 text-warning">
                <Tag weight="duotone" className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  Categorías de gastos
                </p>
                <p className="text-xs text-muted-foreground">
                  Personaliza nombres, iconos y colores
                </p>
              </div>
            </div>
            <CaretRight weight="bold" className="h-4 w-4 text-muted-foreground" />
          </Link>
        </div>
      </section>

      {/* Group 4: Cuenta */}
      <section className="space-y-2">
        <h2 className="text-xs font-medium text-muted-foreground px-1">
          Cuenta
        </h2>
        <div className="apple-frost divide-y divide-border overflow-hidden">
          <div className="flex items-center gap-3 px-5 py-3.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-muted-foreground">
              <User weight="duotone" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Sesión iniciada como</p>
              <p className="text-sm font-medium text-foreground truncate">
                {email}
              </p>
            </div>
          </div>

          <form action={logout} className="p-2">
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
            >
              <SignOut className="h-4 w-4" />
              <span>Cerrar sesión</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
