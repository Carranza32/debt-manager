import { CashFlowPeriod } from '@/types/finance';
import { Debt } from '@/types/debt';

export interface HealthAlert {
  type: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
}

export function evaluateFinancialHealth(
  period: CashFlowPeriod,
  debts: Debt[]
): HealthAlert[] {
  const alerts: HealthAlert[] = [];

  // 1. Income deficit check
  const totalMandatory = period.totalObligations + period.totalMinimums;
  if (period.totalIncome < totalMandatory) {
    alerts.push({
      type: 'danger',
      title: 'Déficit de Flujo de Caja',
      message: `Tus ingresos proyectados ($${period.totalIncome}) no alcanzan a cubrir tus facturas obligatorias y pagos mínimos de deuda ($${totalMandatory}). Riesgo de mora.`,
    });
  }

  // 2. Available surplus check
  if (period.liquidity.available_for_extra_debt <= 0 && period.totalIncome >= totalMandatory) {
    alerts.push({
      type: 'warning',
      title: 'Sin Excedente para Acelerar Deudas',
      message: 'Tus ingresos actuales cubren tus compromisos y reserva, pero no dejan margen libre para abonos extraordinarios a tu deuda objetivo este período.',
    });
  }

  // 3. Unknown interest rates check
  const unknownRates = debts.filter(d => d.activa && (d.interest_rate_status === 'unknown' || !d.tasa_interes_anual));
  if (unknownRates.length > 0) {
    alerts.push({
      type: 'info',
      title: 'Tasas de Interés Pendientes',
      message: `Tienes ${unknownRates.length} deuda(s) con tasa de interés desconocida. Registra sus APRs para calcular el ahorro exacto con la Estrategia Avalancha.`,
    });
  }

  return alerts;
}
