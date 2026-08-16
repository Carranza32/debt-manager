import { describe, it, expect } from 'vitest';
import { calculateCashFlowPeriod } from '../cash-flow';
import { prioritizeDebts } from '../debt-strategy';
import { generatePaymentPlan } from '../payment-plan';
import { buildCashFlowTimeline, sortCashFlowEvents, calculateSafeExtraPayment } from '../timeline';
import { estimateVariableExpenses } from '../variable-expenses-estimator';
import { Debt } from '@/types/debt';
import { Paycheck, RecurringExpense, CashFlowEvent } from '@/types/finance';

const mockPaychecks: Paycheck[] = [
  {
    id: 'p1',
    user_id: 'u1',
    nombre: 'Quincena Salario',
    monto: 900,
    dia_pago: 15,
    frecuencia: 'quincenal',
    activa: true,
    created_at: '',
  },
];

const mockExpenses: RecurringExpense[] = [
  {
    id: 'e1',
    user_id: 'u1',
    nombre: 'Alquiler y Luz',
    monto: 400, // $200 per quincena
    dia_vencimiento: 1,
    frecuencia: 'mensual',
    es_esencial: true,
    activa: true,
    created_at: '',
  },
];

const mockDebts: Debt[] = [
  {
    id: 'd1',
    user_id: 'u1',
    nombre: 'Tarjeta BAC (Tasa Alta)',
    tipo: 'tarjeta_credito',
    monto_original: 3000,
    saldo_actual: 2000,
    tasa_interes_anual: 36,
    interest_rate_status: 'known',
    pago_minimo: 100,
    fecha_corte: 15,
    fecha_pago: 28,
    activa: true,
    created_at: '',
  },
  {
    id: 'd2',
    user_id: 'u1',
    nombre: 'Préstamo Auto (Menor Saldo)',
    tipo: 'prestamo_auto',
    monto_original: 5000,
    saldo_actual: 800,
    tasa_interes_anual: 12,
    interest_rate_status: 'known',
    pago_minimo: 150,
    fecha_corte: 1,
    fecha_pago: 15,
    activa: true,
    created_at: '',
  },
];

describe('Financial Engine — Test 1: Snowball Strategy', () => {
  it('prioritizes lowest balance when all debts have unknown APR or strategy is snowball', () => {
    const unknownDebts: Debt[] = [
      { ...mockDebts[0], saldo_actual: 2500, interest_rate_status: 'unknown', tasa_interes_anual: 0 },
      { ...mockDebts[1], saldo_actual: 400, interest_rate_status: 'unknown', tasa_interes_anual: 0 },
    ];

    const result = prioritizeDebts(unknownDebts, 'bola_nieve');
    expect(result.sortedDebts[0].id).toBe('d2'); // Lowest balance ($400)
    expect(result.strategyApplied).toBe('bola_nieve');
  });
});

describe('Financial Engine — Test 2: Avalanche Strategy', () => {
  it('prioritizes highest APR when all rates are known', () => {
    const result = prioritizeDebts(mockDebts, 'avalancha');
    expect(result.sortedDebts[0].id).toBe('d1'); // Highest APR (36%)
    expect(result.strategyApplied).toBe('avalancha');
  });
});

describe('Financial Engine — Test 3: Unknown APR Fallback', () => {
  it('gracefully falls back to Snowball when an active debt has unknown APR without inventing data', () => {
    const mixedDebts: Debt[] = [
      mockDebts[0],
      {
        id: 'd3',
        user_id: 'u1',
        nombre: 'Tarjeta Desconocida',
        tipo: 'tarjeta_credito',
        monto_original: 1000,
        saldo_actual: 300,
        tasa_interes_anual: 0,
        interest_rate_status: 'unknown',
        pago_minimo: 30,
        fecha_corte: 5,
        fecha_pago: 20,
        activa: true,
        created_at: '',
      },
    ];

    const result = prioritizeDebts(mixedDebts, 'avalancha');
    expect(result.strategyApplied).toBe('snowball_fallback');
    expect(result.hasUnknownInterestRates).toBe(true);
    expect(result.sortedDebts[0].id).toBe('d3'); // Lowest balance
  });
});

describe('Financial Engine — Test 4: Cash Flow / Minimum Payment Release Strategy', () => {
  it('prioritizes debt with highest minimum payment to free up monthly cash flow fastest', () => {
    const result = prioritizeDebts(mockDebts, 'cash_flow');
    expect(result.sortedDebts[0].id).toBe('d2'); // Highest min payment ($150 vs $100)
    expect(result.strategyApplied).toBe('cash_flow');
  });
});

describe('Financial Engine — Test 5: Insufficient Cash', () => {
  it('returns 0 available for extra debt when income cannot cover obligations and minimums', () => {
    const lowIncomePaychecks: Paycheck[] = [{ ...mockPaychecks[0], monto: 200 }];
    const period = calculateCashFlowPeriod(lowIncomePaychecks, mockExpenses, mockDebts);

    expect(period.liquidity.available_for_extra_debt).toBe(0);
    expect(period.extraPaymentDecision.safeAmount).toBe(0);
  });
});

describe('Financial Engine — Test 6 & 7: Same-Day Date Ordering & Deterministic Timeline', () => {
  it('executes income before obligations and minimums on the same date to prevent false negative balances', () => {
    const events: CashFlowEvent[] = [
      { id: '1', date: '2026-08-15', type: 'debt_minimum', amount: 150, description: 'Min Auto', priority: 3 },
      { id: '2', date: '2026-08-15', type: 'income', amount: 900, description: 'Quincena', priority: 1 },
      { id: '3', date: '2026-08-15', type: 'recurring_expense', amount: 200, description: 'Luz', priority: 2 },
    ];

    const sorted = sortCashFlowEvents(events);
    expect(sorted[0].type).toBe('income');
    expect(sorted[1].type).toBe('recurring_expense');
    expect(sorted[2].type).toBe('debt_minimum');

    const timeline = buildCashFlowTimeline(100, events);
    // 100 starting + 900 income = 1000 -> - 200 = 800 -> - 150 = 650
    expect(timeline.minProjectedBalance).toBeGreaterThanOrEqual(100);
    expect(timeline.dailyBalances['2026-08-15'].endingBalance).toBe(650);
  });
});

describe('Financial Engine — Test 8: Future Expected Spending Hierarchy', () => {
  it('estimates expected future spending using active category budgets over actual partial spending', () => {
    const estimate = estimateVariableExpenses({
      activeBudgets: [{ category_id: 'c1', monto_limite: 300 }],
      actualExpensesToDate: [{ monto: 80, fecha: '2026-08-05' }],
    });

    expect(estimate.source).toBe('budget');
    expect(estimate.actualSpendingToDate).toBe(80);
    expect(estimate.expectedFutureSpending).toBe(220); // 300 - 80
    expect(estimate.totalEstimatedVariableExpenses).toBe(300);
  });
});

describe('Financial Engine — Test 9: Transparent Extra Payment Reduction', () => {
  it('returns explicit reduction reason when liquidity bottleneck reduces extra payment', () => {
    const eventsWithoutExtra: CashFlowEvent[] = [
      { id: 'e1', date: '2026-08-20', type: 'recurring_expense', amount: 600, description: 'Factura Grande', priority: 2 }
    ];

    // Starting cash $500, requested extra $400. Factura is $600 -> Max safe extra is $0 (or reduced)
    const result = calculateSafeExtraPayment(500, eventsWithoutExtra, 400);

    expect(result.isReduced).toBe(true);
    expect(result.safeExtra).toBe(0);
  });
});

describe('Financial Engine — Test 10: Debt Reaches Zero & Payment Cap', () => {
  it('caps extra debt payment strictly to the remaining debt balance', () => {
    const smallDebt: Debt[] = [
      {
        id: 'd_small',
        user_id: 'u1',
        nombre: 'Deuda Pequeña',
        tipo: 'tarjeta_credito',
        monto_original: 500,
        saldo_actual: 80, // Remaining balance $80
        tasa_interes_anual: 18,
        pago_minimo: 20,
        activa: true,
        created_at: '',
      },
    ];

    const plan = generatePaymentPlan(mockPaychecks, [], smallDebt, 'bola_nieve');
    const targetItem = plan.items[0];

    // Min payment = 20. Remaining balance after min = 60.
    // Extra payment should be capped at 60, total payment = 80, new balance = 0.
    expect(targetItem.minimumPayment).toBe(20);
    expect(targetItem.extraPayment).toBe(60);
    expect(targetItem.totalPayment).toBe(80);
    expect(targetItem.newBalance).toBe(0);
  });
});

describe('Financial Engine — Test 11: Multiple Paychecks', () => {
  it('handles multiple biweekly paychecks correctly in cash flow calculation', () => {
    const multiPaychecks: Paycheck[] = [
      { id: 'p1', user_id: 'u1', nombre: 'Quincena 1', monto: 900, dia_pago: 15, frecuencia: 'quincenal', activa: true, created_at: '' },
      { id: 'p2', user_id: 'u1', nombre: 'Quincena 2', monto: 900, dia_pago: 30, frecuencia: 'quincenal', activa: true, created_at: '' },
    ];

    const period = calculateCashFlowPeriod(multiPaychecks, mockExpenses, mockDebts);
    expect(period.totalIncome).toBe(1800);
  });
});

describe('Financial Engine — Test 12: Zero Extra Cash', () => {
  it('returns 0 available for extra debt when mandatory expenses equal total income', () => {
    const exactIncomePaychecks: Paycheck[] = [
      { id: 'p1', user_id: 'u1', nombre: 'Quincena Justa', monto: 495, dia_pago: 15, frecuencia: 'quincenal', activa: true, created_at: '' }
    ];
    // Income = 495
    // Obligations = 200
    // Minimums = 250
    // Reserve = 45 (5% of 495 = 24.75, min $20, so 25)
    // 495 - 200 - 250 - 45 = 0
    const period = calculateCashFlowPeriod(exactIncomePaychecks, mockExpenses, mockDebts);
    expect(period.liquidity.available_for_extra_debt).toBe(0);
  });
});
