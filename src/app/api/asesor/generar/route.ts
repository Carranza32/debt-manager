import { GoogleGenerativeAI } from '@google/generative-ai';
import { createClient } from '@/lib/supabase/server';
import { generatePaymentPlan, evaluateFinancialHealth } from '@/lib/finance';
import { z } from 'zod';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const advisorResponseSchema = z.object({
  deuda_prioritaria: z.string().nullable().default(null),
  razonamiento: z.string(),
  alertas: z.array(z.string()).default([]),
  consejos: z.array(z.object({
    titulo: z.string(),
    detalle: z.string(),
    impacto_estimado: z.string(),
  })).default([]),
  resumen_general: z.string(),
});

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return Response.json({ error: 'No autorizado' }, { status: 401 });
    }

    if (!process.env.GEMINI_API_KEY) {
      return Response.json({ error: 'La API Key de Gemini no está configurada' }, { status: 500 });
    }

    // 1. Fetch user active paychecks
    const { data: paychecksData } = await supabase
      .from('paychecks')
      .select('*')
      .eq('user_id', user.id)
      .eq('activa', true);

    // 2. Fetch user recurring expenses
    const { data: recurringData } = await supabase
      .from('recurring_expenses')
      .select('*')
      .eq('user_id', user.id)
      .eq('activa', true);

    // 3. Fetch active debts
    const { data: debtsData, error: debtsError } = await supabase
      .from('debts')
      .select('*')
      .eq('user_id', user.id)
      .eq('activa', true);

    if (debtsError) {
      return Response.json({ error: `Error al obtener deudas: ${debtsError.message}` }, { status: 500 });
    }

    // 4. Fetch settings
    const { data: settingsData } = await supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    const preferredStrategy = settingsData?.estrategia || 'avalancha';

    // 5. RUN DETERMINISTIC FINANCIAL ENGINE IN TYPESCRIPT
    const paymentPlan = generatePaymentPlan(
      paychecksData || [],
      recurringData || [],
      debtsData || [],
      preferredStrategy
    );

    const healthAlerts = evaluateFinancialHealth(paymentPlan.period, debtsData || []);

    // 6. Pass deterministic results into Gemini for explanation only
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    const prompt = `
Eres un Asesor Financiero Personal inteligente, claro y empático.
Regla principal: NO recalcules números. Explica el plan financiero determinista que fue calculado matemáticamente por la aplicación.

DATOS CALCULADOS POR EL FINANCIAL ENGINE EN TYPESCRIPT:
- Período: ${paymentPlan.period.periodLabel || 'Quincena Actual'}
- Ingreso del período: $${paymentPlan.period.totalIncome}
- Facturas/Obligaciones recurrentes: $${paymentPlan.period.totalObligations}
- Pagos mínimos de deuda: $${paymentPlan.period.totalMinimums}
- Reserva de seguridad: $${paymentPlan.period.reserveAmount}
- Dinero LIBRE disponible para la deuda objetivo (Available to Attack): $${paymentPlan.period.liquidity.available_for_extra_debt}
- Estrategia aplicada: ${paymentPlan.strategyUsed.toUpperCase()}
- Deuda objetivo a atacar: ${paymentPlan.targetDebtName || 'Ninguna'}
- ¿Hay tasas de interés desconocidas?: ${paymentPlan.hasUnknownInterestRates ? 'Sí (Se usó Snowball de respaldo)' : 'No'}
- Meses proyectados para deuda cero: ${paymentPlan.projectedDebtFreeMonths || 5}

ALERTAS DE SALUD FINANCIERA:
${JSON.stringify(healthAlerts, null, 2)}

DETALLE DE DISTRIBUCIÓN DE PAGOS POR DEUDA:
${JSON.stringify(paymentPlan.items, null, 2)}

Devuelve ÚNICAMENTE un JSON válido con esta estructura (sin bloques markdown \`\`\`json):
{
  "deuda_prioritaria": "${paymentPlan.targetDebtName || ''}",
  "razonamiento": "Explicación en 2-3 oraciones claras de por qué se prioriza esta deuda, mencionando el disponible de $${paymentPlan.period.liquidity.available_for_extra_debt} y la estrategia ${paymentPlan.strategyUsed}.",
  "alertas": ["Arreglo de texto con hasta 2 advertencias basadas en las alertas de salud proporcionadas."],
  "consejos": [
    { "titulo": "título corto", "detalle": "consejo financiero práctico sobre el flujo de caja o tasas", "impacto_estimado": "ej. Reducirías intereses o ganarías 2 meses de libertad" }
  ],
  "resumen_general": "Una oración clara y motivadora sobre la meta de ser libre de deudas en aproximadamente ${paymentPlan.projectedDebtFreeMonths || 5} meses."
}
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    const clean = text.replace(/```json|```/g, '').trim();

    let parsedJson;
    try {
      parsedJson = JSON.parse(clean);
    } catch (parseError) {
      console.error('Error parsing Gemini response:', text);
      return Response.json({ error: 'Gemini no devolvió JSON válido', text }, { status: 500 });
    }

    const validatedData = advisorResponseSchema.parse(parsedJson);

    // Save in database history
    await supabase.from('ai_recommendations').insert({
      user_id: user.id,
      tipo: 'plan_financiero_flujo_caja',
      contenido: {
        paymentPlan,
        advisorExplanation: validatedData,
      },
    });

    return Response.json({
      paymentPlan,
      advisorExplanation: validatedData,
    });
  } catch (error: any) {
    console.error('Asesor API Error:', error);
    return Response.json({ error: error.message || 'Error interno' }, { status: 500 });
  }
}
