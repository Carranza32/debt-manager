import { VariableExpenseEstimate } from '@/types/finance';

export interface BudgetLimit {
  category_id: string;
  monto_limite: number;
}

export interface ExpenseRecord {
  monto: number;
  fecha: string;
}

/**
 * Estimates future variable expenses using the mandated hierarchy:
 * 1. Active category budgets
 * 2. Historical spending average (if provided)
 * 3. User-configured estimate (if provided)
 * 4. Actual recorded expenses to date
 */
export function estimateVariableExpenses(params: {
  activeBudgets?: BudgetLimit[];
  historicalAverage?: number;
  userConfiguredEstimate?: number;
  actualExpensesToDate?: ExpenseRecord[];
  daysRemainingInPeriod?: number;
}): VariableExpenseEstimate {
  const {
    activeBudgets = [],
    historicalAverage,
    userConfiguredEstimate,
    actualExpensesToDate = [],
    daysRemainingInPeriod = 15,
  } = params;

  const actualSpendingToDate = actualExpensesToDate.reduce((sum, e) => sum + Number(e.monto), 0);

  // 1. Check active budgets
  if (activeBudgets.length > 0) {
    const totalBudget = activeBudgets.reduce((sum, b) => sum + Number(b.monto_limite), 0);
    const expectedFuture = Math.max(0, totalBudget - actualSpendingToDate);
    return {
      source: 'budget',
      actualSpendingToDate: Math.round(actualSpendingToDate * 100) / 100,
      expectedFutureSpending: Math.round(expectedFuture * 100) / 100,
      totalEstimatedVariableExpenses: Math.round(Math.max(totalBudget, actualSpendingToDate) * 100) / 100,
      hasUncertainty: false,
      explanation: `Estimación basada en tus presupuestos activos ($${totalBudget}). Ya has gastado $${actualSpendingToDate} y se estiman $${expectedFuture} para el resto del período.`,
    };
  }

  // 2. Check historical spending average
  if (historicalAverage && historicalAverage > 0) {
    const expectedFuture = Math.max(0, historicalAverage - actualSpendingToDate);
    return {
      source: 'historical_average',
      actualSpendingToDate: Math.round(actualSpendingToDate * 100) / 100,
      expectedFutureSpending: Math.round(expectedFuture * 100) / 100,
      totalEstimatedVariableExpenses: Math.round(Math.max(historicalAverage, actualSpendingToDate) * 100) / 100,
      hasUncertainty: false,
      explanation: `Estimación basada en tu promedio histórico ($${historicalAverage}). Se estiman $${expectedFuture} pendientes para el período.`,
    };
  }

  // 3. Check user configured estimate
  if (userConfiguredEstimate && userConfiguredEstimate > 0) {
    const expectedFuture = Math.max(0, userConfiguredEstimate - actualSpendingToDate);
    return {
      source: 'user_configured',
      actualSpendingToDate: Math.round(actualSpendingToDate * 100) / 100,
      expectedFutureSpending: Math.round(expectedFuture * 100) / 100,
      totalEstimatedVariableExpenses: Math.round(Math.max(userConfiguredEstimate, actualSpendingToDate) * 100) / 100,
      hasUncertainty: false,
      explanation: `Estimación basada en tu configuración ($${userConfiguredEstimate}). Se estiman $${expectedFuture} pendientes.`,
    };
  }

  // 4. Fallback to actual recorded expenses (with uncertainty flag)
  const estimatedDailyRate = actualExpensesToDate.length > 0 ? actualSpendingToDate / 15 : 0;
  const projectedFuture = estimatedDailyRate * daysRemainingInPeriod;

  return {
    source: 'actual_spending',
    actualSpendingToDate: Math.round(actualSpendingToDate * 100) / 100,
    expectedFutureSpending: Math.round(projectedFuture * 100) / 100,
    totalEstimatedVariableExpenses: Math.round((actualSpendingToDate + projectedFuture) * 100) / 100,
    hasUncertainty: activeBudgets.length === 0 && !historicalAverage,
    explanation: actualSpendingToDate > 0
      ? `Sin presupuestos definidos. Estimación basada únicamente en gastos registrados a la fecha ($${actualSpendingToDate}) + $${Math.round(projectedFuture)} proyectados.`
      : `Incertidumbre: No hay presupuestos ni gastos variables registrados. Se recomienda configurar un presupuesto en Ajustes.`,
  };
}
