import { Paycheck, RecurringExpense, PaymentPlan, PaymentPlanItem } from '@/types/finance';
import { Debt, StrategyType } from '@/types/debt';
import { calculateCashFlowPeriod } from './cash-flow';
import { prioritizeDebts, ExtendedStrategyType } from './debt-strategy';
import { projectDebtFreeMonths } from './debt-projection';
import { BudgetLimit, ExpenseRecord } from './variable-expenses-estimator';

/**
 * Builds a complete deterministic Payment Plan for the upcoming cash flow period.
 * 
 * Rules enforced:
 * 1. Calculate cash flow, liquidity metrics, and safe extra payment.
 * 2. Prioritize active debts using selected strategy.
 * 3. Assign minimum payments to ALL active debts (capped at remaining balance).
 * 4. Assign 'available_for_extra_debt' cash to target debt (capped at remaining balance after minimum).
 * 5. Project debt-free timeframe.
 */
export function generatePaymentPlan(
  paychecks: Paycheck[],
  recurringExpenses: RecurringExpense[],
  debts: Debt[],
  preferredStrategy: ExtendedStrategyType,
  options: {
    currentCash?: number;
    activeBudgets?: BudgetLimit[];
    actualExpensesToDate?: ExpenseRecord[];
    startDate?: Date;
  } = {}
): PaymentPlan {
  const period = calculateCashFlowPeriod(paychecks, recurringExpenses, debts, options);
  const strategyResult = prioritizeDebts(debts, preferredStrategy);
  const activeDebts = debts.filter(d => d.activa && d.saldo_actual > 0);

  if (activeDebts.length === 0) {
    return {
      period,
      strategyUsed: preferredStrategy,
      targetDebtId: null,
      targetDebtName: null,
      items: [],
      projectedDebtFreeMonths: 0,
      hasUnknownInterestRates: strategyResult.hasUnknownInterestRates,
    };
  }

  const targetDebt = strategyResult.sortedDebts[0] || null;
  let remainingExtraCash = period.liquidity.available_for_extra_debt;

  const items: PaymentPlanItem[] = activeDebts.map(d => {
    const isTarget = targetDebt ? d.id === targetDebt.id : false;
    const minimumPayment = Math.min(d.saldo_actual, d.pago_minimo || 0);
    const balanceAfterMin = Math.max(0, d.saldo_actual - minimumPayment);
    
    const extraPayment = isTarget
      ? Math.min(balanceAfterMin, remainingExtraCash)
      : 0;
    
    if (isTarget) {
      remainingExtraCash -= extraPayment;
    }

    const totalPayment = Math.round((minimumPayment + extraPayment) * 100) / 100;
    const newBalance = Math.max(0, Math.round((d.saldo_actual - totalPayment) * 100) / 100);

    let reason = '';
    if (isTarget) {
      if (strategyResult.strategyApplied === 'avalancha') {
        reason = `Deuda objetivo priorizada por Estrategia Avalancha (tasa de interés del ${d.tasa_interes_anual}%).`;
      } else if (strategyResult.strategyApplied === 'cash_flow') {
        reason = `Deuda objetivo priorizada por Estrategia Cash Flow / Liberación de Pago Mínimo ($${d.pago_minimo}/mes).`;
      } else if (strategyResult.strategyApplied === 'manual') {
        reason = `Deuda objetivo priorizada manualmente por el usuario.`;
      } else {
        reason = `Deuda objetivo priorizada por Estrategia Bola de Nieve (menor saldo de $${d.saldo_actual.toLocaleString()}).`;
      }
    } else {
      reason = `Pago mínimo requerido para mantener la cuenta al día.`;
    }

    return {
      debtId: d.id,
      debtName: d.nombre,
      minimumPayment,
      extraPayment,
      totalPayment,
      newBalance,
      isTargetDebt: isTarget,
      reason,
    };
  });

  const monthlySurplus = (period.liquidity.available_for_extra_debt * 2) + period.totalMinimums;
  const projectedMonths = projectDebtFreeMonths(debts, monthlySurplus, preferredStrategy as StrategyType);

  return {
    period,
    strategyUsed: strategyResult.strategyApplied,
    targetDebtId: targetDebt ? targetDebt.id : null,
    targetDebtName: targetDebt ? targetDebt.nombre : null,
    items,
    projectedDebtFreeMonths: projectedMonths,
    hasUnknownInterestRates: strategyResult.hasUnknownInterestRates,
  };
}
