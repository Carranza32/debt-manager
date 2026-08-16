# Debt Manager — Plan Maestro de Evolución

## 1. Objetivo del proyecto

Debt Manager dejará de ser principalmente un registro de deudas y gastos para convertirse en un **planificador financiero personal orientado a flujo de efectivo y libertad de deuda**.

El objetivo principal es responder, de forma concreta:

> **"Con el dinero que voy a recibir y las obligaciones que tengo, ¿qué debo pagar ahora, cuánto debo reservar y qué deuda debo atacar para salir de deudas lo más rápido posible sin quedarme sin efectivo?"**

La aplicación debe convertir ingresos, quincenas, facturas, gastos y deudas en un plan accionable.

### Principios

1. Nunca inventar información financiera.
2. Nunca depender de Gemini para cálculos financieros críticos.
3. Pagar siempre obligaciones y mínimos antes de hacer pagos extraordinarios.
4. Mantener una reserva de efectivo para obligaciones próximas.
5. Usar Avalanche cuando las tasas sean conocidas y confiables.
6. Usar Snowball u otras estrategias cuando las tasas sean desconocidas.
7. Permitir que el usuario indique qué estrategia prefiere.
8. Mostrar siempre por qué la aplicación recomienda un pago.
9. Simular antes de ejecutar una recomendación.
10. Mantener trazabilidad: el usuario debe poder entender de dónde salió cada número.

---

# 2. La nueva filosofía

La aplicación no debe preguntar únicamente:

> "¿Cuánto debes?"

Debe poder contestar:

> "Hoy tienes $X disponibles. Antes de tu próxima quincena debes pagar $Y. Tu mínimo de deudas es $Z. Puedes destinar $N a deuda. La mejor acción ahora es pagar $N a esta deuda."

El centro de la aplicación será:

**Income → Cash Flow → Obligations → Minimums → Available Cash → Debt Strategy → Payment Plan → Debt-Free Projection**

---

# 3. Problema especial: tasas de interés desconocidas

Este punto es fundamental.

El usuario puede no conocer el porcentaje de interés de una tarjeta. **El sistema nunca debe inventarlo ni asumirlo como dato real.**

Cada deuda debe poder tener:

* tasa conocida
* tasa desconocida
* tasa estimada (opcional y claramente marcada como estimada)

Agregar un estado conceptual:

```text
interest_rate_status:
  known
  unknown
  estimated
```

Si una tasa está en `unknown`, esa deuda no puede competir directamente en un ranking Avalanche como si conociéramos su APR.

## Estrategia cuando las tasas son desconocidas

Si no existen tasas confiables, el motor puede usar:

1. Snowball: menor saldo primero.
2. Menor número de pagos restantes, si aplica.
3. Deuda con pago mínimo más alto, cuando liberar flujo de caja sea prioritario.
4. Deuda que el usuario marque como prioritaria.
5. Orden por fecha de vencimiento cuando exista riesgo de atraso.

La aplicación debe explicar:

> "No conocemos la tasa de esta tarjeta, así que no podemos afirmar que sea la deuda matemáticamente más costosa. Estamos priorizándola usando Snowball / liberación de flujo de caja."

Esto es mucho mejor que fingir precisión.

---

# 4. Modelo financiero nuevo

La aplicación debe separar cuatro conceptos.

## 4.1 Income / Paychecks

Representa cuándo entra el dinero.

Nueva entidad sugerida:

```text
paychecks

id
user_id
name
amount
pay_date
frequency
active
```

Ejemplo:

```text
Quincena 1
$900
día 15

Quincena 2
$900
día 30
```

El sistema debe poder proyectar ingresos futuros.

---

## 4.2 Recurring Bills

Representa obligaciones recurrentes.

Nueva entidad sugerida:

```text
recurring_expenses

id
user_id
name
amount
due_date
frequency
category_id
active
```

Ejemplos:

* Internet
* electricidad
* agua
* alquiler
* teléfono
* seguros
* suscripciones

Esto es diferente de `expenses`.

---

## 4.3 Expenses

`expenses` continúa representando gastos reales o variables.

Ejemplo:

```text
Restaurante
$25
15 agosto
```

No debe convertirse automáticamente en una obligación mensual.

---

## 4.4 Debts

Mantener `debts`, pero mejorarla.

Campos actuales:

```text
id
user_id
nombre
tipo
monto_original
saldo_actual
tasa_interes_anual
fecha_corte
fecha_pago
pago_minimo
activa
```

Considerar agregar:

```text
interest_rate_status
credit_limit
minimum_payment_type
priority
```

No almacenar como dato permanente aquello que puede calcularse de forma determinista.

---

## 4.5 Script de Migración SQL (Supabase DDL)

Para implementar este nuevo modelo, se debe ejecutar la siguiente migración en Supabase SQL Editor:

```sql
-- 1. Nuevos campos en la tabla debts
ALTER TABLE debts 
ADD COLUMN IF NOT EXISTS interest_rate_status text DEFAULT 'known' CHECK (interest_rate_status IN ('known', 'unknown', 'estimated')),
ADD COLUMN IF NOT EXISTS credit_limit numeric(12,2),
ADD COLUMN IF NOT EXISTS priority integer DEFAULT 0;

-- 2. Tabla de Ingresos / Quincenas (paychecks)
CREATE TABLE IF NOT EXISTS paychecks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users NOT NULL,
  nombre text NOT NULL,
  monto numeric(12,2) NOT NULL CHECK (monto > 0),
  dia_pago integer NOT NULL CHECK (dia_pago BETWEEN 1 AND 31),
  frecuencia text NOT NULL DEFAULT 'quincenal' CHECK (frecuencia IN ('semanal', 'quincenal', 'mensual')),
  activa boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 3. Tabla de Gastos Recurrentes / Obligaciones (recurring_expenses)
CREATE TABLE IF NOT EXISTS recurring_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users NOT NULL,
  category_id uuid REFERENCES categories ON DELETE SET NULL,
  nombre text NOT NULL,
  monto numeric(12,2) NOT NULL CHECK (monto > 0),
  dia_vencimiento integer NOT NULL CHECK (dia_vencimiento BETWEEN 1 AND 31),
  frecuencia text NOT NULL DEFAULT 'mensual' CHECK (frecuencia IN ('semanal', 'quincenal', 'mensual', 'anual')),
  es_esencial boolean DEFAULT true,
  activa boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- RLS Security Policies
ALTER TABLE paychecks ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurring_expenses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage their own paychecks" ON paychecks
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users can manage their own recurring_expenses" ON recurring_expenses
  FOR ALL USING (auth.uid() = user_id);
```

---

# 5. El Financial Engine

Crear una capa financiera separada.

Sugerencia:

```text
src/lib/finance/

cash-flow.ts
debt-strategy.ts
debt-projection.ts
payment-plan.ts
interest-calculator.ts
budget-calculator.ts
financial-health.ts
```

## Responsabilidades

### cash-flow.ts

Calcula:

* ingresos por período
* dinero disponible
* obligaciones próximas
* saldo proyectado por fecha
* déficit o excedente

### interest-calculator.ts

Calcula:

* interés periódico
* reducción de saldo
* costo estimado
* ahorro por pagos adicionales

### debt-strategy.ts

Implementa:

* Avalanche
* Snowball
* Cash-flow priority
* Manual priority

### payment-plan.ts

Genera:

* pagos mínimos
* pagos extraordinarios
* fecha de cada pago
* deuda objetivo

### debt-projection.ts

Simula:

* saldo futuro
* fecha estimada de deuda cero
* intereses
* tiempo restante

### financial-health.ts

Evalúa:

* riesgo de quedarse sin efectivo
* obligaciones próximas
* capacidad de pago
* exceso de gasto
* progreso mensual

---

# 6. Regla principal del algoritmo

Para cada período/quincena:

```text
1. Calcular ingresos disponibles.
2. Calcular obligaciones necesarias.
3. Reservar dinero para obligaciones futuras.
4. Reservar mínimos de todas las deudas.
5. Calcular dinero realmente disponible para pago extraordinario.
6. Elegir deuda objetivo.
7. Aplicar pago extraordinario.
8. Simular el nuevo saldo.
9. Repetir para el siguiente período.
```

Nunca debe ocurrir:

```text
income - all debt = payment to target
```

sin considerar facturas y efectivo necesario.

---

# 7. El concepto más importante: Available to Attack

Crear un concepto explícito:

```text
available_for_extra_debt_payment
```

Debe representar el dinero que realmente puede utilizarse para acelerar la deuda después de proteger las obligaciones.

Ejemplo:

```text
Ingreso                 $900
Facturas               -$200
Gastos esenciales      -$250
Mínimos de deuda       -$250
Reserva                 -$50
--------------------------------
Disponible extra       $150
```

Entonces:

> Pago extraordinario recomendado: $150

---

# 8. Dashboard nuevo

El dashboard debe priorizar decisiones, no solamente estadísticas.

## Sección 1 — Próxima acción

Mostrar:

```text
PRÓXIMA QUINCENA

Ingreso esperado       $900
Obligaciones           $200
Mínimos                $250
Reserva                 $50
Disponible             $400

Pago recomendado       $400
Deuda objetivo         Visa BAC
```

## Sección 2 — Por qué

Explicar:

* por qué esa deuda
* qué estrategia se está usando
* qué información falta
* cuánto se ahorra
* cuánto reduce la fecha de deuda cero

## Sección 3 — Próximos eventos

Calendario:

```text
15  +$900 salario
18  -$45 internet
20  -$80 electricidad
25  -$75 tarjeta
30  +$900 salario
```

## Sección 4 — Progreso

Mostrar:

* deuda total
* deuda pagada
* porcentaje completado
* próxima deuda a eliminar
* fecha estimada debt-free

---

# 9. Calendario financiero

Crear una vista que combine:

* ingresos
* facturas
* mínimos
* pagos extraordinarios
* gastos programados

El usuario debe poder detectar inmediatamente:

* días con suficiente efectivo
* días con riesgo de saldo negativo
* próximos vencimientos
* mejor momento para pagar

---

# 10. What If / Simulador

Agregar posteriormente:

> ¿Qué pasa si pago $100 extra al mes?

Comparar:

```text
Actual
Deuda libre: X meses
Intereses: $X

Con $100 extra
Deuda libre: Y meses
Intereses: $Y

Ahorro: $Z
```

También permitir:

* reducir gastos
* aumentar ingresos
* pagar una cantidad extraordinaria
* cambiar Snowball/Avalanche
* cambiar prioridad

---

# 11. Avalanche vs Snowball vs Cash Flow

## Avalanche

Usar cuando las tasas son conocidas y confiables.

Prioridad:

```text
mayor tasa → menor tasa
```

Ventaja:

* normalmente minimiza intereses.

## Snowball

Usar cuando:

* las tasas son desconocidas
* el usuario quiere motivación
* existen muchas deudas pequeñas

Prioridad:

```text
menor saldo → mayor saldo
```

Ventaja:

* elimina cuentas rápidamente.

## Cash Flow Priority

Útil cuando el problema principal es liberar dinero mensual.

Prioridad posible:

```text
deuda que al eliminarse libera mayor pago mínimo
```

Esto puede ser especialmente útil cuando las APR no están disponibles.

## Manual

El usuario puede seleccionar la deuda objetivo.

La aplicación debe advertir:

> "Esta opción no necesariamente minimiza intereses."

---

# 12. Gemini: qué NO debe hacer

Gemini NO debe:

* calcular intereses finales
* determinar saldos
* inventar APR
* decidir pagos mínimos
* decidir si existe dinero disponible
* modificar saldos directamente
* ejecutar pagos reales
* sustituir las reglas financieras del sistema
* convertirse en la fuente de verdad financiera

La razón es simple:

**Los cálculos financieros deben ser deterministas, reproducibles y testeables.**

---

# 13. Gemini: qué SÍ debe hacer

Gemini debe ser el **Financial Advisor / Explanation Layer**.

Puede:

### 13.1 Explicar el plan

Recibir resultados calculados por TypeScript y explicar:

> "Esta quincena puedes pagar $300 adicionales a Visa porque ya están cubiertas tus obligaciones y los mínimos."

### 13.2 Responder preguntas

Ejemplos:

> "¿Por qué estás priorizando esta tarjeta?"

> "¿Qué pasa si pago $200 adicionales?"

> "¿Por qué no estás priorizando mi préstamo?"

### 13.3 Detectar datos faltantes

Por ejemplo:

> "No conocemos la tasa de interés de tu Visa. Si puedes encontrarla en el estado de cuenta, podremos comparar mejor esta deuda."

### 13.4 Dar coaching financiero

Puede ayudar a interpretar hábitos:

* gasto excesivo
* categorías que aumentaron
* gastos recurrentes
* oportunidades de ahorro

### 13.5 Convertir datos en lenguaje natural

Por ejemplo:

```text
Financial Engine:
targetDebt = Visa
extraPayment = 285
```

Gemini convierte eso en:

> "Después de cubrir tus obligaciones y mínimos, tienes $285 disponibles. Te recomiendo enviarlos a Visa porque es tu deuda objetivo bajo la estrategia seleccionada."

---

# 14. Gemini también puede ayudar con datos no estructurados

Aquí sí tiene mucho valor.

Ejemplos:

### OCR de tickets

Gemini puede extraer:

```text
merchant
date
items
amount
category
```

Pero el sistema debe validar los datos antes de guardarlos.

### Estado de cuenta

En una fase futura, Gemini podría analizar un estado de cuenta y detectar:

* saldo
* pago mínimo
* fecha de pago
* tasa de interés
* cargos
* comisiones

Pero todo dato extraído debe quedar como:

```text
source = "statement"
confidence = ...
```

y el usuario debe poder confirmarlo.

---

# 15. Gemini + Function Calling

Una evolución futura puede permitir que Gemini consulte funciones seguras del backend.

Ejemplos:

```text
get_financial_snapshot()
get_upcoming_obligations()
get_debt_projection()
simulate_extra_payment()
get_spending_summary()
```

Gemini solicita la información.

Tu backend ejecuta la función.

Gemini recibe el resultado y responde.

Gemini no debería acceder directamente a PostgreSQL ni escribir directamente en las tablas.

Google documenta Function Calling precisamente como el mecanismo para conectar el modelo con funciones y datos de la aplicación, mientras la ejecución de esas funciones queda bajo responsabilidad de la aplicación. citeturn0search0turn0search2

---

# 16. Structured Output

Las respuestas de Gemini que alimenten UI deben utilizar un esquema estructurado.

Por ejemplo:

```text
advisor_response

summary
reason
warnings[]
actions[]
questions[]
```

No depender de texto libre para construir componentes.

Gemini puede producir JSON estructurado, pero la aplicación debe validar tanto el esquema como los valores semánticos antes de utilizarlos. citeturn0search3turn0search4

---

# 17. Arquitectura recomendada para Gemini

```text
                 User
                   │
                   ▼
              Advisor UI
                   │
                   ▼
             Gemini Advisor
                   │
          Function Calling
                   │
                   ▼
          Financial Engine
                   │
                   ▼
             Supabase Data
```

El flujo correcto es:

```text
Supabase
   ↓
Financial Engine
   ↓
Financial Snapshot
   ↓
Gemini
   ↓
Explanation / Coaching
   ↓
UI
```

No:

```text
Supabase
   ↓
Gemini
   ↓
"Creo que deberías pagar $500"
```

---

# 18. Reglas de seguridad financiera

Crear validaciones antes de mostrar cualquier recomendación.

El motor debe impedir:

```text
extra_payment < 0

extra_payment > available_cash

payment < minimum_payment
```

Y debe detectar:

* saldo insuficiente
* vencimientos pasados
* deuda inactiva
* datos faltantes
* APR desconocida
* ingresos insuficientes
* obligaciones que superan ingresos

Toda recomendación debe incluir una explicación de su origen.

---

# 19. Auditoría y trazabilidad

Cuando el sistema genere un plan, guardar un snapshot.

Por ejemplo:

```text
payment_plan

id
user_id
generated_at
strategy
total_income
total_obligations
total_minimums
available_for_extra
projected_debt_free_date
```

Y los detalles:

```text
payment_plan_items

id
plan_id
debt_id
scheduled_date
minimum_payment
extra_payment
reason
```

Esto permite saber:

> "¿Por qué la aplicación me recomendó esto el mes pasado?"

También facilita debugging y pruebas.

---

# 20. Tests obligatorios

El Financial Engine debe tener tests antes de confiar en él.

Casos mínimos:

1. Una deuda.
2. Varias deudas.
3. Avalanche.
4. Snowball.
5. Tasas desconocidas.
6. Ingreso insuficiente.
7. Facturas antes del salario.
8. Pago mínimo mayor al disponible.
9. Deuda que llega a cero.
10. Pago extraordinario que supera el saldo.
11. Cambio de estrategia.
12. Quincenas con ingresos diferentes.
13. Gastos variables.
14. Mes con ingreso extraordinario.
15. Mes con gasto extraordinario.

---

# 21. Orden de implementación

## Fase 0 — Auditoría

Antes de modificar código:

* revisar estructura actual
* revisar tablas
* revisar RLS
* revisar Server Actions
* revisar `debt-strategy.ts`
* revisar Gemini
* revisar dashboard
* revisar formularios

**No borrar código existente sin entenderlo.**

---

## Fase 1 — Modelo de datos

Agregar:

* paychecks
* recurring_expenses

Modificar:

* debts
* user_settings

Agregar migraciones de Supabase.

---

## Fase 2 — Financial Engine

Implementar:

```text
cash-flow.ts
interest-calculator.ts
debt-strategy.ts
debt-projection.ts
payment-plan.ts
```

Crear tests.

---

## Fase 3 — Payment Plan

Construir el algoritmo:

```text
Income
→ Obligations
→ Minimums
→ Reserve
→ Available
→ Strategy
→ Extra Payment
→ Projection
```

---

## Fase 4 — Dashboard

Cambiar el dashboard para mostrar:

* próxima quincena
* dinero disponible
* próximas obligaciones
* pago recomendado
* deuda objetivo
* fecha debt-free

---

## Fase 5 — Calendario

Construir calendario financiero.

---

## Fase 6 — What If

Crear simulador.

---

## Fase 7 — Gemini Advisor

Gemini recibe el snapshot calculado y:

* explica
* recomienda hábitos
* responde preguntas
* detecta datos faltantes
* ayuda a interpretar escenarios

---

## Fase 8 — OCR avanzado

Mejorar extracción de tickets y posteriormente estados de cuenta.

---

# 22. Resultado final esperado

La aplicación debería permitir que el usuario abra Debt Manager y vea inmediatamente:

```text
╔══════════════════════════════════╗
║        TU PRÓXIMA QUINCENA       ║
╠══════════════════════════════════╣
║ Ingreso esperado          $900   ║
║ Obligaciones             -$200   ║
║ Mínimos                  -$250   ║
║ Reserva                   -$50   ║
║                                  ║
║ DISPONIBLE                $400   ║
╚══════════════════════════════════╝

🎯 DEUDA OBJETIVO
Visa BAC

Pago recomendado
$400

¿Por qué?
La estrategia actual es Snowball porque
algunas tasas de interés son desconocidas.

Después del pago:

Deuda total:        $7,850
Reducción:            $400
Fecha estimada:   Febrero 2028
```

Y Gemini podría decir:

> "Esta quincena ya tienes cubiertas tus obligaciones y pagos mínimos. Te quedan $400 que puedes utilizar para acelerar tu deuda. Como no conocemos las tasas de todas tus tarjetas, el plan actual utiliza Snowball y prioriza la deuda con menor saldo. Si encuentras la tasa de interés de tus tarjetas, podemos comprobar si Avalanche te ahorraría más dinero."

---

# 23. Regla de oro del proyecto

**TypeScript calcula. Supabase almacena. Gemini explica.**

Más concretamente:

```text
Supabase
= fuente de datos

Financial Engine
= fuente de verdad matemática

Gemini
= asesor, explicador y analizador

React/Next.js
= presentación y experiencia de usuario
```

Esta separación debe mantenerse durante todo el desarrollo.

---

# 24. Instrucción para Antigravity

Antes de implementar cualquier cosa, Antigravity debe:

1. Auditar el proyecto existente.
2. Identificar qué funcionalidades ya funcionan.
3. Identificar qué código puede reutilizarse.
4. No reconstruir funcionalidades innecesariamente.
5. Proponer migraciones de DB antes de ejecutarlas.
6. No cambiar la lógica financiera sin tests.
7. Crear el Financial Engine de forma modular.
8. Mantener Gemini fuera de los cálculos financieros deterministas.
9. Implementar soporte explícito para tasas desconocidas.
10. Ejecutar tests después de cada etapa.
11. Mantener RLS y seguridad de Supabase.
12. No introducir datos financieros inventados.
13. Documentar las decisiones arquitectónicas importantes.
14. Priorizar primero la exactitud del motor financiero y después la UI.

El objetivo no es simplemente agregar funcionalidades.

El objetivo es transformar Debt Manager en un sistema que pueda responder de manera confiable:

> **"¿Qué hago con el dinero que tengo hoy para llegar a deuda cero lo más rápido posible?"**
