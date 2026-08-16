import { Paycheck, RecurringExpense, CashFlowPeriod, CashFlowEvent, LiquidityMetrics, ExtraPaymentDecision } from '@/types/finance';
import { Debt } from '@/types/debt';
import { estimateVariableExpenses, BudgetLimit, ExpenseRecord } from './variable-expenses-estimator';
import { buildCashFlowTimeline, calculateSafeExtraPayment } from './timeline';

/**
 * Calculates cash flow, timeline simulation, and liquidity metrics for the upcoming period.
 */
export function calculateCashFlowPeriod(
  paychecks: Paycheck[],
  recurringExpenses: RecurringExpense[],
  debts: Debt[],
  options: {
    currentCash?: number;
    activeBudgets?: BudgetLimit[];
    actualExpensesToDate?: ExpenseRecord[];
    startDate?: Date;
    daysInPeriod?: number;
    safetyReservePercent?: number;
  } = {}
): CashFlowPeriod {
  const now = options.startDate || new Date();
  const daysInPeriod = options.daysInPeriod || 15;
  const currentCash = options.currentCash ?? 0;

  const activePaychecks = paychecks.filter(p => p.activa);
  const activeExpenses = recurringExpenses.filter(e => e.activa);
  const activeDebts = debts.filter(d => d.activa && d.saldo_actual > 0);

  // 1. Calculate income for period
  const totalIncome = activePaychecks.reduce((sum, p) => {
    if (p.frecuencia === 'quincenal') return sum + p.monto;
    if (p.frecuencia === 'mensual') return sum + (p.monto / 2);
    if (p.frecuencia === 'semanal') return sum + (p.monto * 2);
    if (p.frecuencia === 'unico') return sum + p.monto;
    return sum + p.monto;
  }, 0);

  // 2. Calculate recurring obligations
  const totalObligations = activeExpenses.reduce((sum, e) => {
    if (e.frecuencia === 'mensual') return sum + (e.monto / 2);
    if (e.frecuencia === 'quincenal') return sum + e.monto;
    if (e.frecuencia === 'semanal') return sum + (e.monto * 2);
    return sum + (e.monto / 12);
  }, 0);

  // 3. Calculate debt minimums
  const totalMinimums = activeDebts.reduce((sum, d) => sum + (d.pago_minimo || 0), 0);

  // 4. Estimate future variable expenses using hierarchy
  const variableExpensesEstimate = estimateVariableExpenses({
    activeBudgets: options.activeBudgets,
    actualExpensesToDate: options.actualExpensesToDate,
    daysRemainingInPeriod: daysInPeriod,
  });

  // 5. Safety reserve (5% of income or min $20)
  const reservePercent = options.safetyReservePercent ?? 0.05;
  const reserveAmount = Math.max(20, Math.round(totalIncome * reservePercent));

  // 6. Liquidity metrics calculation
  const totalLiquidityPool = currentCash + totalIncome;
  const protectedCash = Math.round((totalObligations + totalMinimums + reserveAmount) * 100) / 100;
  const safeToSpend = Math.max(0, Math.round((totalLiquidityPool - protectedCash) * 100) / 100);
  
  // Theoretical extra payment = safe to spend - expected future variable expenses
  const rawAvailableToAttack = Math.max(
    0,
    Math.round((safeToSpend - variableExpensesEstimate.expectedFutureSpending) * 100) / 100
  );

  // 7. Build Cash Flow Events Timeline
  const events: CashFlowEvent[] = [];

  // Paycheck events
  activePaychecks.forEach(p => {
    events.push({
      id: `inc-${p.id}`,
      date: options.startDate ? options.startDate.toISOString().split('T')[0] : now.toISOString().split('T')[0],
      type: 'income',
      amount: p.monto,
      description: `Ingreso: ${p.nombre}`,
      priority: 1,
    });
  });

  // Recurring obligations
  activeExpenses.forEach(e => {
    events.push({
      id: `rec-${e.id}`,
      date: options.startDate ? options.startDate.toISOString().split('T')[0] : now.toISOString().split('T')[0],
      type: 'recurring_expense',
      amount: e.monto / 2,
      description: `Factura: ${e.nombre}`,
      priority: 2,
    });
  });

  // Debt minimums
  activeDebts.forEach(d => {
    events.push({
      id: `min-${d.id}`,
      date: options.startDate ? options.startDate.toISOString().split('T')[0] : now.toISOString().split('T')[0],
      type: 'debt_minimum',
      amount: d.pago_minimo || 0,
      description: `Mínimo: ${d.nombre}`,
      priority: 3,
    });
  });

  const timeline = buildCashFlowTimeline(currentCash, events);

  // 8. Calculate safe extra payment through chronological bottleneck simulation
  const safeResult = calculateSafeExtraPayment(currentCash, events, rawAvailableToAttack);

  let reductionReason: string | null = null;
  if (safeResult.isReduced) {
    reductionReason = `El pago extraordinario fue reducido de $${rawAvailableToAttack} a $${safeResult.safeExtra} para evitar un saldo proyectado negativo en la fecha de compromisos (${safeResult.bottleneckDate || 'próxima facturación'}).`;
  }

  const extraPaymentDecision: ExtraPaymentDecision = {
    calculatedAmount: rawAvailableToAttack,
    safeAmount: safeResult.safeExtra,
    isReduced: safeResult.isReduced,
    reductionReason,
  };

  const liquidity: LiquidityMetrics = {
    current_cash: currentCash,
    protected_cash: protectedCash,
    safe_to_spend: safeToSpend,
    available_for_extra_debt: safeResult.safeExtra,
  };

  const endDate = new Date(now);
  endDate.setDate(endDate.getDate() + daysInPeriod);

  return {
    periodLabel: `Próxima Quincena (${now.toLocaleDateString('es-SV', { month: 'short', day: 'numeric' })} - ${endDate.toLocaleDateString('es-SV', { month: 'short', day: 'numeric' })})`,
    startDate: now.toISOString().split('T')[0],
    endDate: endDate.toISOString().split('T')[0],
    liquidity,
    extraPaymentDecision,
    variableExpensesEstimate,
    timeline,
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalObligations: Math.round(totalObligations * 100) / 100,
    totalMinimums: Math.round(totalMinimums * 100) / 100,
    reserveAmount: Math.round(reserveAmount * 100) / 100,
  };
}
