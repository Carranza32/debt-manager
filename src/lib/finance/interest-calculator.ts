/**
 * Calculates monthly interest accrued for a given balance and annual percentage rate (APR).
 */
export function calculateMonthlyInterest(saldoActual: number, tasaInteresAnual: number): number {
  if (saldoActual <= 0 || tasaInteresAnual <= 0) return 0;
  const tasaMensual = tasaInteresAnual / 100 / 12;
  return Math.round(saldoActual * tasaMensual * 100) / 100;
}

/**
 * Estimates interest saved when making an extra payment vs paying only the minimum.
 */
export function calculateInterestSavings(
  saldoActual: number,
  tasaAnual: number,
  pagoMinimo: number,
  pagoExtra: number
): number {
  if (saldoActual <= 0 || tasaAnual <= 0 || pagoExtra <= 0) return 0;

  const tasaMensual = tasaAnual / 100 / 12;
  
  // Total interest without extra payment
  let saldoSinExtra = saldoActual;
  let interesSinExtra = 0;
  let mesesSinExtra = 0;
  while (saldoSinExtra > 0 && mesesSinExtra < 360) {
    const int = saldoSinExtra * tasaMensual;
    interesSinExtra += int;
    saldoSinExtra = saldoSinExtra + int - Math.min(saldoSinExtra + int, pagoMinimo);
    mesesSinExtra++;
  }

  // Total interest with extra payment
  let saldoConExtra = saldoActual;
  let interesConExtra = 0;
  let mesesConExtra = 0;
  const pagoConExtra = pagoMinimo + pagoExtra;
  while (saldoConExtra > 0 && mesesConExtra < 360) {
    const int = saldoConExtra * tasaMensual;
    interesConExtra += int;
    saldoConExtra = saldoConExtra + int - Math.min(saldoConExtra + int, pagoConExtra);
    mesesConExtra++;
  }

  const ahorro = interesSinExtra - interesConExtra;
  return Math.max(0, Math.round(ahorro * 100) / 100);
}
