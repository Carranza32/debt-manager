import { CashFlowEvent, CashFlowTimeline, DailyBalance } from '@/types/finance';

const EVENT_TYPE_PRIORITY: Record<string, number> = {
  income: 1,
  recurring_expense: 2,
  debt_minimum: 3,
  variable_expense: 4,
  extra_debt_payment: 5,
};

/**
 * Sorts cash flow events chronologically by date.
 * When multiple events occur on the exact same date, enforces deterministic priority:
 * 1. Income (+)
 * 2. Recurring Expenses (-)
 * 3. Debt Minimum Payments (-)
 * 4. Variable Expenses (-)
 * 5. Extra Debt Payments (-)
 */
export function sortCashFlowEvents(events: CashFlowEvent[]): CashFlowEvent[] {
  return [...events].sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    const prioA = EVENT_TYPE_PRIORITY[a.type] || 99;
    const prioB = EVENT_TYPE_PRIORITY[b.type] || 99;
    if (prioA !== prioB) {
      return prioA - prioB;
    }
    return a.priority - b.priority;
  });
}

/**
 * Simulates chronological daily balance trajectory given a starting cash balance and list of events.
 */
export function buildCashFlowTimeline(
  startingCash: number,
  events: CashFlowEvent[]
): CashFlowTimeline {
  const sortedEvents = sortCashFlowEvents(events);
  const dailyBalances: Record<string, DailyBalance> = {};

  let currentBalance = startingCash;
  let minProjectedBalance = startingCash;
  let hasBottleneck = false;
  let bottleneckDate: string | null = null;

  for (const event of sortedEvents) {
    const dateKey = event.date;
    if (!dailyBalances[dateKey]) {
      dailyBalances[dateKey] = {
        date: dateKey,
        startingBalance: currentBalance,
        events: [],
        endingBalance: currentBalance,
        minBalanceDuringDay: currentBalance,
      };
    }

    const dayObj = dailyBalances[dateKey];
    dayObj.events.push(event);

    if (event.type === 'income') {
      currentBalance += event.amount;
    } else {
      currentBalance -= event.amount;
    }

    dayObj.endingBalance = Math.round(currentBalance * 100) / 100;
    dayObj.minBalanceDuringDay = Math.min(dayObj.minBalanceDuringDay, dayObj.endingBalance);

    // Track minimum balance after income events start occurring
    if (dayObj.endingBalance < minProjectedBalance || minProjectedBalance === startingCash) {
      minProjectedBalance = dayObj.endingBalance;
    }

    if (currentBalance < 0 && !hasBottleneck) {
      hasBottleneck = true;
      bottleneckDate = dateKey;
    }
  }

  return {
    events: sortedEvents,
    dailyBalances,
    minProjectedBalance: Math.round(minProjectedBalance * 100) / 100,
    hasLiquidityBottleneck: hasBottleneck,
    bottleneckDate,
  };
}

/**
 * Calculates the maximum extra debt payment that can be safely made
 * without causing any daily balance in the timeline to drop below $0.
 */
export function calculateSafeExtraPayment(
  startingCash: number,
  eventsWithoutExtra: CashFlowEvent[],
  requestedExtra: number
): { safeExtra: number; isReduced: boolean; bottleneckDate: string | null } {
  if (requestedExtra <= 0) {
    return { safeExtra: 0, isReduced: false, bottleneckDate: null };
  }

  const timelineWithoutExtra = buildCashFlowTimeline(startingCash, eventsWithoutExtra);
  
  // If at any point the projected balance goes below $0, there is a bottleneck
  if (timelineWithoutExtra.hasLiquidityBottleneck || timelineWithoutExtra.minProjectedBalance < 0) {
    return {
      safeExtra: 0,
      isReduced: true,
      bottleneckDate: timelineWithoutExtra.bottleneckDate || 'fecha de compromisos',
    };
  }

  // Safe extra payment is capped by requestedExtra and available min balance
  const maxAllowable = Math.max(0, timelineWithoutExtra.minProjectedBalance);
  const safeExtra = Math.min(requestedExtra, maxAllowable);
  const isReduced = safeExtra < requestedExtra;

  return {
    safeExtra: Math.round(safeExtra * 100) / 100,
    isReduced,
    bottleneckDate: isReduced ? timelineWithoutExtra.bottleneckDate : null,
  };
}
