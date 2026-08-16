import { Debt, StrategyType } from '@/types/debt';

export type ExtendedStrategyType = StrategyType | 'cash_flow' | 'manual';

export interface StrategyResult {
  sortedDebts: Debt[];
  strategyApplied: ExtendedStrategyType | 'snowball_fallback';
  hasUnknownInterestRates: boolean;
  explanation: string;
}

/**
 * Sorts active debts deterministically based on the selected strategy and interest rate status.
 * 
 * Supported Strategies:
 * 1. 'avalancha' -> Sort by tasa_interes_anual desc (only when APR is known).
 * 2. 'bola_nieve' -> Sort by saldo_actual asc (psychological snowball).
 * 3. 'cash_flow' -> Cash Flow / Minimum Payment Release (sort by pago_minimo desc).
 * 4. 'manual' -> Sort by priority column asc/desc as specified by user.
 */
export function prioritizeDebts(
  debts: Debt[],
  preferredStrategy: ExtendedStrategyType
): StrategyResult {
  const activeDebts = debts.filter(d => d.activa && d.saldo_actual > 0);

  if (activeDebts.length === 0) {
    return {
      sortedDebts: [],
      strategyApplied: preferredStrategy,
      hasUnknownInterestRates: false,
      explanation: 'No hay deudas activas pendientes de pago.',
    };
  }

  const hasUnknownRate = activeDebts.some(
    d => d.interest_rate_status === 'unknown' || d.tasa_interes_anual === 0 || d.tasa_interes_anual == null
  );

  // Strategy 1: Avalanche (requires known interest rates)
  if (preferredStrategy === 'avalancha') {
    if (hasUnknownRate) {
      const sorted = [...activeDebts].sort((a, b) => a.saldo_actual - b.saldo_actual);
      return {
        sortedDebts: sorted,
        strategyApplied: 'snowball_fallback',
        hasUnknownInterestRates: true,
        explanation: 'Estrategia ajustada a Bola de Nieve (menor saldo primero) porque una o más deudas tienen tasa de interés desconocida. Para habilitar Avalancha pura, ingresa la tasa de interés en cada deuda.',
      };
    }

    const sorted = [...activeDebts].sort((a, b) => b.tasa_interes_anual - a.tasa_interes_anual);
    return {
      sortedDebts: sorted,
      strategyApplied: 'avalancha',
      hasUnknownInterestRates: false,
      explanation: 'Estrategia Avalancha activa: priorizando la deuda con la tasa de interés más alta para minimizar el costo financiero total.',
    };
  }

  // Strategy 2: Cash Flow / Minimum Payment Release
  if (preferredStrategy === 'cash_flow') {
    const sorted = [...activeDebts].sort((a, b) => (b.pago_minimo || 0) - (a.pago_minimo || 0));
    return {
      sortedDebts: sorted,
      strategyApplied: 'cash_flow',
      hasUnknownInterestRates: hasUnknownRate,
      explanation: 'Estrategia Cash Flow / Liberación de Pago Mínimo: prioriza eliminar primero la deuda que libera mayor cantidad de pago mínimo mensual. Esta estrategia prioriza liberar dinero mensual y no necesariamente minimiza el interés total.',
    };
  }

  // Strategy 3: Manual Priority
  if (preferredStrategy === 'manual') {
    const sorted = [...activeDebts].sort((a, b) => (b.priority || 0) - (a.priority || 0));
    return {
      sortedDebts: sorted,
      strategyApplied: 'manual',
      hasUnknownInterestRates: hasUnknownRate,
      explanation: 'Estrategia Manual activa: respetando la prioridad personalizada establecida por el usuario.',
    };
  }

  // Strategy 4: Snowball (Default)
  const sorted = [...activeDebts].sort((a, b) => a.saldo_actual - b.saldo_actual);
  return {
    sortedDebts: sorted,
    strategyApplied: 'bola_nieve',
    hasUnknownInterestRates: hasUnknownRate,
    explanation: 'Estrategia Bola de Nieve activa: priorizando la deuda con el menor saldo para eliminar cuentas rápidamente y generar motivación.',
  };
}
