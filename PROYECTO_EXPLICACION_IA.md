# 📱 Gestor de Deudas Personal (Debt Manager PWA) — Explicación del Proyecto

Este documento está diseñado para explicar a detalle qué es este proyecto, por qué fue creado, cómo está estructurado tecnológicamente y cómo compartir esta información con otra Inteligencia Artificial (ChatGPT, Claude, DeepSeek, Gemini, etc.) de forma rápida y efectiva.

---

## 🎯 1. ¿Qué es este proyecto y para qué está hecho?

**Debt Manager** es una **PWA (Progressive Web App)** de finanzas personales enfocada en **gestionar deudas, registrar gastos y acelerar la libertad financiera del usuario mediante Inteligencia Artificial y algoritmos de pago**.

### 🌟 Propósito Principal
Permitir a un usuario tomar el control total de sus finanzas respondiendo **3 preguntas clave en menos de 5 segundos** al abrir la app:
1. **¿Cuánto debo en total?** (Suma de saldos de todas las deudas activas).
2. **¿Qué debo pagar ahora / esta semana?** (Vencimientos próximos y pago mínimo exigido).
3. **¿Voy mejor o peor que el mes pasado?** (Comparativa de gastos y avance en amortizaciones).

---

## 🛠️ 2. Stack Tecnológico

El proyecto está desarrollado con las últimas tecnologías de la web moderna (2025/2026):

* **Framework Web**: `Next.js 16` (App Router) + `React 19` + `TypeScript`.
* **Estilos y UI**: `Tailwind CSS v4`, `shadcn/ui`, `DaisyUI`, `Lucide Icons`.
* **Base de Datos y Backend**: `Supabase` (PostgreSQL + Auth SSR con Cookies + Row Level Security RLS).
* **Inteligencia Artificial (Google Gemini)**:
  * **OCR de Tickets/Recibos**: Escaneo de foto con cámara o subida de archivo para autocompletar formularios de gastos.
  * **Asesor Financiero IA**: Motor que analiza deudas, ingresos y excedentes para generar recomendaciones personalizadas de liquidación.
* **PWA & Offline**: `Serwist` (`@serwist/next`) para Service Workers y funcionamiento como app instalable en móvil/desktop.
* **Gráficos & Visualización**: `Recharts` y `ApexCharts`.
* **Formularios & Validación**: `React Hook Form` + `Zod`.

---

## 🏗️ 3. Arquitectura del Proyecto

```text
debt-manager/
├── plan/                        # Módulos de planificación paso a paso (00 al 06)
├── public/                      # Iconos PWA, manifest.json, sw.js
├── src/
│   ├── app/
│   │   ├── (auth)/              # Login y Registro (/login, /registro)
│   │   ├── (dashboard)/         # Rutas protegidas del sistema
│   │   │   ├── deudas/          # Listado, nueva deuda, detalle y edición
│   │   │   ├── gastos/          # Listado de gastos y escaneo OCR
│   │   │   ├── categorias/      # Categorías y presupuestos por categoría
│   │   │   ├── asesor/          # Asesor Financiero con IA (Gemini)
│   │   │   └── configuracion/   # Ajustes de salario, excedente y estrategia
│   │   ├── actions/             # Server Actions de Next.js (auth, deudas, gastos, etc.)
│   │   ├── api/                 # API Routes (/api/ocr/ticket, /api/asesor/generar)
│   │   ├── layout.tsx & page.tsx
│   ├── components/              # Componentes React cliente y componentes shadcn UI
│   └── lib/                     # Configuración de Supabase, algoritmo de deudas y utilidades
│       ├── debt-strategy.ts     # Algoritmos Avalancha y Bola de Nieve
│       └── supabase/            # cliente del navegador y servidor (@supabase/ssr)
```

---

## 🗄️ 4. Estructura de Base de Datos (Supabase Postgres)

La base de datos contiene las siguientes tablas principales:
1. `debts`: Almacena tarjetas de crédito, préstamos personales, deudas de auto/hipoteca, tasa de interés, saldo y fecha de corte.
2. `payments`: Historial de abonos/pagos realizados a cada deuda.
3. `categories`: Categorías de gastos (Alimentación, Transporte, Servicios, etc.).
4. `expenses`: Gastos registrados (manuales o mediante OCR con foto de ticket).
5. `budgets`: Presupuestos mensuales límite por categoría.
6. `user_settings`: Datos del usuario como ingreso mensual, excedente disponible y estrategia de pago elegida.

---

## 🧠 5. Algoritmos de Liquidación de Deudas

El sistema soporta dos estrategias financieras universales:
* **Estrategia Avalancha (Recomendada financieramente)**: Prioriza abonar a la deuda con la **tasa de interés más alta (APR %)** para ahorrar dinero en intereses.
* **Estrategia Bola de Nieve (Recomendada psicológicamente)**: Prioriza abonar a la deuda con el **menor saldo pendiente** para eliminar deudas rápidamente y generar motivación.

---

# 📋 PROMPT COPIABLE PARA OTRA IA (Segunda Opinión)

> 💡 **Cómo usar esto**: Copia el siguiente cuadro completo y pégalo en otra IA (como ChatGPT, Claude, DeepSeek o Gemini). Con este prompt, la otra IA entenderá el proyecto de inmediato y sabrá exactamente en qué ayudarte.

```markdown
Hola. Quiero que me ayudes con mi proyecto web llamado "Debt Manager". Aquí tienes todo el contexto de la aplicación para que entiendas la estructura y puedas darme tus recomendaciones o escribir código sin perderte:

### 📌 ¿Qué es el proyecto?
Es una PWA (Progressive Web App) de gestión de deudas y finanzas personales desarrollada en Next.js. Permite al usuario registrar sus deudas, abonar pagos, controlar gastos mensuales por categorías, escanear tickets con IA (OCR) y recibir un plan de pago optimizado (Bola de Nieve o Avalancha) asistido por un Asesor de IA.

### 🛠️ Stack Tecnológico:
- Framework: Next.js 16 (App Router) + TypeScript + React 19.
- Estilos & UI: Tailwind CSS v4 + shadcn/ui + DaisyUI + Lucide Icons.
- Backend & DB: Supabase (PostgreSQL + Auth SSR mediante @supabase/ssr + RLS).
- IA Integrada: Google Gemini API (@google/generative-ai) para:
  1. OCR de tickets de compra (/api/ocr/ticket)
  2. Asesor Financiero Personalizado (/api/asesor/generar)
- PWA: Serwist (@serwist/next).
- Formularios: React Hook Form + Zod.
- Gráficos: Recharts y ApexCharts.

### 🗄️ Modelo de Datos (Supabase):
- `debts`: (id, user_id, nombre, tipo, monto_original, saldo_actual, tasa_interes_anual, fecha_corte, fecha_pago, pago_minimo, activa)
- `payments`: (id, debt_id, user_id, monto, fecha, nota)
- `categories`: (id, user_id, nombre, icono, color)
- `expenses`: (id, user_id, category_id, monto, fecha, descripcion, comprobante_url)
- `budgets`: (id, user_id, category_id, monto_limite, mes, anio)
- `user_settings`: (user_id, ingreso_mensual, excedente_mensual, estrategia)

### 📁 Estructura del Código:
- Rutas del App Router en `src/app/(dashboard)/`: /deudas, /gastos, /categorias, /asesor, /configuracion.
- Server Actions en `src/app/actions/`: debst.ts, expenses.ts, categories.ts, budgets.ts, auth.ts.
- Lógica de cálculo en `src/lib/debt-strategy.ts` (cálculo de proyección Avalancha/Bola de Nieve).
- Supabase en `src/lib/supabase/server.ts` y `client.ts`.

---

### ❓ Mi consulta / Lo que necesito que analices:
[ESCRIBE AQUÍ LO QUE QUIERES PREGUNTARLE A LA OTRA IA, POR EJEMPLO:
 - "¿Qué mejoras me recomiendas para el diseño o la arquitectura?"
 - "¿Cómo puedo optimizar la consulta de deudas y pagos?"
 - "Ayúdame a agregar la siguiente funcionalidad: ..."]
```
