import { Debt, StrategyType } from '@/types/debt';
import { prioritizeDebts } from './debt-strategy';

/**
 * Deterministically simulates monthly payoff trajectory for all active debts given a monthly surplus.
 * Returns the estimated number of months until total debt reaches 0.
 */
export function projectDebtFreeMonths(
  debts: Debt[],
  monthlySurplus: number,
  strategy: StrategyType
): number {
  const activeDebts = debts.filter(d => d.activa && d.saldo_actual > 0);
  if (activeDebts.length === 0) return 0;
  if (monthlySurplus <= 0) return Infinity;

  let simulated = activeDebts.map(d => ({
    id: d.id,
    saldo: d.saldo_actual,
    tasaAnual: d.tasa_interes_anual || 0,
    pagoMinimo: d.pago_minimo || 0,
    interestStatus: d.interest_rate_status || 'known',
    activa: d.activa,
  }));

  let months = 0;
  const maxMonths = 360; // 30 years cap

  while (simulated.some(d => d.saldo > 0) && months < maxMonths) {
    months++;

    // 1. Accrue monthly interest
    for (const d of simulated) {
      if (d.saldo > 0) {
        const tasaMensual = d.tasaAnual / 100 / 12;
        d.saldo += d.saldo * tasaMensual;
      }
    }

    let monthlyBudget = monthlySurplus;

    // 2. Pay minimums
    for (const d of simulated) {
      if (d.saldo > 0) {
        const minPago = Math.min(d.saldo, d.pagoMinimo);
        d.saldo -= minPago;
        monthlyBudget -= minPago;
      }
    }

    if (monthlyBudget < 0) {
      // Income surplus cannot cover minimum payments
      return Infinity;
    }

    // 3. Route extra cash to prioritized target debt
    if (monthlyBudget > 0) {
      const activeCopy = simulated
        .filter(d => d.saldo > 0)
        .map(d => ({
          ...d,
          saldo_actual: d.saldo,
          tasa_interes_anual: d.tasaAnual,
          interest_rate_status: d.interestStatus as any,
          nombre: d.id,
          tipo: 'otro' as any,
          monto_original: d.saldo,
          fecha_corte: null,
          fecha_pago: null,
          pago_minimo: d.pagoMinimo,
          created_at: '',
          user_id: '',
        }));

      const { sortedDebts } = prioritizeDebts(activeCopy, strategy);

      for (const target of sortedDebts) {
        const item = simulated.find(s => s.id === target.id);
        if (item && item.saldo > 0) {
          const extra = Math.min(monthlyBudget, item.saldo);
          item.saldo -= extra;
          monthlyBudget -= extra;
          if (monthlyBudget <= 0) break;
        }
      }
    }
  }

  return months >= maxMonths ? Infinity : months;
}
