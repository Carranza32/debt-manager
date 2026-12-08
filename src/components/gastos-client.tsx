'use client';

import React, { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import {
  ArrowSquareOut,
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Image as ImageIcon,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Receipt,
  Tag,
  Trash,
  TrendDown,
  TrendUp,
  X,
} from '@phosphor-icons/react';
import { eliminarGasto } from '@/app/actions/expenses';
import { definirPresupuesto } from '@/app/actions/budgets';
import type { UserSettings } from '@/types/debt';
import type { Paycheck, RecurringExpense } from '@/types/finance';
import CategoryIcon from '@/components/category-icon';
import { SegmentedControl } from '@/components/apple/segmented-control';
import { AppleSheet } from '@/components/apple/sheet';
import { ConfirmDialog } from '@/components/apple/confirm-dialog';
import {
  ExpenseSheet,
  type EditableExpense,
} from '@/components/flujo/expense-sheet';
import { IngresosClient } from '@/components/ingresos-client';
import { ObligacionesClient } from '@/components/obligaciones-client';
import { cn } from '@/lib/utils';

type FlujoTab = 'gastos' | 'presupuestos' | 'facturas' | 'ingresos';

interface GastosClientProps {
  initialExpenses: any[];
  prevExpenses: any[];
  categories: any[];
  budgetProgress: any[];
  settings: UserSettings;
  paychecks?: Paycheck[];
  recurringExpenses?: RecurringExpense[];
  currentMonth: number;
  currentYear: number;
  initialTab?: FlujoTab;
  frequentMerchants?: string[];
  merchantCategoriesMap?: Record<string, string>;
}

function formatMoney(value: number, decimals = 2): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatMonthLabel(month: number, year: number): string {
  const date = new Date(year, month - 1, 1);
  const label = date.toLocaleDateString('es-SV', {
    month: 'long',
    year: 'numeric',
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function GastosClient({
  initialExpenses,
  prevExpenses,
  categories,
  budgetProgress,
  settings,
  paychecks = [],
  recurringExpenses = [],
  currentMonth,
  currentYear,
  initialTab = 'gastos',
  frequentMerchants = [],
  merchantCategoriesMap = {},
}: GastosClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);

  const [activeTab, setActiveTab] = useState<FlujoTab>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all');

  // Expense create/edit sheets
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<EditableExpense | null>(
    null
  );
  const [deleteExpenseTarget, setDeleteExpenseTarget] = useState<any | null>(
    null
  );
  const [ticketPreviewExpense, setTicketPreviewExpense] = useState<any | null>(
    null
  );

  // Budget edit sheet
  const [budgetCategory, setBudgetCategory] = useState<any | null>(null);
  const [budgetLimit, setBudgetLimit] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('nuevo') === 'true' || params.get('add-expense') === 'true') {
        setIsAddExpenseOpen(true);
        const url = new URL(window.location.href);
        url.searchParams.delete('nuevo');
        url.searchParams.delete('add-expense');
        window.history.replaceState(
          {},
          '',
          url.pathname + (url.search ? url.search : '')
        );
      }
    }
  }, []);

  const now = new Date();
  const isCurrentMonth =
    currentMonth === now.getMonth() + 1 && currentYear === now.getFullYear();

  const navigateMonth = (delta: number) => {
    let nextMonth = currentMonth + delta;
    let nextYear = currentYear;
    if (nextMonth < 1) {
      nextMonth = 12;
      nextYear -= 1;
    } else if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }
    router.push(`/gastos?mes=${nextMonth}&anio=${nextYear}&tab=${activeTab}`);
  };

  const resetToCurrentMonth = () => {
    const m = now.getMonth() + 1;
    const y = now.getFullYear();
    router.push(`/gastos?mes=${m}&anio=${y}&tab=${activeTab}`);
  };

  // Totals
  const totalGastoMes = initialExpenses.reduce(
    (sum, e) => sum + Number(e.monto),
    0
  );
  const realPaycheckIncome = paychecks.reduce((sum, p) => {
    if (!p.activa) return sum;
    if (p.frecuencia === 'quincenal') return sum + Number(p.monto) * 2;
    if (p.frecuencia === 'semanal') return sum + Number(p.monto) * 4;
    return sum + Number(p.monto);
  }, 0);
  const ingreso =
    realPaycheckIncome > 0
      ? realPaycheckIncome
      : Number(settings.ingreso_mensual || 0);
  const excedenteReal = Math.max(0, ingreso - totalGastoMes);
  const totalPresupuestado = budgetProgress.reduce(
    (sum, b) => sum + Number(b.monto_limite || 0),
    0
  );

  // Filtered & grouped expenses
  const filteredExpenses = useMemo(() => {
    return initialExpenses.filter((e) => {
      const matchSearch =
        !searchTerm ||
        e.comercio.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.nota && e.nota.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchCat =
        selectedCategoryFilter === 'all' ||
        e.categoria_id === selectedCategoryFilter;
      return matchSearch && matchCat;
    });
  }, [initialExpenses, searchTerm, selectedCategoryFilter]);

  const groupedExpenses = useMemo(() => {
    const groups: Record<string, any[]> = {};
    filteredExpenses.forEach((e) => {
      const raw = new Date(e.fecha).toLocaleDateString('es-SV', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
      const label = raw.charAt(0).toUpperCase() + raw.slice(1);
      groups[label] = groups[label] || [];
      groups[label].push(e);
    });
    return groups;
  }, [filteredExpenses]);

  // Analytics data
  const pieChartData = useMemo(() => {
    const dataMap: Record<string, { value: number; color: string }> = {};
    initialExpenses.forEach((e) => {
      const catName = e.categories?.nombre || 'Sin categoría';
      const color = e.categories?.color || '#8E8E93';
      dataMap[catName] = dataMap[catName] || { value: 0, color };
      dataMap[catName].value += Number(e.monto);
    });
    return Object.keys(dataMap)
      .map((name) => ({
        name,
        value: Number(dataMap[name].value.toFixed(2)),
        color: dataMap[name].color,
      }))
      .sort((a, b) => b.value - a.value);
  }, [initialExpenses]);

  const topMerchants = useMemo(() => {
    const merchants: Record<string, number> = {};
    initialExpenses.forEach((e) => {
      const name = e.comercio.trim();
      merchants[name] = (merchants[name] || 0) + Number(e.monto);
    });
    return Object.keys(merchants)
      .map((name) => ({ name, total: merchants[name] }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [initialExpenses]);

  const momComparison = useMemo(() => {
    return categories
      .map((cat) => {
        const currSum = initialExpenses
          .filter((e) => e.categoria_id === cat.id)
          .reduce((sum, e) => sum + Number(e.monto), 0);
        const prevSum = prevExpenses
          .filter((e) => e.categoria_id === cat.id)
          .reduce((sum, e) => sum + Number(e.monto), 0);
        return {
          id: cat.id,
          nombre: cat.nombre,
          color: cat.color,
          icono: cat.icono,
          currSum,
          prevSum,
          diff: currSum - prevSum,
        };
      })
      .filter((item) => item.currSum > 0 || item.prevSum > 0);
  }, [categories, initialExpenses, prevExpenses]);

  const handleConfirmDeleteExpense = () => {
    if (!deleteExpenseTarget) return;
    startTransition(async () => {
      try {
        await eliminarGasto(deleteExpenseTarget.id);
        toast.success('Gasto eliminado');
        setDeleteExpenseTarget(null);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al eliminar el gasto');
      }
    });
  };

  const handleBudgetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetCategory || budgetLimit === '' || Number(budgetLimit) < 0) {
      toast.error('Ingresa un monto límite válido.');
      return;
    }
    startTransition(async () => {
      try {
        await definirPresupuesto(
          budgetCategory.id,
          Number(budgetLimit),
          currentMonth,
          currentYear
        );
        toast.success(`Presupuesto de ${budgetCategory.nombre} guardado`);
        setBudgetCategory(null);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar presupuesto');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
            Flujo
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gastos diarios, presupuestos, facturas fijas e ingresos en un solo lugar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddExpenseOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
        >
          <Plus weight="bold" className="h-4 w-4" />
          <span>Registrar gasto</span>
        </button>
      </div>

      {/* ── Unified 4-Tab Segmented Control ── */}
      <div>
        <SegmentedControl<FlujoTab>
          layoutId="flujo-tabs"
          ariaLabel="Secciones de Flujo"
          size="sm"
          fullWidth
          className="w-full sm:w-fit"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: 'gastos', label: 'Gastos' },
            { value: 'presupuestos', label: 'Presupuestos' },
            { value: 'facturas', label: 'Facturas' },
            { value: 'ingresos', label: 'Ingresos' },
          ]}
        />
      </div>

      {/* ================= TAB: GASTOS ================= */}
      {activeTab === 'gastos' && (
        <div className="space-y-6">
          {/* Month Navigator */}
          <div className="flex items-center justify-between gap-3 apple-frost px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigateMonth(-1)}
                aria-label="Mes anterior"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-secondary text-foreground hover:bg-surface-tertiary apple-press cursor-pointer"
              >
                <CaretLeft weight="bold" className="h-4 w-4" />
              </button>
              <span className="text-sm font-semibold text-foreground min-w-[140px] text-center">
                {formatMonthLabel(currentMonth, currentYear)}
              </span>
              <button
                type="button"
                onClick={() => navigateMonth(1)}
                aria-label="Mes siguiente"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-secondary text-foreground hover:bg-surface-tertiary apple-press cursor-pointer"
              >
                <CaretRight weight="bold" className="h-4 w-4" />
              </button>
            </div>

            {!isCurrentMonth && (
              <button
                type="button"
                onClick={resetToCurrentMonth}
                className="rounded-lg bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground hover:opacity-85 apple-press cursor-pointer"
              >
                Mes actual
              </button>
            )}
          </div>

          {/* 3 Compact KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="apple-frost p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Gastado en el mes
              </p>
              <p className="text-2xl font-bold text-foreground text-numeric mt-1.5">
                ${formatMoney(totalGastoMes)}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {initialExpenses.length}{' '}
                {initialExpenses.length === 1 ? 'movimiento' : 'movimientos'}
              </p>
            </div>

            <div className="apple-frost-hero p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Disponible tras gastos
              </p>
              <p className="text-2xl font-bold text-success text-numeric mt-1.5">
                ${formatMoney(excedenteReal)}
              </p>
              <p className="text-xs text-muted-foreground mt-1 text-numeric">
                Ingreso ref: ${formatMoney(ingreso, 0)}
              </p>
            </div>

            <div className="apple-frost p-5">
              <p className="text-xs font-medium text-muted-foreground">
                Presupuesto total
              </p>
              <p className="text-2xl font-bold text-foreground text-numeric mt-1.5">
                {totalPresupuestado > 0
                  ? `$${formatMoney(totalPresupuestado)}`
                  : 'Sin definir'}
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('presupuestos')}
                className="text-xs font-medium text-primary hover:opacity-80 mt-1 cursor-pointer"
              >
                Ajustar presupuestos
              </button>
            </div>
          </div>

          {/* Search + Category Filter */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar por comercio o nota..."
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
              aria-label="Filtrar por categoría"
              value={selectedCategoryFilter}
              onChange={(e) => setSelectedCategoryFilter(e.target.value)}
              className="h-10 px-3 text-sm sm:w-52"
            >
              <option value="all">Todas las categorías</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nombre}
                </option>
              ))}
            </select>
          </div>

          {/* Expenses History */}
          {Object.keys(groupedExpenses).length === 0 ? (
            <div className="apple-frost p-10 text-center space-y-2">
              <Receipt weight="duotone" className="h-8 w-8 text-muted-foreground mx-auto" />
              <p className="text-sm font-semibold text-foreground">
                Sin gastos en este período
              </p>
              <p className="text-xs text-muted-foreground">
                Registra un gasto manual o escanea un ticket para verlo aquí.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {Object.keys(groupedExpenses).map((dateGroup) => (
                <div key={dateGroup} className="space-y-2">
                  <h2 className="text-xs font-medium text-muted-foreground px-1 flex items-center gap-1.5">
                    <CalendarBlank className="h-3.5 w-3.5" />
                    <span>{dateGroup}</span>
                  </h2>

                  <div className="apple-frost divide-y divide-border overflow-hidden">
                    {groupedExpenses[dateGroup].map((e) => (
                      <div
                        key={e.id}
                        className="p-4 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            style={{
                              backgroundColor: e.categories
                                ? `${e.categories.color}18`
                                : 'var(--surface-secondary)',
                              color: e.categories
                                ? e.categories.color
                                : 'var(--muted-foreground)',
                            }}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          >
                            <CategoryIcon
                              name={e.categories?.icono || 'HelpCircle'}
                              className="h-4.5 w-4.5"
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-semibold text-foreground truncate">
                                {e.comercio}
                              </p>
                              {e.ticket_imagen_url && (
                                <button
                                  type="button"
                                  onClick={() => setTicketPreviewExpense(e)}
                                  className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-foreground hover:opacity-85 cursor-pointer shrink-0"
                                >
                                  <ImageIcon className="h-3 w-3" />
                                  Ticket
                                </button>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                              {e.categories?.nombre || 'Sin categoría'}
                              {e.nota ? ` · ${e.nota}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-sm font-semibold text-foreground text-numeric mr-1">
                            -${formatMoney(Number(e.monto))}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingExpense({
                                id: e.id,
                                comercio: e.comercio,
                                monto: Number(e.monto),
                                fecha: e.fecha,
                                categoria_id: e.categoria_id,
                                nota: e.nota,
                                ticket_imagen_url: e.ticket_imagen_url,
                              })
                            }
                            aria-label={`Editar ${e.comercio}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-secondary apple-press cursor-pointer"
                          >
                            <PencilSimple className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteExpenseTarget(e)}
                            aria-label={`Eliminar ${e.comercio}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
                          >
                            <Trash className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Monthly Analysis Section */}
          <div className="grid gap-6 md:grid-cols-2">
            {/* Donut Chart */}
            <div className="apple-frost p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground text-title">
                  Gasto por categoría
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Distribución del mes seleccionado.
                </p>
              </div>

              {pieChartData.length === 0 ? (
                <p className="text-xs text-muted-foreground py-12 text-center">
                  No hay datos suficientes para graficar.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="relative h-52 w-full">
                    {mounted ? (
                      <>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pieChartData}
                              cx="50%"
                              cy="50%"
                              innerRadius={58}
                              outerRadius={80}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {pieChartData.map((entry, idx) => (
                                <Cell key={idx} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              contentStyle={{
                                backgroundColor: 'var(--popover)',
                                borderColor: 'var(--border)',
                                borderRadius: '12px',
                                color: 'var(--popover-foreground)',
                                fontSize: '12px',
                              }}
                              formatter={(val) => [`$${formatMoney(Number(val))}`]}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Total
                          </span>
                          <span className="text-lg font-bold text-foreground text-numeric">
                            ${formatMoney(totalGastoMes, 0)}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="h-full w-full rounded-xl bg-surface-secondary animate-pulse" />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {pieChartData.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-2 rounded-lg bg-surface-secondary/60 px-2.5 py-1.5"
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span
                            className="h-2 w-2 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate text-foreground">
                            {item.name}
                          </span>
                        </span>
                        <span className="font-semibold text-foreground text-numeric shrink-0">
                          ${formatMoney(item.value, 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Top Merchants & MoM */}
            <div className="space-y-4">
              <div className="apple-frost p-5 sm:p-6 space-y-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground text-title">
                    Comercios principales
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Donde más consumiste este mes.
                  </p>
                </div>

                {topMerchants.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    Sin comercios registrados.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {topMerchants.map((m, idx) => (
                      <li
                        key={m.name}
                        className="py-2.5 flex items-center justify-between gap-3 text-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-[11px] font-semibold text-muted-foreground">
                            {idx + 1}
                          </span>
                          <span className="font-medium text-foreground truncate">
                            {m.name}
                          </span>
                        </div>
                        <span className="font-semibold text-foreground text-numeric shrink-0">
                          ${formatMoney(m.total)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {momComparison.length > 0 && (
                <div className="apple-frost p-5 sm:p-6 space-y-3">
                  <div>
                    <h2 className="text-base font-semibold text-foreground text-title">
                      Comparativa vs mes anterior
                    </h2>
                  </div>
                  <ul className="divide-y divide-border">
                    {momComparison.slice(0, 5).map((item) => {
                      const isUp = item.diff > 0;
                      return (
                        <li
                          key={item.id}
                          className="py-2.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {item.nombre}
                            </p>
                            <p className="text-[11px] text-muted-foreground text-numeric">
                              Ant: ${formatMoney(item.prevSum, 0)} · Act: $
                              {formatMoney(item.currSum, 0)}
                            </p>
                          </div>
                          {item.diff !== 0 && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-numeric shrink-0',
                                isUp
                                  ? 'bg-destructive/10 text-destructive'
                                  : 'bg-emerald-500/12 text-success'
                              )}
                            >
                              {isUp ? (
                                <TrendUp weight="bold" className="h-3 w-3" />
                              ) : (
                                <TrendDown weight="bold" className="h-3 w-3" />
                              )}
                              {isUp ? '+' : '-'}${formatMoney(Math.abs(item.diff), 0)}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB: PRESUPUESTOS ================= */}
      {activeTab === 'presupuestos' && (
        <div className="space-y-5">
          <div className="apple-frost-hero p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Presupuesto total de {formatMonthLabel(currentMonth, currentYear)}
              </p>
              <p className="text-2xl font-bold text-foreground text-numeric mt-1">
                {totalPresupuestado > 0
                  ? `$${formatMoney(totalPresupuestado)}`
                  : 'Sin límites definidos'}
              </p>
            </div>
            <Link
              href="/categorias"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface-secondary px-3.5 text-xs font-medium text-foreground hover:bg-surface-tertiary apple-press self-start sm:self-auto"
            >
              <Tag className="h-3.5 w-3.5 text-primary" />
              <span>Gestionar categorías</span>
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {budgetProgress.map((prog) => {
              const hasLimit = prog.monto_limite > 0;
              const pct = Math.min(100, prog.porcentaje || 0);
              const isOver = hasLimit && prog.total_gastado > prog.monto_limite;
              const isNear = hasLimit && !isOver && prog.porcentaje >= 80;

              return (
                <div
                  key={prog.categoria.id}
                  className="apple-frost p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{
                          backgroundColor: `${prog.categoria.color}18`,
                          color: prog.categoria.color,
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                      >
                        <CategoryIcon
                          name={prog.categoria.icono}
                          className="h-4.5 w-4.5"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {prog.categoria.nombre}
                        </p>
                        <p className="text-xs text-muted-foreground text-numeric">
                          {hasLimit
                            ? `Límite: $${formatMoney(prog.monto_limite)}`
                            : 'Sin límite'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setBudgetCategory(prog.categoria);
                        setBudgetLimit(
                          prog.monto_limite > 0 ? String(prog.monto_limite) : ''
                        );
                      }}
                      className="h-8 rounded-lg bg-surface-secondary px-3 text-xs font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer shrink-0"
                    >
                      {hasLimit ? 'Editar' : 'Definir'}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-1.5 w-full rounded-full bg-surface-secondary overflow-hidden">
                      <div
                        style={{ width: `${hasLimit ? pct : 0}%` }}
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          isOver
                            ? 'bg-destructive'
                            : isNear
                            ? 'bg-amber-500'
                            : 'bg-primary'
                        )}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-numeric">
                      <span className="text-muted-foreground">
                        Gastado: ${formatMoney(prog.total_gastado)}
                      </span>
                      {hasLimit && (
                        <span
                          className={cn(
                            'font-semibold',
                            isOver
                              ? 'text-destructive'
                              : isNear
                              ? 'text-warning'
                              : 'text-foreground'
                          )}
                        >
                          {prog.porcentaje}%
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TAB: FACTURAS ================= */}
      {activeTab === 'facturas' && (
        <ObligacionesClient initialExpenses={recurringExpenses} embedded />
      )}

      {/* ================= TAB: INGRESOS ================= */}
      {activeTab === 'ingresos' && (
        <IngresosClient initialPaychecks={paychecks} embedded />
      )}

      {/* ── Sheets & Dialogs ── */}
      <ExpenseSheet
        open={isAddExpenseOpen}
        onOpenChange={setIsAddExpenseOpen}
        mode="create"
        categories={categories}
        frequentMerchants={frequentMerchants}
        merchantCategoriesMap={merchantCategoriesMap}
      />

      <ExpenseSheet
        open={Boolean(editingExpense)}
        onOpenChange={(open) => {
          if (!open) setEditingExpense(null);
        }}
        mode="edit"
        expense={editingExpense}
        categories={categories}
        frequentMerchants={frequentMerchants}
        merchantCategoriesMap={merchantCategoriesMap}
      />

      {/* Ticket Image Preview Sheet */}
      <AppleSheet
        open={Boolean(ticketPreviewExpense)}
        onOpenChange={(open) => {
          if (!open) setTicketPreviewExpense(null);
        }}
        title={ticketPreviewExpense?.comercio || 'Ticket adjunto'}
        description={
          ticketPreviewExpense
            ? `$${formatMoney(Number(ticketPreviewExpense.monto))} · ${ticketPreviewExpense.fecha}`
            : undefined
        }
        maxWidth="md"
      >
        {ticketPreviewExpense?.ticket_imagen_url && (
          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-border bg-surface-secondary max-h-[60vh] flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ticketPreviewExpense.ticket_imagen_url}
                alt={`Ticket de ${ticketPreviewExpense.comercio}`}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>
            <a
              href={ticketPreviewExpense.ticket_imagen_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-surface-secondary text-xs font-medium text-foreground hover:bg-surface-tertiary"
            >
              <span>Abrir imagen original</span>
              <ArrowSquareOut className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </AppleSheet>

      {/* Budget Limit Sheet */}
      <AppleSheet
        open={Boolean(budgetCategory)}
        onOpenChange={(open) => {
          if (!open) setBudgetCategory(null);
        }}
        title={`Presupuesto · ${budgetCategory?.nombre || ''}`}
        description={`Define tu límite máximo para ${formatMonthLabel(
          currentMonth,
          currentYear
        )}.`}
        maxWidth="sm"
      >
        <form onSubmit={handleBudgetSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="budget-limit-input"
              className="text-xs font-medium text-muted-foreground"
            >
              Límite mensual ($)
            </label>
            <input
              id="budget-limit-input"
              type="number"
              step="0.01"
              min="0"
              required
              autoFocus
              placeholder="0.00"
              value={budgetLimit}
              onChange={(e) => setBudgetLimit(e.target.value)}
              disabled={isPending}
              className="h-12 w-full px-3 text-xl font-semibold text-numeric"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setBudgetCategory(null)}
              className="h-10 flex-1 rounded-xl bg-surface-secondary text-sm font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="h-10 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Guardando...' : 'Guardar límite'}
            </button>
          </div>
        </form>
      </AppleSheet>

      <ConfirmDialog
        open={Boolean(deleteExpenseTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteExpenseTarget(null);
        }}
        title="Eliminar gasto"
        description={`¿Seguro que deseas eliminar "${
          deleteExpenseTarget?.comercio || ''
        }"?`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDeleteExpense}
      />
    </div>
  );
}
