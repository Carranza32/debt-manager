import React from 'react';
import { redirect } from 'next/navigation';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { obtenerCategorias } from '@/app/actions/categories';
import GastosClient from '@/components/gastos-client';
import type { UserSettings } from '@/types/debt';

export const dynamic = 'force-dynamic';

interface GastosPageProps {
  searchParams: Promise<{ mes?: string; anio?: string; tab?: string }>;
}

export default async function GastosPage({ searchParams }: GastosPageProps) {
  const [params, { user, error }, supabase] = await Promise.all([
    searchParams,
    getCachedUser(),
    createClient(),
  ]);

  if (error || !user) {
    redirect('/login');
  }

  const now = new Date();
  const parsedMes = Number(params.mes);
  const parsedAnio = Number(params.anio);
  const mes =
    Number.isInteger(parsedMes) && parsedMes >= 1 && parsedMes <= 12
      ? parsedMes
      : now.getMonth() + 1;
  const anio =
    Number.isInteger(parsedAnio) && parsedAnio >= 2020 && parsedAnio <= 2035
      ? parsedAnio
      : now.getFullYear();

  let prevMes = mes - 1;
  let prevAnio = anio;
  if (prevMes === 0) {
    prevMes = 12;
    prevAnio = anio - 1;
  }

  const prevStart = `${prevAnio}-${String(prevMes).padStart(2, '0')}-01`;
  const currStart = `${anio}-${String(mes).padStart(2, '0')}-01`;
  const currEnd = new Date(anio, mes, 0).toISOString().split('T')[0];

  const validTabs = ['gastos', 'presupuestos', 'facturas', 'ingresos'] as const;
  const initialTab = validTabs.includes(params.tab as any)
    ? (params.tab as (typeof validTabs)[number])
    : 'gastos';

  const [
    twoMonthExpensesRes,
    categoriesRes,
    budgetsRes,
    paychecksRes,
    recurringRes,
    settingsRes,
    recentExpensesRes,
  ] = await Promise.all([
    supabase
      .from('expenses')
      .select('*, categories(*)')
      .eq('user_id', user.id)
      .gte('fecha', prevStart)
      .lte('fecha', currEnd)
      .order('fecha', { ascending: false }),
    supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('es_default', { ascending: false })
      .order('nombre', { ascending: true }),
    supabase
      .from('budgets')
      .select('*')
      .eq('user_id', user.id)
      .eq('mes', mes)
      .eq('anio', anio),
    supabase
      .from('paychecks')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true }),
    supabase
      .from('recurring_expenses')
      .select('*')
      .eq('user_id', user.id)
      .order('dia_vencimiento', { ascending: true }),
    supabase.from('user_settings').select('*').maybeSingle(),
    supabase
      .from('expenses')
      .select('comercio, categoria_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  const allTwoMonthExpenses = twoMonthExpensesRes.data || [];
  const expenses = allTwoMonthExpenses.filter((e) => e.fecha >= currStart);
  const prevExpenses = allTwoMonthExpenses.filter((e) => e.fecha < currStart);

  let categories = categoriesRes.data || [];
  if (categories.length === 0) {
    categories = await obtenerCategorias().catch(() => []);
  }

  const budgets = budgetsRes.data || [];
  const budgetProgress = categories.map((cat) => {
    const budget = budgets.find((b) => b.categoria_id === cat.id);
    const totalGasto = expenses
      .filter((e) => e.categoria_id === cat.id)
      .reduce((sum, e) => sum + Number(e.monto), 0);
    const limite = budget ? Number(budget.monto_limite) : 0;

    return {
      categoria: cat,
      monto_limite: limite,
      total_gastado: totalGasto,
      excedido: budget ? totalGasto > limite : false,
      porcentaje: limite > 0 ? Math.round((totalGasto / limite) * 100) : 0,
    };
  });

  const paychecks = paychecksRes.data || [];
  const recurringExpenses = recurringRes.data || [];

  const settings: UserSettings = (settingsRes.data || {
    user_id: user.id,
    ingreso_mensual: null,
    excedente_mensual: null,
    estrategia: 'avalancha',
    updated_at: new Date().toISOString(),
  }) as UserSettings;

  const merchantCounts: Record<string, number> = {};
  const merchantCategoriesMap: Record<string, string> = {};
  (recentExpensesRes.data || []).forEach((exp) => {
    const trimmed = exp.comercio?.trim();
    if (trimmed) {
      merchantCounts[trimmed] = (merchantCounts[trimmed] || 0) + 1;
      const name = trimmed.toLowerCase();
      if (exp.categoria_id && !merchantCategoriesMap[name]) {
        merchantCategoriesMap[name] = exp.categoria_id;
      }
    }
  });

  const frequentMerchants = Object.keys(merchantCounts)
    .sort((a, b) => merchantCounts[b] - merchantCounts[a])
    .slice(0, 10);

  return (
    <GastosClient
      initialExpenses={expenses}
      prevExpenses={prevExpenses}
      categories={categories}
      budgetProgress={budgetProgress}
      settings={settings}
      paychecks={paychecks}
      recurringExpenses={recurringExpenses}
      currentMonth={mes}
      currentYear={anio}
      initialTab={initialTab}
      frequentMerchants={frequentMerchants}
      merchantCategoriesMap={merchantCategoriesMap}
    />
  );
}
