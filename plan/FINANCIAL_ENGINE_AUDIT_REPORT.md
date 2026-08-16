# 🛡️ Debt Manager — Financial Engine Audit & Validation Report

**Fecha de la Auditoría**: 15 de Agosto, 2026  
**Estado General del Motor**: ⚠️ **Parcialmente Funcional — Requiere Refuerzo en Cronología y Gastos Variables**

---

## 📊 Resumen del Estado de Auditoría

```text
FINANCIAL ENGINE AUDIT

✅ Correcto
⚠️ Necesita mejora
❌ Incorrecto

Cash Flow:              ⚠️ Necesita mejora (No descuenta gastos variables esenciales)
Safe-to-Spend:          ⚠️ Necesita mejora (Falta separación conceptual de dinero protegido)
Dates & Chronology:     ❌ Incorrecto (Cálculo estático sin simulación diaria de saldo)
Debt Strategy:          ⚠️ Necesita mejora (Falta Cash Flow Priority y Manual Priority)
Interest & Unknown APR: ✅ Correcto (Fallback transparente sin inventar APR)
Projection:             ✅ Correcto (Simulación determinista cap en cero)
Gemini Integration:     ✅ Correcto (TypeScript calcula, Gemini sólo explica)
Tests Automatizados:    ⚠️ Necesita mejora (4/10 tests construidos)
Security & RLS:         ✅ Correcto (Políticas por usuario en Supabase)
```

---

## 🔍 Hallazgos Detallados de la Auditoría

### 1. Cálculo de Dinero Disponible (`cash-flow.ts`)
* **Estado**: ⚠️ **Necesita mejora**
* **Archivo**: `src/lib/finance/cash-flow.ts`
* **Función**: `calculateCashFlowPeriod`
* **Problema**: El cálculo de `availableToAttack` considera quincenas y facturas recurrentes, pero **ignora por completo los gastos variables del mes** (registros en la tabla `expenses` o categorías de presupuesto para alimentos, transporte, salud).
* **Por qué es incorrecto**: Un usuario que ha gastado $300 en supermercado durante la quincena vería ese dinero recomendado para abonos extra de deuda, causando déficit de efectivo real.
* **Impacto**: Riesgo de sobre-asignación de efectivo a deudas y falta de liquidez diaria.
* **Solución Propuesta**: Incorporar un parámetro `variableExpensesBudget` o sumar los gastos del período en `expenses` para deducirlos antes de calcular el dinero disponible.
* **Migración DB Requerida**: No.

---

### 2. Reserva de Seguridad (`cash-flow.ts`)
* **Estado**: ⚠️ **Necesita mejora**
* **Archivo**: `src/lib/finance/cash-flow.ts`
* **Función**: `calculateCashFlowPeriod`
* **Problema**: La reserva de seguridad es un porcentaje estático del 5% (con mínimo de $20).
* **Por qué es incorrecto**: No es dinámica ni evalúa compromisos inmediatos antes del próximo ingreso. En quincenas con vencimientos altos el 5% no evita sobregiros.
* **Impacto**: Recomendación de pago extraordinario en momentos de tensión de liquidez.
* **Solución Propuesta**: Hacer la reserva dinámica basada en el buffer de días hasta el siguiente cobro y permitir configuración personalizada en `user_settings`.
* **Migración DB Requerida**: Opcional (`safety_reserve_config` en `user_settings`).

---

### 3. Flujo por Fechas y Simulación Cronológica (`chronology.ts`)
* **Estado**: ❌ **Incorrecto**
* **Archivo**: `src/lib/finance/cash-flow.ts` (Ausente)
* **Función**: `calculateCashFlowPeriod`
* **Problema**: El cálculo prorratea ingresos y facturas sin simular una **línea de tiempo cronológica día a día**.
* **Ejemplo del Problema**: Si el salario ($900) entra el día 15, pero el alquiler ($400) y la luz ($100) vencen el día 3, el motor actual asume que hay $400 libres sin detectar que entre el día 3 y el 14 el saldo bancario cae bajo cero.
* **Impacto**: Riesgo grave de sugerir abonos extra de deuda antes de recibir el dinero.
* **Solución Propuesta**: Crear la función `simulateChronologicalCashFlow()` que ordene eventos por fecha exacta (`dia_pago`, `dia_vencimiento`, `fecha_corte`, `fecha_pago`) y calcule el saldo mínimo proyectado en cada día del mes.
* **Migración DB Requerida**: No.

---

### 4. Concepto de "Safe-to-Spend"
* **Estado**: ⚠️ **Necesita mejora**
* **Archivo**: `src/types/finance.ts` y `src/lib/finance/cash-flow.ts`
* **Problema**: Faltan los campos conceptuales explícitos:
  ```text
  current_cash
  protected_cash
  safe_to_spend
  available_for_extra_debt
  ```
* **Por qué es necesario**: La UI y el usuario deben entender exactamente qué dinero está "blindado" para facturas futuras y cuánto es seguro gastar hoy.
* **Solución Propuesta**: Extender `CashFlowPeriod` y `FinancialSnapshot` con estos 4 campos aislados.
* **Migración DB Requerida**: No.

---

### 5. Estrategias de Deuda (`debt-strategy.ts`)
* **Estado**: ⚠️ **Necesita mejora**
* **Archivo**: `src/lib/finance/debt-strategy.ts`
* **Función**: `prioritizeDebts`
* **Problema**: Actualmente soporta **Avalanche** y **Snowball**, pero faltan **Cash Flow Priority** (priorizar la deuda con mayor pago mínimo para liberar flujo mensual) y **Manual Priority** (respetar la columna `priority`).
* **Solución Propuesta**: Añadir los casos `'cash_flow'` y `'manual'` a `prioritizeDebts`.
* **Migración DB Requerida**: No (campo `priority` ya fue añadido en DDL).

---

### 6. Tasas Desconocidas (`debt-strategy.ts`)
* **Estado**: ✅ **Correcto**
* **Archivo**: `src/lib/finance/debt-strategy.ts`
* **Comportamiento**: Si `interest_rate_status === 'unknown'`, el motor activa un fallback transparente a Snowball, marca `hasUnknownInterestRates = true` y no calcula ni inventa ahorros de intereses ficticios.

---

### 7. Proyección de Deuda (`debt-projection.ts`)
* **Estado**: ✅ **Correcto**
* **Archivo**: `src/lib/finance/debt-projection.ts`
* **Comportamiento**: La simulación de meses hasta saldo cero calcula intereses periódicos, descuenta pagos mínimos y extraordinarios, limita el pago al saldo restante y nunca produce saldos negativos.

---

### 8. Cobertura de Pruebas Automatizadas (Tests)
* **Estado**: ⚠️ **Necesita mejora**
* **Archivo**: `src/lib/finance/__tests__/financial-engine.test.ts`
* **Problema**: Se han implementado 4 tests iniciales. Falta implementar el conjunto de **10 escenarios de prueba obligatorios** exigidos por la auditoría.
* **Solución Propuesta**: Escribir la suite completa con los 10 tests independientes.

---

### 9. Integración de Gemini Advisor (`/api/asesor/generar`)
* **Estado**: ✅ **Correcto**
* **Archivo**: `src/app/api/asesor/generar/route.ts`
* **Comportamiento**: Cumple estrictamente con la regla de oro: TypeScript procesa los datos deterministas, genera el `PaymentPlan`, y Gemini solo recibe el JSON resultado para generar explicaciones en lenguaje natural.

---

## 🛠️ Plan de Corrección e Implementación de la Auditoría

Para resolver todas las advertencias (⚠️) y correcciones (❌):

1. **Crear `src/lib/finance/chronology.ts`**: Implementar simulación de saldo día por día para garantizar que el saldo bancario nunca sea menor a 0.
2. **Actualizar `src/lib/finance/cash-flow.ts`**: Incorporar gastos variables y los 4 niveles de liquidez (`current_cash`, `protected_cash`, `safe_to_spend`, `available_for_extra_debt`).
3. **Ampliar `src/lib/finance/debt-strategy.ts`**: Incluir estrategias `'cash_flow'` y `'manual'`.
4. **Implementar Suite Completa de 10 Tests Automatizados**: Probar los 10 escenarios financieros requeridos.
