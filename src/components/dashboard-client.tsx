'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarBlank,
  CaretRight,
  CheckCircle,
  Fire,
  Plus,
  Sparkle,
  Target,
  Trophy,
  Warning,
} from '@phosphor-icons/react';
import { simularPlanDeuda } from '@/lib/debt-strategy';
import { guardarConfiguracion } from '@/app/actions/debts';
import {
  evaluateFinancialHealth,
  generatePaymentPlan,
  prioritizeDebts,
} from '@/lib/finance';
import type { Debt, Payment, StrategyType, UserSettings } from '@/types/debt';
import type { Paycheck, RecurringExpense } from '@/types/finance';
import { SegmentedControl } from '@/components/apple/segmented-control';
import {
  DEBT_TYPE_META,
  DebtFormSheet,
  DebtPaymentSheet,
} from '@/components/debts/debt-sheets';
import {
  AnimatedNumber,
  CelebrationBurst,
  DebtKillTracker,
  ProgressRing,
  type DebtKillItem,
} from '@/components/dashboard/motivation-widgets';
import { cn } from '@/lib/utils';

interface DashboardClientProps {
  initialDebts: Debt[];
  settings: UserSettings;
  paychecks?: Paycheck[];
  recurringExpenses?: RecurringExpense[];
  currentMonthPayments: Payment[];
  budgetProgress?: any[];
}

interface UpcomingEventItem {
  id: string;
  title: string;
  kind: 'income' | 'bill' | 'debt';
  amount: number;
  daysUntil: number;
  dayOfMonth: number;
  href?: string;
}

function getDaysUntilDayOfMonth(day: number | null): number {
  if (!day || day < 1 || day > 31) return 999;
  const today = new Date();
  const currentDay = today.getDate();
  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();
  const targetDay = Math.min(day, daysInMonth);
  if (targetDay >= currentDay) {
    return targetDay - currentDay;
  }
  const nextMonthDays = new Date(
    today.getFullYear(),
    today.getMonth() + 2,
    0
  ).getDate();
  return daysInMonth - currentDay + Math.min(day, nextMonthDays);
}

function formatRelativeDays(days: number): string {
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Mañana';
  return `En ${days} días`;
}

function formatEstimatedCompletionDate(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return 'Por definir';
  const date = new Date();
  date.setMonth(date.getMonth() + Math.ceil(months));
  const formatted = date.toLocaleDateString('es-SV', {
    month: 'long',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function estimateTargetDebtMonths(
  balance: number,
  annualRate: number,
  monthlyPayment: number
): number {
  if (balance <= 0) return 0;
  if (monthlyPayment <= 0) return Infinity;
  const monthlyRate = Math.max(0, annualRate) / 100 / 12;
  let remaining = balance;
  let months = 0;
  while (remaining > 0.01 && months < 360) {
    const interest = remaining * monthlyRate;
    if (monthlyPayment <= interest && monthlyRate > 0) return Infinity;
    remaining = Math.max(0, remaining + interest - monthlyPayment);
    months++;
  }
  return months >= 360 && remaining > 0.01 ? Infinity : months;
}

function formatMoney(value: number, decimals = 2): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export default function DashboardClient({
  initialDebts,
  settings,
  paychecks = [],
  recurringExpenses = [],
  currentMonthPayments,
}: DashboardClientProps) {
  const router = useRouter();
  const [, startStrategyTransition] = useTransition();
  const [strategy, setStrategy] = useState<StrategyType>(
    settings.estrategia || 'avalancha'
  );
  const [celebrationKey, setCelebrationKey] = useState(0);

  // Sheet states
  const [paymentSheetDebt, setPaymentSheetDebt] = useState<Debt | null>(null);
  const [paymentSuggestedAmount, setPaymentSuggestedAmount] = useState<
    number | undefined
  >(undefined);
  const [isAddDebtOpen, setIsAddDebtOpen] = useState(false);

  useEffect(() => {
    setStrategy(settings.estrategia || 'avalancha');
  }, [settings.estrategia]);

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
          ingreso_mensual: settings.ingreso_mensual,
          excedente_mensual: settings.excedente_mensual,
          estrategia: nextStrategy,
        });
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'No se pudo guardar la estrategia');
      }
    });
  };

  const activeDebts = useMemo(
    () => initialDebts.filter((d) => d.activa && d.saldo_actual > 0),
    [initialDebts]
  );
  const inactiveDebts = useMemo(
    () => initialDebts.filter((d) => !d.activa || d.saldo_actual <= 0),
    [initialDebts]
  );

  // Global debt progress across ALL registered debts (active + liquidated)
  const totalOriginalAll = initialDebts.reduce(
    (sum, d) => sum + Number(d.monto_original),
    0
  );
  const totalActual = activeDebts.reduce(
    (sum, d) => sum + Number(d.saldo_actual),
    0
  );
  const totalPaidAllTime = Math.max(0, totalOriginalAll - totalActual);
  const percentPaid =
    totalOriginalAll > 0
      ? Math.max(
          0,
          Math.min(100, Math.round((totalPaidAllTime / totalOriginalAll) * 100))
        )
      : 100;

  const totalPaidCurrentMonth = currentMonthPayments.reduce(
    (sum, p) => sum + Number(p.monto),
    0
  );

  // Single Source of Truth: Financial Engine
  const paymentPlan = useMemo(
    () => generatePaymentPlan(paychecks, recurringExpenses, initialDebts, strategy),
    [paychecks, recurringExpenses, initialDebts, strategy]
  );
  const healthAlerts = useMemo(
    () => evaluateFinancialHealth(paymentPlan.period, initialDebts),
    [paymentPlan.period, initialDebts]
  );
  const strategyResult = useMemo(
    () => prioritizeDebts(activeDebts, strategy),
    [activeDebts, strategy]
  );

  const estimatedMonths =
    activeDebts.length === 0
      ? 0
      : paychecks.length > 0
      ? paymentPlan.projectedDebtFreeMonths
      : simularPlanDeuda(
          activeDebts,
          Number(settings.excedente_mensual || 0),
          strategy
        );

  const planItemMap = useMemo(() => {
    const map = new Map<string, (typeof paymentPlan.items)[number]>();
    paymentPlan.items.forEach((item) => map.set(item.debtId, item));
    return map;
  }, [paymentPlan.items]);

  const targetDebt =
    strategyResult.sortedDebts[0] ||
    activeDebts.find((d) => d.id === paymentPlan.targetDebtId) ||
    null;
  const targetPlanItem = targetDebt ? planItemMap.get(targetDebt.id) : undefined;
  const recommendedTargetPayment = targetPlanItem
    ? targetPlanItem.totalPayment
    : paymentPlan.period.liquidity.available_for_extra_debt;

  const targetPaidPct = targetDebt
    ? Number(targetDebt.monto_original) > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round(
              ((Number(targetDebt.monto_original) -
                Number(targetDebt.saldo_actual)) /
                Number(targetDebt.monto_original)) *
                100
            )
          )
        )
      : 0
    : 100;

  const targetMonthlyAllocation = targetDebt
    ? paychecks.length > 0
      ? Math.max(
          Number(targetDebt.pago_minimo || 0),
          recommendedTargetPayment * 2
        )
      : Math.max(
          Number(targetDebt.pago_minimo || 0),
          Number(settings.excedente_mensual || 0)
        )
    : 0;

  const targetMonths = targetDebt
    ? estimateTargetDebtMonths(
        Number(targetDebt.saldo_actual),
        Number(targetDebt.tasa_interes_anual || 0),
        targetMonthlyAllocation
      )
    : 0;

  // Debt Kill Tracker items (liquidated + ordered active debts)
  const trackerItems = useMemo<DebtKillItem[]>(() => {
    const activeItems: DebtKillItem[] = strategyResult.sortedDebts.map(
      (d, idx) => {
        const pct =
          Number(d.monto_original) > 0
            ? Math.max(
                0,
                Math.min(
                  100,
                  Math.round(
                    ((Number(d.monto_original) - Number(d.saldo_actual)) /
                      Number(d.monto_original)) *
                      100
                  )
                )
              )
            : 0;
        return {
          id: d.id,
          nombre: d.nombre,
          paidPct: pct,
          liquidated: false,
          isTarget: idx === 0,
        };
      }
    );

    const doneItems: DebtKillItem[] = inactiveDebts.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      paidPct: 100,
      liquidated: true,
      isTarget: false,
    }));

    return [...doneItems, ...activeItems];
  }, [strategyResult.sortedDebts, inactiveDebts]);

  // Segmented liquidity bar percentages
  const period = paymentPlan.period;
  const totalAllocated = Math.max(
    period.totalIncome,
    period.totalObligations +
      period.totalMinimums +
      period.reserveAmount +
      period.liquidity.available_for_extra_debt,
    1
  );
  const pctObligations = (period.totalObligations / totalAllocated) * 100;
  const pctMinimums = (period.totalMinimums / totalAllocated) * 100;
  const pctReserve = (period.reserveAmount / totalAllocated) * 100;
  const pctAvailable =
    (period.liquidity.available_for_extra_debt / totalAllocated) * 100;

  // Upcoming 30-day events (chronological)
  const upcomingEvents = useMemo<UpcomingEventItem[]>(() => {
    const items: UpcomingEventItem[] = [];

    paychecks
      .filter((p) => p.activa)
      .forEach((p) => {
        const days = getDaysUntilDayOfMonth(p.dia_pago);
        if (days <= 30) {
          items.push({
            id: `paycheck-${p.id}`,
            title: p.nombre,
            kind: 'income',
            amount: Number(p.monto),
            daysUntil: days,
            dayOfMonth: p.dia_pago,
            href: '/ingresos',
          });
        }
      });

    recurringExpenses
      .filter((r) => r.activa)
      .forEach((r) => {
        const days = getDaysUntilDayOfMonth(r.dia_vencimiento);
        if (days <= 30) {
          items.push({
            id: `bill-${r.id}`,
            title: r.nombre,
            kind: 'bill',
            amount: Number(r.monto),
            daysUntil: days,
            dayOfMonth: r.dia_vencimiento,
            href: '/obligaciones',
          });
        }
      });

    activeDebts.forEach((d) => {
      if (d.fecha_pago) {
        const days = getDaysUntilDayOfMonth(d.fecha_pago);
        if (days <= 30) {
          items.push({
            id: `debt-${d.id}`,
            title: d.nombre,
            kind: 'debt',
            amount: Number(d.pago_minimo || 0),
            daysUntil: days,
            dayOfMonth: d.fecha_pago,
            href: `/deudas/${d.id}`,
          });
        }
      }
    });

    return items.sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 5);
  }, [paychecks, recurringExpenses, activeDebts]);

  const openPaymentForDebt = (debt: Debt, suggested?: number) => {
    setPaymentSuggestedAmount(suggested);
    setPaymentSheetDebt(debt);
  };

  return (
    <div className="relative space-y-5">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
            Hoy
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {period.periodLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddDebtOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-surface/80 backdrop-blur-md border border-border px-4 text-sm font-medium text-foreground hover:bg-surface-secondary apple-press cursor-pointer self-start sm:self-auto shadow-xs"
        >
          <Plus weight="bold" className="h-4 w-4 text-primary" />
          <span>Nueva deuda</span>
        </button>
      </div>

      {/* ── Row 1: Motivational Frosted Bento Hero ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left (7 cols): Target #1 Spotlight */}
        <div className="lg:col-span-7 apple-frost-hero p-5 sm:p-6 relative overflow-hidden flex flex-col justify-between">
          <CelebrationBurst burstKey={celebrationKey} />

          {targetDebt ? (
            <div className="space-y-5">
              {/* Top pill + Simulador link */}
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  <Target weight="duotone" className="h-4 w-4" />
                  <span>
                    Objetivo #1 ·{' '}
                    {strategy === 'avalancha' ? 'Avalancha' : 'Bola de Nieve'}
                  </span>
                </span>

                <Link
                  href={`/deudas/${targetDebt.id}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:opacity-80 transition-opacity"
                >
                  <span>Simulador</span>
                  <CaretRight weight="bold" className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Main Ring + Target Stats */}
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 sm:gap-6">
                <ProgressRing
                  percentage={targetPaidPct}
                  size={132}
                  strokeWidth={11}
                  sublabel="pagado"
                />

                <div className="flex-1 min-w-0 space-y-3 text-center sm:text-left">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-foreground text-title truncate">
                      {targetDebt.nombre}
                    </h2>
                    <p className="text-xs text-muted-foreground mt-0.5 text-numeric">
                      {
                        (DEBT_TYPE_META[targetDebt.tipo] || DEBT_TYPE_META.otro)
                          .shortLabel
                      }{' '}
                      · {targetDebt.tasa_interes_anual}% anual
                    </p>
                  </div>

                  <div>
                    <p className="text-3xl sm:text-4xl font-bold text-foreground text-display text-numeric">
                      $
                      <AnimatedNumber
                        value={Number(targetDebt.saldo_actual)}
                        decimals={2}
                      />
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      te faltan para liquidarla
                    </p>
                  </div>

                  {/* Time-to-kill countdown pill */}
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-surface/80 dark:bg-white/8 border border-border px-3 py-1 text-xs font-medium text-foreground">
                    {recommendedTargetPayment >= Number(targetDebt.saldo_actual) &&
                    recommendedTargetPayment > 0 ? (
                      <>
                        <Fire
                          weight="duotone"
                          className="h-4 w-4 text-warning shrink-0"
                        />
                        <span className="font-semibold">
                          ¡A 1 abono de liquidarla!
                        </span>
                      </>
                    ) : Number.isFinite(targetMonths) && targetMonths > 0 ? (
                      <>
                        <Sparkle
                          weight="fill"
                          className="h-3.5 w-3.5 text-primary shrink-0"
                        />
                        <span>
                          ~{targetMonths}{' '}
                          {targetMonths === 1 ? 'mes' : 'meses'} para liquidarla
                          ({formatEstimatedCompletionDate(targetMonths)})
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        Configura tus ingresos para ver tu cuenta regresiva
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openPaymentForDebt(
                      targetDebt,
                      recommendedTargetPayment > 0
                        ? recommendedTargetPayment
                        : undefined
                    )
                  }
                  className="inline-flex h-11 flex-1 sm:flex-initial items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer text-numeric shadow-sm"
                >
                  {recommendedTargetPayment > 0
                    ? `Atacar con $${formatMoney(recommendedTargetPayment)}`
                    : 'Registrar abono'}
                </button>

                <Link
                  href={`/deudas/${targetDebt.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-surface/70 dark:bg-white/6 border border-border px-4 text-sm font-medium text-foreground hover:bg-surface-secondary apple-press"
                >
                  Ver detalle
                </Link>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-6 py-4 text-center sm:text-left">
              <ProgressRing
                percentage={100}
                size={128}
                strokeWidth={11}
                sublabel="completado"
              />
              <div className="space-y-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-semibold text-success">
                  <Trophy weight="duotone" className="h-4 w-4" />
                  <span>Meta alcanzada</span>
                </span>
                <h2 className="text-2xl font-bold text-foreground text-title">
                  ¡Estás libre de deudas!
                </h2>
                <p className="text-xs text-muted-foreground max-w-sm">
                  No tienes créditos activos pendientes. Si registras uno nuevo, aquí aparecerá tu próximo objetivo.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddDebtOpen(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press cursor-pointer"
                >
                  <Plus weight="bold" className="h-3.5 w-3.5" />
                  Agregar deuda
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right (5 cols): Global Progress & Debt Kill Counter */}
        <div className="lg:col-span-5 apple-frost p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Camino a $0
                </p>
                <p className="text-sm font-semibold text-foreground mt-0.5">
                  {activeDebts.length === 0
                    ? 'Todas tus deudas liquidadas'
                    : `Te ${activeDebts.length === 1 ? 'falta' : 'faltan'} ${
                        activeDebts.length
                      } ${activeDebts.length === 1 ? 'deuda' : 'deudas'}`}
                </p>
              </div>

              <div className="text-right">
                <AnimatedNumber
                  value={percentPaid}
                  suffix="%"
                  className="text-3xl font-bold text-primary text-display"
                />
                {inactiveDebts.length > 0 && (
                  <p className="text-[11px] font-medium text-success mt-0.5">
                    {inactiveDebts.length}{' '}
                    {inactiveDebts.length === 1 ? 'liquidada' : 'liquidadas'}
                  </p>
                )}
              </div>
            </div>

            {/* Animated Linear Bar */}
            <div className="space-y-1.5">
              <div className="h-2.5 w-full rounded-full bg-surface-secondary/90 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percentPaid}%` }}
                  transition={{ type: 'spring', bounce: 0, duration: 0.9 }}
                  className="h-full rounded-full bg-primary"
                />
              </div>
              <div className="flex items-center justify-between text-xs text-muted-foreground text-numeric">
                <span>${formatMoney(totalPaidAllTime, 0)} pagados</span>
                <span>${formatMoney(totalActual, 0)} restantes</span>
              </div>
            </div>
          </div>

          {/* 2 Inset Frosted Mini-Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-surface/70 dark:bg-white/5 border border-border p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Pagado este mes
              </p>
              <p className="text-lg font-bold text-foreground text-numeric mt-0.5">
                $<AnimatedNumber value={totalPaidCurrentMonth} decimals={0} />
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {currentMonthPayments.length}{' '}
                {currentMonthPayments.length === 1 ? 'abono' : 'abonos'}
              </p>
            </div>

            <div className="rounded-2xl bg-surface/70 dark:bg-white/5 border border-border p-3">
              <p className="text-[11px] font-medium text-muted-foreground">
                Libre de deudas
              </p>
              <p className="text-lg font-bold text-foreground text-numeric mt-0.5">
                {estimatedMonths === 0
                  ? '¡Ya eres libre!'
                  : Number.isFinite(estimatedMonths)
                  ? `~${estimatedMonths} ${
                      estimatedMonths === 1 ? 'mes' : 'meses'
                    }`
                  : 'Por definir'}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {estimatedMonths === 0
                  ? 'Balance en $0'
                  : Number.isFinite(estimatedMonths)
                  ? formatEstimatedCompletionDate(estimatedMonths)
                  : 'Agrega ingresos'}
              </p>
            </div>
          </div>

          {/* Debt Kill Chain */}
          {trackerItems.length > 0 && (
            <div className="pt-1 border-t border-border/70">
              <DebtKillTracker items={trackerItems} />
            </div>
          )}
        </div>
      </section>

      {/* ── Row 2: Sleek Frosted Liquidity Strip ── */}
      <section className="apple-frost p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-sm font-semibold text-foreground">
              Liquidez de la quincena
            </span>
            <span className="text-xs text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground">
              Disponible para deuda:{' '}
              <strong className="text-primary font-bold text-numeric">
                ${formatMoney(period.liquidity.available_for_extra_debt)}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-3 text-xs text-muted-foreground text-numeric">
            <span>
              Seguro para gastar:{' '}
              <strong className="text-foreground font-semibold">
                ${formatMoney(period.liquidity.safe_to_spend)}
              </strong>
            </span>
            <span className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              Ingreso:{' '}
              <strong className="text-foreground font-semibold">
                ${formatMoney(period.totalIncome)}
              </strong>
            </span>
          </div>
        </div>

        {/* Thin Segmented Bar */}
        <div className="h-2 w-full rounded-full bg-surface-secondary/90 overflow-hidden flex gap-0.5">
          {pctObligations > 0 && (
            <div
              style={{ width: `${pctObligations}%` }}
              className="h-full bg-slate-400 dark:bg-slate-500 transition-all duration-300"
            />
          )}
          {pctMinimums > 0 && (
            <div
              style={{ width: `${pctMinimums}%` }}
              className="h-full bg-amber-500 transition-all duration-300"
            />
          )}
          {pctReserve > 0 && (
            <div
              style={{ width: `${pctReserve}%` }}
              className="h-full bg-sky-500 transition-all duration-300"
            />
          )}
          {pctAvailable > 0 && (
            <div
              style={{ width: `${pctAvailable}%` }}
              className="h-full bg-primary transition-all duration-300"
            />
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
            <span className="text-muted-foreground truncate">Facturas:</span>
            <span className="font-semibold text-foreground text-numeric">
              ${formatMoney(period.totalObligations, 0)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
            <span className="text-muted-foreground truncate">Mínimos:</span>
            <span className="font-semibold text-foreground text-numeric">
              ${formatMoney(period.totalMinimums, 0)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-sky-500 shrink-0" />
            <span className="text-muted-foreground truncate">Reserva:</span>
            <span className="font-semibold text-foreground text-numeric">
              ${formatMoney(period.reserveAmount, 0)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
            <span className="text-muted-foreground truncate">Extra deuda:</span>
            <span className="font-semibold text-primary text-numeric">
              ${formatMoney(period.liquidity.available_for_extra_debt, 0)}
            </span>
          </div>
        </div>

        {paychecks.length === 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl bg-surface/70 dark:bg-white/5 border border-border px-3.5 py-2.5 text-xs">
            <span className="text-muted-foreground">
              Agrega tus quincenas o ingresos para proyectar cuánto puedes abonar sin apretarte.
            </span>
            <Link
              href="/ingresos"
              className="inline-flex items-center gap-1 font-semibold text-primary hover:opacity-80 shrink-0"
            >
              <span>Configurar ingresos</span>
              <CaretRight weight="bold" className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {period.extraPaymentDecision.isReduced &&
          period.extraPaymentDecision.reductionReason && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 px-3.5 py-2.5 text-xs text-warning">
              <Warning weight="fill" className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{period.extraPaymentDecision.reductionReason}</p>
            </div>
          )}

        {healthAlerts.map((alert, idx) => (
          <div
            key={idx}
            className={cn(
              'flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs',
              alert.type === 'danger'
                ? 'bg-destructive/10 border-destructive/20 text-destructive'
                : alert.type === 'warning'
                ? 'bg-amber-500/10 border-amber-500/20 text-warning'
                : 'bg-accent border-primary/20 text-accent-foreground'
            )}
          >
            <Warning weight="fill" className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">{alert.title}</p>
              <p className="opacity-90 mt-0.5">{alert.message}</p>
            </div>
          </div>
        ))}
      </section>

      {/* ── Row 3: Tactical Split ── */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Tu ruta de ataque */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-foreground text-title">
              Tu ruta de ataque
            </h2>
            {activeDebts.length > 0 && (
              <SegmentedControl<StrategyType>
                layoutId="dash-strategy"
                size="sm"
                ariaLabel="Estrategia de pago"
                value={strategy}
                onChange={handleStrategyChange}
                options={[
                  { value: 'avalancha', label: 'Avalancha' },
                  { value: 'bola_nieve', label: 'Bola de Nieve' },
                ]}
              />
            )}
          </div>

          {activeDebts.length === 0 ? (
            <div className="apple-frost p-10 text-center space-y-3">
              <CheckCircle
                weight="duotone"
                className="h-9 w-9 text-success mx-auto"
              />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-foreground">
                  Sin deudas activas
                </h3>
                <p className="text-xs text-muted-foreground max-w-xs mx-auto">
                  Registra una tarjeta o préstamo para armar tu plan de ataque.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddDebtOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press cursor-pointer"
              >
                <Plus weight="bold" className="h-3.5 w-3.5" />
                Agregar deuda
              </button>
            </div>
          ) : (
            <div className="apple-frost divide-y divide-border overflow-hidden">
              {strategyResult.sortedDebts.map((debt, index) => {
                const meta = DEBT_TYPE_META[debt.tipo] || DEBT_TYPE_META.otro;
                const Icon = meta.icon;
                const planItem = planItemMap.get(debt.id);
                const recommended = planItem ? planItem.totalPayment : 0;
                const daysToCutoff = getDaysUntilDayOfMonth(debt.fecha_corte);
                const isCutoffNear = daysToCutoff <= 5;
                const paidPct =
                  Number(debt.monto_original) > 0
                    ? Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round(
                            ((Number(debt.monto_original) -
                              Number(debt.saldo_actual)) /
                              Number(debt.monto_original)) *
                              100
                          )
                        )
                      )
                    : 0;

                return (
                  <div key={debt.id} className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            meta.colorClass
                          )}
                        >
                          <Icon weight="duotone" className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-semibold text-numeric',
                                index === 0
                                  ? 'bg-accent text-accent-foreground'
                                  : 'bg-surface-secondary text-muted-foreground'
                              )}
                            >
                              #{index + 1}
                            </span>
                            <Link
                              href={`/deudas/${debt.id}`}
                              className="text-sm font-semibold text-foreground hover:text-primary transition-colors truncate"
                            >
                              {debt.nombre}
                            </Link>
                            {isCutoffNear && (
                              <span className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-semibold text-warning">
                                Corte en {daysToCutoff}d
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 text-numeric">
                            {debt.tasa_interes_anual}% anual · {paidPct}% pagado
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-base font-semibold text-foreground text-numeric">
                          ${formatMoney(Number(debt.saldo_actual))}
                        </p>
                        {recommended > 0 && (
                          <p className="text-[11px] font-medium text-primary text-numeric">
                            Sugerido: ${formatMoney(recommended, 0)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="h-1.5 flex-1 rounded-full bg-surface-secondary overflow-hidden">
                        <div
                          style={{ width: `${paidPct}%` }}
                          className="h-full rounded-full bg-primary transition-all duration-500"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            openPaymentForDebt(
                              debt,
                              recommended > 0 ? recommended : undefined
                            )
                          }
                          className="h-8 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer"
                        >
                          Abonar
                        </button>
                        <Link
                          href={`/deudas/${debt.id}`}
                          aria-label={`Ver detalle de ${debt.nombre}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-secondary apple-press"
                        >
                          <CaretRight weight="bold" className="h-4 w-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Próximos movimientos */}
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground text-title">
              Próximos movimientos
            </h2>
            <Link
              href="/gastos?tab=facturas"
              className="text-xs font-medium text-primary hover:opacity-80"
            >
              Ver facturas
            </Link>
          </div>

          <div className="apple-frost overflow-hidden">
            {period.timeline.hasLiquidityBottleneck && (
              <div className="px-4 py-3 bg-amber-500/10 border-b border-border flex items-start gap-2 text-xs text-warning">
                <Warning weight="fill" className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Posible cuello de botella alrededor de{' '}
                  {period.timeline.bottleneckDate || 'los próximos vencimientos'}.
                </span>
              </div>
            )}

            {upcomingEvents.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CalendarBlank
                  weight="duotone"
                  className="h-7 w-7 text-muted-foreground mx-auto"
                />
                <p className="text-sm font-medium text-foreground">
                  Sin fechas registradas
                </p>
                <p className="text-xs text-muted-foreground">
                  Configura días de pago en{' '}
                  <Link href="/ingresos" className="text-primary hover:underline">
                    Ingresos
                  </Link>{' '}
                  y{' '}
                  <Link
                    href="/obligaciones"
                    className="text-primary hover:underline"
                  >
                    Facturas
                  </Link>{' '}
                  para anticipar tu flujo.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id}>
                    <Link
                      href={ev.href || '/'}
                      className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-surface-secondary/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                            ev.kind === 'income'
                              ? 'bg-emerald-500/12 text-success'
                              : ev.kind === 'debt'
                              ? 'bg-amber-500/12 text-warning'
                              : 'bg-surface-secondary text-muted-foreground'
                          )}
                        >
                          {ev.kind === 'income' ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </span>

                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {ev.title}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatRelativeDays(ev.daysUntil)} · Día {ev.dayOfMonth}
                          </p>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'text-sm font-semibold text-numeric shrink-0',
                          ev.kind === 'income' ? 'text-success' : 'text-foreground'
                        )}
                      >
                        {ev.kind === 'income' ? '+' : '-'}${formatMoney(ev.amount)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ── Liquidated / Inactive Debts ── */}
      {inactiveDebts.length > 0 && (
        <section className="pt-1">
          <details className="apple-frost overflow-hidden group">
            <summary className="list-none flex items-center justify-between px-5 py-3.5 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer select-none">
              <span>Deudas liquidadas ({inactiveDebts.length})</span>
              <CaretRight
                weight="bold"
                className="h-4 w-4 transition-transform group-open:rotate-90"
              />
            </summary>
            <div className="divide-y divide-border border-t border-border">
              {inactiveDebts.map((debt) => (
                <Link
                  key={debt.id}
                  href={`/deudas/${debt.id}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-surface-secondary/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-medium text-muted-foreground line-through">
                      {debt.nombre}
                    </p>
                    <p className="text-xs text-muted-foreground text-numeric">
                      Original: ${formatMoney(Number(debt.monto_original))} ·{' '}
                      {debt.tasa_interes_anual}% anual
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                    Liquidada
                  </span>
                </Link>
              ))}
            </div>
          </details>
        </section>
      )}

      {/* ── Sheets ── */}
      <DebtPaymentSheet
        open={Boolean(paymentSheetDebt)}
        onOpenChange={(open) => {
          if (!open) setPaymentSheetDebt(null);
        }}
        debt={paymentSheetDebt}
        suggestedAmount={paymentSuggestedAmount}
        onSuccess={() => setCelebrationKey((k) => k + 1)}
      />

      <DebtFormSheet
        open={isAddDebtOpen}
        onOpenChange={setIsAddDebtOpen}
        mode="create"
      />
    </div>
  );
}
