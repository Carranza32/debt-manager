import React from 'react';
import { createClient, getCachedUser } from '@/lib/supabase/server';
import DashboardClient from '@/components/dashboard-client';
import { Debt, Payment, UserSettings } from '@/types/debt';
import { Paycheck, RecurringExpense } from '@/types/finance';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const [{ user }, supabase] = await Promise.all([
    getCachedUser(),
    createClient(),
  ]);

  const now = new Date();
  const formattedFirstDay = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split('T')[0];
  const userId = user?.id || '';

  const [
    debtsRes,
    settingsRes,
    paychecksRes,
    recurringRes,
    paymentsRes,
  ] = await Promise.all([
    supabase
      .from('debts')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase
      .from('user_settings')
      .select('*')
      .maybeSingle(),
    supabase
      .from('paychecks')
      .select('*')
      .eq('user_id', userId)
      .eq('activa', true),
    supabase
      .from('recurring_expenses')
      .select('*')
      .eq('user_id', userId)
      .eq('activa', true),
    supabase
      .from('payments')
      .select('*')
      .gte('fecha', formattedFirstDay),
  ]);

  const debts: Debt[] = (debtsRes.data || []) as Debt[];
  const paychecks: Paycheck[] = (paychecksRes.data || []) as Paycheck[];
  const recurringExpenses: RecurringExpense[] = (recurringRes.data || []) as RecurringExpense[];

  const userSettings: UserSettings = (settingsRes.data || {
    user_id: userId,
    ingreso_mensual: null,
    excedente_mensual: null,
    estrategia: 'avalancha',
    updated_at: new Date().toISOString(),
  }) as UserSettings;

  const currentMonthPayments: Payment[] = (paymentsRes.data || []) as Payment[];

  return (
    <DashboardClient
      initialDebts={debts}
      settings={userSettings}
      paychecks={paychecks}
      recurringExpenses={recurringExpenses}
      currentMonthPayments={currentMonthPayments}
      budgetProgress={[]}
    />
  );
}
