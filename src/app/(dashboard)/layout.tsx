import React from 'react';
import { redirect } from 'next/navigation';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import { obtenerCategorias } from '@/app/actions/categories';
import { AppShell } from '@/components/app-shell';
import type { QuickActionCategory, QuickActionDebt } from '@/components/quick-action-sheet';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user, error }, supabase] = await Promise.all([
    getCachedUser(),
    createClient(),
  ]);

  if (error || !user) {
    redirect('/login');
  }

  const [debtsRes, categoriesRes, recentExpensesRes] = await Promise.all([
    supabase
      .from('debts')
      .select('id, nombre, saldo_actual, pago_minimo')
      .eq('user_id', user.id)
      .eq('activa', true)
      .gt('saldo_actual', 0)
      .order('created_at', { ascending: false }),
    supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('es_default', { ascending: false })
      .order('nombre', { ascending: true }),
    supabase
      .from('expenses')
      .select('comercio, categoria_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  let rawCategories = categoriesRes.data || [];
  if (rawCategories.length === 0) {
    rawCategories = await obtenerCategorias().catch(() => []);
  }

  const activeDebts: QuickActionDebt[] = (debtsRes.data || []).map((d) => ({
    id: d.id,
    nombre: d.nombre,
    saldo_actual: Number(d.saldo_actual || 0),
    pago_minimo: Number(d.pago_minimo || 0),
  }));

  const categories: QuickActionCategory[] = rawCategories.map((c: any) => ({
    id: c.id,
    nombre: c.nombre,
    icono: c.icono || 'HelpCircle',
    color: c.color || '#007AFF',
  }));

  const merchantCounts: Record<string, number> = {};
  const merchantCategoriesMap: Record<string, string> = {};
  (recentExpensesRes.data || []).forEach((exp) => {
    const trimmed = exp.comercio?.trim();
    if (trimmed) {
      merchantCounts[trimmed] = (merchantCounts[trimmed] || 0) + 1;
      const clean = trimmed.toLowerCase();
      if (exp.categoria_id && !merchantCategoriesMap[clean]) {
        merchantCategoriesMap[clean] = exp.categoria_id;
      }
    }
  });

  const frequentMerchants = Object.keys(merchantCounts)
    .sort((a, b) => merchantCounts[b] - merchantCounts[a])
    .slice(0, 10);

  return (
    <AppShell
      userEmail={user.email || ''}
      activeDebts={activeDebts}
      categories={categories}
      frequentMerchants={frequentMerchants}
      merchantCategoriesMap={merchantCategoriesMap}
    >
      {children}
    </AppShell>
  );
}
