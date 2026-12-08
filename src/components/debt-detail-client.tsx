'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  CalendarBlank,
  CheckCircle,
  Clock,
  PencilSimple,
  Plus,
  SlidersHorizontal,
} from '@phosphor-icons/react';
import type { Debt, Payment } from '@/types/debt';
import {
  DEBT_TYPE_META,
  DebtFormSheet,
  DebtPaymentSheet,
} from '@/components/debts/debt-sheets';
import {
  AnimatedNumber,
  CelebrationBurst,
} from '@/components/dashboard/motivation-widgets';
import { cn } from '@/lib/utils';

interface DebtDetailClientProps {
  debt: Debt;
  payments: Payment[];
}

function formatMoney(value: number, decimals = 2): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function simulateSingleDebtPayoff(
  balance: number,
  annualRate: number,
  monthlyPayment: number
): { months: number; totalInterest: number } {
  if (balance <= 0) return { months: 0, totalInterest: 0 };
  if (monthlyPayment <= 0) return { months: Infinity, totalInterest: Infinity };

  const monthlyRate = Math.max(0, annualRate) / 100 / 12;
  let remaining = balance;
  let totalInterest = 0;
  let months = 0;
  const maxMonths = 360;

  while (remaining > 0.01 && months < maxMonths) {
    const interest = remaining * monthlyRate;
    if (monthlyPayment <= interest && monthlyRate > 0) {
      return { months: Infinity, totalInterest: Infinity };
    }
    const payment = Math.min(remaining + interest, monthlyPayment);
    remaining = Math.max(0, remaining + interest - payment);
    totalInterest += interest;
    months++;
  }

  if (months >= maxMonths && remaining > 0.01) {
    return { months: Infinity, totalInterest: Infinity };
  }

  return {
    months,
    totalInterest: Math.round(totalInterest * 100) / 100,
  };
}

function formatEstimatedDate(months: number): string {
  if (!Number.isFinite(months) || months <= 0) return 'Por definir';
  const target = new Date();
  target.setMonth(target.getMonth() + Math.ceil(months));
  const formatted = target.toLocaleDateString('es-SV', {
    month: 'long',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export default function DebtDetailClient({
  debt,
  payments,
}: DebtDetailClientProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [suggestedPayAmount, setSuggestedPayAmount] = useState<
    number | undefined
  >(undefined);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Simulator state
  const [extraMonthly, setExtraMonthly] = useState(0);
  const [celebrationKey, setCelebrationKey] = useState(0);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('editar') === 'true' || params.get('edit') === 'true') {
        setIsEditOpen(true);
        const url = new URL(window.location.href);
        url.searchParams.delete('editar');
        url.searchParams.delete('edit');
        window.history.replaceState({}, '', url.pathname);
      }
    }
  }, []);

  const isLiquidated = debt.saldo_actual <= 0 || !debt.activa;
  const meta = DEBT_TYPE_META[debt.tipo] || DEBT_TYPE_META.otro;
  const Icon = meta.icon;

  const paidAmount = Math.max(
    0,
    Number(debt.monto_original) - Number(debt.saldo_actual)
  );
  const paidPct =
    Number(debt.monto_original) > 0
      ? Math.max(
          0,
          Math.min(
            100,
            Math.round((paidAmount / Number(debt.monto_original)) * 100)
          )
        )
      : 0;

  // Accurate chronological chart data (fixes unsorted iteration bug)
  const chartData = useMemo(() => {
    if (payments.length === 0) {
      return [
        { fecha: 'Inicio', saldo: Number(debt.monto_original) },
        { fecha: 'Hoy', saldo: Number(debt.saldo_actual) },
      ];
    }

    const sortedAsc = [...payments].sort(
      (a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime()
    );

    const points: { fecha: string; saldo: number }[] = [
      { fecha: 'Hoy', saldo: Math.round(Number(debt.saldo_actual) * 100) / 100 },
    ];

    let runningBalance = Number(debt.saldo_actual);
    for (let i = sortedAsc.length - 1; i >= 0; i--) {
      const p = sortedAsc[i];
      runningBalance += Number(p.monto);
      const label = new Date(p.fecha).toLocaleDateString('es-SV', {
        month: 'short',
        day: 'numeric',
      });
      points.push({
        fecha: label,
        saldo: Math.round(runningBalance * 100) / 100,
      });
    }

    return points.reverse();
  }, [payments, debt.monto_original, debt.saldo_actual]);

  // Payoff Simulator calculations
  const baselineMonthly =
    Number(debt.pago_minimo) > 0
      ? Number(debt.pago_minimo)
      : Math.max(25, Math.ceil(Number(debt.saldo_actual) * 0.05));

  const maxSliderExtra = Math.max(
    300,
    Math.min(2000, Math.ceil(Number(debt.saldo_actual) / 2 / 10) * 10)
  );

  const baseSim = useMemo(
    () =>
      simulateSingleDebtPayoff(
        Number(debt.saldo_actual),
        Number(debt.tasa_interes_anual || 0),
        baselineMonthly
      ),
    [debt.saldo_actual, debt.tasa_interes_anual, baselineMonthly]
  );

  const extraSim = useMemo(
    () =>
      simulateSingleDebtPayoff(
        Number(debt.saldo_actual),
        Number(debt.tasa_interes_anual || 0),
        baselineMonthly + extraMonthly
      ),
    [debt.saldo_actual, debt.tasa_interes_anual, baselineMonthly, extraMonthly]
  );

  const monthsSaved =
    Number.isFinite(baseSim.months) && Number.isFinite(extraSim.months)
      ? Math.max(0, baseSim.months - extraSim.months)
      : 0;
  const interestSaved =
    Number.isFinite(baseSim.totalInterest) &&
    Number.isFinite(extraSim.totalInterest)
      ? Math.max(
          0,
          Math.round((baseSim.totalInterest - extraSim.totalInterest) * 100) /
            100
        )
      : 0;

  const openPayment = (prefill?: number) => {
    setSuggestedPayAmount(prefill);
    setIsPaymentOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* ── Top Action Bar ── */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/deudas"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Deudas</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface border border-border px-3.5 text-xs font-medium text-foreground hover:bg-surface-secondary apple-press cursor-pointer"
          >
            <PencilSimple className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Editar</span>
          </button>

          {!isLiquidated && (
            <button
              type="button"
              onClick={() => openPayment()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer"
            >
              <Plus weight="bold" className="h-3.5 w-3.5" />
              <span>Abonar</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Liquidated Banner ── */}
      {isLiquidated && (
        <div className="apple-frost p-5 border-emerald-500/25 bg-emerald-500/10 flex items-start gap-3.5">
          <CheckCircle weight="duotone" className="h-6 w-6 text-success shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Deuda liquidada
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
              Esta cuenta ya está saldada y no se incluye en los cálculos de deuda activa.
            </p>
          </div>
        </div>
      )}

      {/* ── Hero Balance & Specs Card ── */}
      <section className="apple-frost-hero p-5 sm:p-6 space-y-5 relative overflow-hidden">
        <CelebrationBurst burstKey={celebrationKey} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
                meta.colorClass
              )}
            >
              <Icon weight="duotone" className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-title">
              {debt.nombre}
            </h1>
          </div>

          <div className="sm:text-right">
            <p className="text-xs font-medium text-muted-foreground">
              Saldo pendiente
            </p>
            <p className="text-3xl sm:text-4xl font-bold text-foreground text-display text-numeric mt-0.5">
              $<AnimatedNumber value={Number(debt.saldo_actual)} decimals={2} />
            </p>
            <p className="text-xs text-muted-foreground text-numeric mt-0.5">
              de ${formatMoney(Number(debt.monto_original))} originales
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-2 w-full rounded-full bg-surface-secondary overflow-hidden">
            <div
              style={{ width: `${paidPct}%` }}
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground text-numeric">
            <span>{paidPct}% pagado</span>
            <span>Abonado total: ${formatMoney(paidAmount)}</span>
          </div>
        </div>

        {/* Metadata Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Tasa anual
            </p>
            <p className="text-sm font-semibold text-foreground text-numeric mt-0.5">
              {debt.tasa_interes_anual}%
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Pago mínimo
            </p>
            <p className="text-sm font-semibold text-foreground text-numeric mt-0.5">
              ${formatMoney(Number(debt.pago_minimo || 0))}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Día de corte
            </p>
            <p className="text-sm font-semibold text-foreground text-numeric mt-0.5">
              {debt.fecha_corte ? `Día ${debt.fecha_corte}` : 'No definido'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">
              Día de pago
            </p>
            <p className="text-sm font-semibold text-foreground text-numeric mt-0.5">
              {debt.fecha_pago ? `Día ${debt.fecha_pago}` : 'No definido'}
            </p>
          </div>
        </div>
      </section>

      {/* ── Interactive Payoff Simulator ── */}
      {!isLiquidated && (
        <section className="apple-frost p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal weight="duotone" className="h-4 w-4 text-primary" />
              <h2 className="text-base font-semibold text-foreground text-title">
                Simulador de abono extra
              </h2>
            </div>
            <span className="text-xs text-muted-foreground text-numeric">
              Base mensual: ${formatMoney(baselineMonthly)} + Extra: $
              {formatMoney(extraMonthly, 0)}
            </span>
          </div>

          {/* Direct-manipulation Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="extra-sim-slider"
                className="text-xs font-medium text-muted-foreground"
              >
                ¿Cuánto extra podrías abonar al mes?
              </label>
              <span className="text-lg font-bold text-primary text-numeric">
                +${formatMoney(extraMonthly, 0)} / mes
              </span>
            </div>

            <input
              id="extra-sim-slider"
              type="range"
              min={0}
              max={maxSliderExtra}
              step={5}
              value={extraMonthly}
              onChange={(e) => setExtraMonthly(Number(e.target.value))}
              className="w-full cursor-pointer"
            />

            <div className="flex flex-wrap gap-1.5">
              {[0, 25, 50, 100, 200].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setExtraMonthly(Math.min(maxSliderExtra, preset))
                  }
                  className={cn(
                    'rounded-lg px-2.5 py-1 text-xs font-medium apple-press cursor-pointer text-numeric',
                    extraMonthly === preset
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-surface-secondary text-foreground hover:bg-surface-tertiary'
                  )}
                >
                  +${preset}
                </button>
              ))}
            </div>
          </div>

          {/* Live Readout */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-surface/70 dark:bg-white/5 border border-border p-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Tiempo estimado
              </p>
              <p className="text-xl font-bold text-foreground text-numeric mt-1">
                {Number.isFinite(extraSim.months)
                  ? `~${extraSim.months} ${
                      extraSim.months === 1 ? 'mes' : 'meses'
                    }`
                  : 'Pago insuficiente'}
              </p>
              {monthsSaved > 0 && (
                <span className="inline-block mt-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-success text-numeric">
                  Ahorras {monthsSaved}{' '}
                  {monthsSaved === 1 ? 'mes' : 'meses'}
                </span>
              )}
            </div>

            <div className="rounded-xl bg-surface/70 dark:bg-white/5 border border-border p-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Intereses totales estimados
              </p>
              <p className="text-xl font-bold text-foreground text-numeric mt-1">
                {Number.isFinite(extraSim.totalInterest)
                  ? `$${formatMoney(extraSim.totalInterest)}`
                  : '--'}
              </p>
              {interestSaved > 0 && (
                <span className="inline-block mt-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[11px] font-semibold text-success text-numeric">
                  Ahorras ${formatMoney(interestSaved)}
                </span>
              )}
            </div>

            <div className="rounded-xl bg-surface/70 dark:bg-white/5 border border-border p-3.5 flex flex-col justify-between">
              <div>
                <p className="text-[11px] font-medium text-muted-foreground">
                  Fecha estimada de salida
                </p>
                <p className="text-base font-semibold text-foreground mt-1">
                  {formatEstimatedDate(extraSim.months)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openPayment(baselineMonthly + extraMonthly)}
                className="mt-3 h-9 w-full rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer text-numeric"
              >
                Abonar ${formatMoney(baselineMonthly + extraMonthly, 0)} ahora
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ── Balance Evolution Chart ── */}
      {payments.length > 0 && (
        <section className="apple-frost p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-foreground text-title">
              Evolución del saldo
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Historial reconstruido en orden cronológico a partir de tus abonos.
            </p>
          </div>

          <div className="h-64 w-full">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="debtBalanceFill"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="var(--primary)"
                        stopOpacity={0.22}
                      />
                      <stop
                        offset="95%"
                        stopColor="var(--primary)"
                        stopOpacity={0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--border)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="fecha"
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="var(--muted-foreground)"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--popover)',
                      borderColor: 'var(--border)',
                      borderRadius: '12px',
                      color: 'var(--popover-foreground)',
                      fontSize: '12px',
                    }}
                    formatter={(value) => [
                      `$${Number(value).toLocaleString('es-SV', {
                        minimumFractionDigits: 2,
                      })}`,
                      'Saldo',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="saldo"
                    stroke="var(--primary)"
                    strokeWidth={2.5}
                    fill="url(#debtBalanceFill)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full rounded-xl bg-surface-secondary animate-pulse" />
            )}
          </div>
        </section>
      )}

      {/* ── Payment History ── */}
      <section className="apple-frost overflow-hidden">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground text-title">
              Historial de abonos
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {payments.length}{' '}
              {payments.length === 1 ? 'pago registrado' : 'pagos registrados'}
            </p>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Clock weight="duotone" className="h-7 w-7 text-muted-foreground mx-auto" />
            <p className="text-sm font-medium text-foreground">
              Aún no hay abonos registrados
            </p>
            <p className="text-xs text-muted-foreground">
              Cuando registres tu primer pago verás aquí la evolución de tu saldo.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {payments.map((p) => (
              <li
                key={p.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {p.nota || 'Abono registrado'}
                  </p>
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                    <CalendarBlank className="h-3.5 w-3.5" />
                    <span>
                      {new Date(p.fecha).toLocaleDateString('es-SV', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                  </p>
                </div>

                <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-sm font-semibold text-success text-numeric shrink-0">
                  -${formatMoney(Number(p.monto))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ── Sheets ── */}
      <DebtPaymentSheet
        open={isPaymentOpen}
        onOpenChange={setIsPaymentOpen}
        debt={debt}
        suggestedAmount={suggestedPayAmount}
        onSuccess={() => setCelebrationKey((k) => k + 1)}
      />

      <DebtFormSheet
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
        mode="edit"
        debt={debt}
        onDeleted={() => {
          router.push('/deudas');
          router.refresh();
        }}
      />
    </div>
  );
}
