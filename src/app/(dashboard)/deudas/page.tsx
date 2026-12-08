import React from 'react';
import { createClient } from '@/lib/supabase/server';
import DebtsListClient from '@/components/debts-list-client';
import type { Debt, UserSettings } from '@/types/debt';
import type { Paycheck, RecurringExpense } from '@/types/finance';

export const dynamic = 'force-dynamic';

export default async function DeudasPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [debtsRes, settingsRes, paychecksRes, recurringRes] = await Promise.all([
    supabase
      .from('debts')
      .select('*')
      .order('created_at', { ascending: false }),
    supabase.from('user_settings').select('*').maybeSingle(),
    supabase
      .from('paychecks')
      .select('*')
      .eq('user_id', user?.id || '')
      .eq('activa', true),
    supabase
      .from('recurring_expenses')
      .select('*')
      .eq('user_id', user?.id || '')
      .eq('activa', true),
  ]);

  const debts: Debt[] = (debtsRes.data || []) as Debt[];
  const paychecks: Paycheck[] = (paychecksRes.data || []) as Paycheck[];
  const recurringExpenses: RecurringExpense[] = (recurringRes.data || []) as RecurringExpense[];
  const settings: UserSettings = (settingsRes.data || {
    user_id: user?.id || '',
    ingreso_mensual: null,
    excedente_mensual: null,
    estrategia: 'avalancha',
    updated_at: new Date().toISOString(),
  }) as UserSettings;

  return (
    <DebtsListClient
      debts={debts}
      settings={settings}
      paychecks={paychecks}
      recurringExpenses={recurringExpenses}
    />
  );
}
