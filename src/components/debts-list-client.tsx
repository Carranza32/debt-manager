'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CalendarBlank,
  CaretRight,
  CheckCircle,
  MagnifyingGlass,
  Plus,
  X,
} from '@phosphor-icons/react';
import { guardarConfiguracion } from '@/app/actions/debts';
import { generatePaymentPlan, prioritizeDebts } from '@/lib/finance';
import type { Debt, StrategyType, UserSettings } from '@/types/debt';
import type { Paycheck, RecurringExpense } from '@/types/finance';
import { SegmentedControl } from '@/components/apple/segmented-control';
import {
  DEBT_TYPE_META,
  DebtFormSheet,
  DebtPaymentSheet,
} from '@/components/debts/debt-sheets';
import { cn } from '@/lib/utils';

interface DebtsListClientProps {
  debts: Debt[];
  settings?: UserSettings;
  paychecks?: Paycheck[];
  recurringExpenses?: RecurringExpense[];
}

function formatMoney(value: number, decimals = 2): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function DebtsListClient({
  debts,
  settings,
  paychecks = [],
  recurringExpenses = [],
}: DebtsListClientProps) {
  const router = useRouter();
  const [, startStrategyTransition] = useTransition();

  const [strategy, setStrategy] = useState<StrategyType>(
    settings?.estrategia || 'avalancha'
  );
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>(
    'active'
  );
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Sheets
  const [isAddDebtOpen, setIsAddDebtOpen] = useState(false);
  const [paymentDebt, setPaymentDebt] = useState<Debt | null>(null);

  useEffect(() => {
    if (settings?.estrategia) {
      setStrategy(settings.estrategia);
    }
  }, [settings?.estrategia]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('nueva') === 'true' || params.get('add-debt') === 'true') {
        setIsAddDebtOpen(true);
        const url = new URL(window.location.href);
        url.searchParams.delete('nueva');
        url.searchParams.delete('add-debt');
        window.history.replaceState({}, '', url.pathname);
      }
    }
  }, []);

  const handleStrategyChange = (nextStrategy: StrategyType) => {
    setStrategy(nextStrategy);
    startStrategyTransition(async () => {
      try {
        await guardarConfiguracion({
          ingreso_mensual: settings?.ingreso_mensual ?? null,
          excedente_mensual: settings?.excedente_mensual ?? null,
          estrategia: nextStrategy,
        });
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'No se pudo guardar la estrategia');
      }
    });
  };

  const activeDebts = useMemo(
    () => debts.filter((d) => d.activa && d.saldo_actual > 0),
    [debts]
  );

  const totalActiveBalance = activeDebts.reduce(
    (sum, d) => sum + Number(d.saldo_actual),
    0
  );

  // Strategy plans comparison
  const planAvalancha = useMemo(
    () => generatePaymentPlan(paychecks, recurringExpenses, debts, 'avalancha'),
    [paychecks, recurringExpenses, debts]
  );
  const planBolaNieve = useMemo(
    () => generatePaymentPlan(paychecks, recurringExpenses, debts, 'bola_nieve'),
    [paychecks, recurringExpenses, debts]
  );

  const activePriority = useMemo(
    () => prioritizeDebts(activeDebts, strategy),
    [activeDebts, strategy]
  );

  const priorityOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    activePriority.sortedDebts.forEach((d, idx) => map.set(d.id, idx));
    return map;
  }, [activePriority.sortedDebts]);

  const activePlan = strategy === 'avalancha' ? planAvalancha : planBolaNieve;
  const planItemMap = useMemo(() => {
    const map = new Map<string, number>();
    activePlan.items.forEach((item) => map.set(item.debtId, item.totalPayment));
    return map;
  }, [activePlan.items]);

  const topPriorityDebt = activePriority.sortedDebts[0] || null;
  const monthsAvalancha = planAvalancha.projectedDebtFreeMonths;
  const monthsBolaNieve = planBolaNieve.projectedDebtFreeMonths;
  const currentMonths =
    strategy === 'avalancha' ? monthsAvalancha : monthsBolaNieve;
  const otherMonths =
    strategy === 'avalancha' ? monthsBolaNieve : monthsAvalancha;
  const monthsDelta =
    Number.isFinite(currentMonths) && Number.isFinite(otherMonths)
      ? otherMonths - currentMonths
      : 0;

  // Filtered & sorted list
  const filteredDebts = useMemo(() => {
    const matching = debts.filter((debt) => {
      const isActive = debt.activa && debt.saldo_actual > 0;
      if (statusFilter === 'active' && !isActive) return false;
      if (statusFilter === 'inactive' && isActive) return false;
      if (typeFilter !== 'all' && debt.tipo !== typeFilter) return false;
      if (
        searchTerm &&
        !debt.nombre.toLowerCase().includes(searchTerm.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    if (statusFilter === 'active') {
      return [...matching].sort(
        (a, b) =>
          (priorityOrderMap.get(a.id) ?? 999) -
          (priorityOrderMap.get(b.id) ?? 999)
      );
    }

    return matching;
  }, [debts, statusFilter, typeFilter, searchTerm, priorityOrderMap]);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
            Deudas
          </h1>
          <p className="text-sm text-muted-foreground mt-1 text-numeric">
            {activeDebts.length}{' '}
            {activeDebts.length === 1 ? 'crédito activo' : 'créditos activos'} ·
            Saldo total: ${formatMoney(totalActiveBalance)}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddDebtOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
        >
          <Plus weight="bold" className="h-4 w-4" />
          <span>Nueva deuda</span>
        </button>
      </div>

      {/* ── Strategy Comparison Bar ── */}
      {activeDebts.length > 0 && (
        <section className="apple-frost-hero p-4 sm:p-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-medium text-muted-foreground">
              Estrategia de amortización
            </p>
            <p className="text-sm text-foreground leading-relaxed">
              {topPriorityDebt ? (
                <>
                  Con{' '}
                  <strong className="font-semibold">
                    {strategy === 'avalancha' ? 'Avalancha' : 'Bola de Nieve'}
                  </strong>{' '}
                  atacas primero{' '}
                  <strong className="font-semibold">{topPriorityDebt.nombre}</strong>{' '}
                  ({topPriorityDebt.tasa_interes_anual}% anual).
                  {Number.isFinite(currentMonths) && currentMonths > 0 && (
                    <span className="text-muted-foreground text-numeric">
                      {' '}
                      Tiempo estimado: ~{currentMonths}{' '}
                      {currentMonths === 1 ? 'mes' : 'meses'}
                      {monthsDelta > 0
                        ? ` (${monthsDelta} ${
                            monthsDelta === 1 ? 'mes' : 'meses'
                          } antes que ${
                            strategy === 'avalancha'
                              ? 'Bola de Nieve'
                              : 'Avalancha'
                          })`
                        : ''}
                      .
                    </span>
                  )}
                </>
              ) : (
                'Elige cómo ordenar tus pagos.'
              )}
            </p>
          </div>

          <SegmentedControl<StrategyType>
            layoutId="debts-strategy"
            ariaLabel="Seleccionar estrategia"
            value={strategy}
            onChange={handleStrategyChange}
            options={[
              { value: 'avalancha', label: 'Avalancha' },
              { value: 'bola_nieve', label: 'Bola de Nieve' },
            ]}
          />
        </section>
      )}

      {/* ── Filters Bar ── */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <SegmentedControl<'active' | 'inactive' | 'all'>
          layoutId="debts-status"
          ariaLabel="Estado de deudas"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'active', label: 'Activas' },
            { value: 'inactive', label: 'Liquidadas' },
            { value: 'all', label: 'Todas' },
          ]}
        />

        <div className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 sm:w-56">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar deuda..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="h-10 w-full pl-9 pr-8 text-sm"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label="Filtrar por tipo de deuda"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 px-3 text-sm sm:w-48"
          >
            <option value="all">Todos los tipos</option>
            <option value="tarjeta_credito">Tarjeta de crédito</option>
            <option value="prestamo_personal">Préstamo personal</option>
            <option value="prestamo_auto">Crédito vehicular</option>
            <option value="prestamo_hipotecario">Crédito hipotecario</option>
            <option value="otro">Otro</option>
          </select>
        </div>
      </div>

      {/* ── Debts Grid ── */}
      {filteredDebts.length === 0 ? (
        <div className="apple-frost p-12 text-center space-y-3">
          <CheckCircle weight="duotone" className="h-9 w-9 text-muted-foreground mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              No hay deudas para mostrar
            </p>
            <p className="text-xs text-muted-foreground">
              {debts.length === 0
                ? 'Registra tu primera tarjeta o préstamo para comenzar.'
                : 'Ajusta los filtros o el término de búsqueda.'}
            </p>
          </div>
          {debts.length === 0 && (
            <button
              type="button"
              onClick={() => setIsAddDebtOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press cursor-pointer"
            >
              <Plus weight="bold" className="h-3.5 w-3.5" />
              Nueva deuda
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDebts.map((debt) => {
            const meta = DEBT_TYPE_META[debt.tipo] || DEBT_TYPE_META.otro;
            const Icon = meta.icon;
            const isLiquidated = debt.saldo_actual <= 0 || !debt.activa;
            const priorityRank = priorityOrderMap.get(debt.id);
            const isTarget = !isLiquidated && priorityRank === 0;
            const paidPct =
              debt.monto_original > 0
                ? Math.max(
                    0,
                    Math.min(
                      100,
                      Math.round(
                        ((debt.monto_original - debt.saldo_actual) /
                          debt.monto_original) *
                          100
                      )
                    )
                  )
                : 0;

            return (
              <div
                key={debt.id}
                className={cn(
                  'p-5 flex flex-col justify-between gap-4',
                  isTarget ? 'apple-frost-hero' : 'apple-frost'
                )}
              >
                <div className="space-y-4">
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
                        meta.colorClass
                      )}
                    >
                      <Icon weight="duotone" className="h-3.5 w-3.5" />
                      {meta.shortLabel}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {isTarget && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-foreground">
                          #1 Prioridad
                        </span>
                      )}
                      {isLiquidated ? (
                        <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                          Liquidada
                        </span>
                      ) : debt.fecha_pago ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                          <CalendarBlank className="h-3 w-3" />
                          Día {debt.fecha_pago}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Title & APR */}
                  <div>
                    <Link
                      href={`/deudas/${debt.id}`}
                      className="text-base font-semibold text-foreground hover:text-primary transition-colors block truncate"
                    >
                      {debt.nombre}
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5 text-numeric">
                      {debt.tasa_interes_anual}% anual · Mínimo $
                      {formatMoney(Number(debt.pago_minimo || 0))}
                    </p>
                  </div>

                  {/* Balance */}
                  <div>
                    <p className="text-2xl font-bold text-foreground text-numeric">
                      ${formatMoney(Number(debt.saldo_actual))}
                    </p>
                    <p className="text-xs text-muted-foreground text-numeric mt-0.5">
                      de ${formatMoney(Number(debt.monto_original))} originales
                    </p>
                  </div>

                  {/* Progress */}
                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-surface-secondary overflow-hidden">
                      <div
                        style={{ width: `${paidPct}%` }}
                        className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground text-numeric">
                      <span>{paidPct}% pagado</span>
                      <span>
                        -${formatMoney(Math.max(0, debt.monto_original - debt.saldo_actual), 0)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                  <Link
                    href={`/deudas/${debt.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <span>Ver detalle y simulador</span>
                    <CaretRight weight="bold" className="h-3.5 w-3.5" />
                  </Link>

                  {!isLiquidated && (
                    <button
                      type="button"
                      onClick={() => setPaymentDebt(debt)}
                      className="h-8 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer"
                    >
                      Abonar
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Sheets ── */}
      <DebtFormSheet
        open={isAddDebtOpen}
        onOpenChange={setIsAddDebtOpen}
        mode="create"
      />

      <DebtPaymentSheet
        open={Boolean(paymentDebt)}
        onOpenChange={(open) => {
          if (!open) setPaymentDebt(null);
        }}
        debt={paymentDebt}
        suggestedAmount={
          paymentDebt ? planItemMap.get(paymentDebt.id) : undefined
        }
      />
    </div>
  );
}
