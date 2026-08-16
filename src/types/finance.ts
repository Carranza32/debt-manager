import { Debt, StrategyType } from './debt';

export type PaycheckFrequency = 'semanal' | 'quincenal' | 'mensual' | 'unico';
export type RecurringFrequency = 'semanal' | 'quincenal' | 'mensual' | 'anual';

export type CashFlowEventType =
  | 'income'
  | 'recurring_expense'
  | 'debt_minimum'
  | 'variable_expense'
  | 'extra_debt_payment';

export interface CashFlowEvent {
  id: string;
  date: string; // YYYY-MM-DD
  type: CashFlowEventType;
  amount: number; // positive for income, positive for expenses (sign handled in balance calc)
  description: string;
  priority: number; // Order execution priority when dates are equal
  referenceId?: string;
}

export interface DailyBalance {
  date: string;
  startingBalance: number;
  events: CashFlowEvent[];
  endingBalance: number;
  minBalanceDuringDay: number;
}

export interface CashFlowTimeline {
  events: CashFlowEvent[];
  dailyBalances: Record<string, DailyBalance>;
  minProjectedBalance: number;
  hasLiquidityBottleneck: boolean;
  bottleneckDate: string | null;
}

export interface LiquidityMetrics {
  current_cash: number; // dinero disponible actualmente
  protected_cash: number; // dinero reservado para obligaciones y reserva de seguridad
  safe_to_spend: number; // dinero que puede utilizarse sin comprometer obligaciones conocidas
  available_for_extra_debt: number; // parte del safe_to_spend que se recomienda para acelerar deuda
}

export interface ExtraPaymentDecision {
  calculatedAmount: number; // Monto calculado por fórmula teórica
  safeAmount: number; // Monto seguro tras simulación cronológica de liquidez
  isReduced: boolean; // Indica si se redujo para evitar saldo negativo
  reductionReason: string | null; // Explicación en lenguaje natural
}

export interface Paycheck {
  id: string;
  user_id: string;
  nombre: string;
  monto: number;
  dia_pago: number; // 1-31
  frecuencia: PaycheckFrequency;
  activa: boolean;
  created_at: string;
}

export interface RecurringExpense {
  id: string;
  user_id: string;
  category_id?: string | null;
  nombre: string;
  monto: number;
  dia_vencimiento: number; // 1-31
  frecuencia: RecurringFrequency;
  es_esencial: boolean;
  activa: boolean;
  created_at: string;
}

export interface VariableExpenseEstimate {
  source: 'budget' | 'historical_average' | 'user_configured' | 'actual_spending';
  actualSpendingToDate: number;
  expectedFutureSpending: number;
  totalEstimatedVariableExpenses: number;
  hasUncertainty: boolean;
  explanation: string;
}

export interface CashFlowPeriod {
  periodLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  liquidity: LiquidityMetrics;
  extraPaymentDecision: ExtraPaymentDecision;
  variableExpensesEstimate: VariableExpenseEstimate;
  timeline: CashFlowTimeline;
  totalIncome: number;
  totalObligations: number;
  totalMinimums: number;
  reserveAmount: number;
}

export interface PaymentPlanItem {
  debtId: string;
  debtName: string;
  minimumPayment: number;
  extraPayment: number;
  totalPayment: number;
  newBalance: number;
  isTargetDebt: boolean;
  reason: string;
}

export interface PaymentPlan {
  period: CashFlowPeriod;
  strategyUsed: StrategyType | 'cash_flow' | 'snowball_fallback' | 'manual';
  targetDebtId: string | null;
  targetDebtName: string | null;
  items: PaymentPlanItem[];
  projectedDebtFreeMonths: number;
  hasUnknownInterestRates: boolean;
}

export interface FinancialSnapshot {
  timestamp: string;
  paychecks: Paycheck[];
  recurringExpenses: RecurringExpense[];
  debts: Debt[];
  activeStrategy: StrategyType | 'cash_flow' | 'manual';
  currentPlan: PaymentPlan;
  totalDebt: number;
  totalMonthlyIncome: number;
  totalMonthlyObligations: number;
  totalMonthlyMinimums: number;
  netAvailableMonthly: number;
}
