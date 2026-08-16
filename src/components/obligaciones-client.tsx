'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { RecurringExpense, RecurringFrequency } from '@/types/finance';
import { crearObligacionRecurrente, eliminarObligacionRecurrente } from '@/app/actions/recurring-expenses';
import { Plus, CalendarDays, Trash2, ShieldAlert } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  initialExpenses: RecurringExpense[];
}

export function ObligacionesClient({ initialExpenses }: Props) {
  const [expenses, setExpenses] = useState<RecurringExpense[]>(initialExpenses);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [diaVencimiento, setDiaVencimiento] = useState('1');
  const [frecuencia, setFrecuencia] = useState<RecurringFrequency>('mensual');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre || !monto) {
      toast.error('Por favor completa todos los campos.');
      return;
    }

    setLoading(true);
    try {
      await crearObligacionRecurrente({
        nombre,
        monto: parseFloat(monto),
        dia_vencimiento: parseInt(diaVencimiento, 10),
        frecuencia,
        es_esencial: true,
      });
      toast.success('Obligación / Factura agregada con éxito');
      setNombre('');
      setMonto('');
      setIsFormOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar');
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('¿Seguro que deseas eliminar esta obligación?')) return;
    try {
      await eliminarObligacionRecurrente(id);
      setExpenses(prev => prev.filter(e => e.id !== id));
      toast.success('Obligación eliminada');
    } catch (err: any) {
      toast.error(err.message || 'Error al eliminar');
    }
  }

  const totalMonthlyObligations = expenses
    .filter(e => e.activa)
    .reduce((sum, e) => {
      if (e.frecuencia === 'mensual') return sum + e.monto;
      if (e.frecuencia === 'quincenal') return sum + e.monto * 2;
      if (e.frecuencia === 'semanal') return sum + e.monto * 4;
      return sum + e.monto / 12;
    }, 0);

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Gastos Recurrentes / Facturas</h1>
          <p className="text-sm text-slate-500">Obligaciones fijas indispensables (alquiler, agua, luz, servicios)</p>
        </div>
        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm rounded-xl shadow-sm transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva Factura</span>
        </button>
      </div>

      {/* Toggle Tabs */}
      <div className="flex items-center gap-2 p-1 bg-slate-100/80 rounded-2xl w-fit border border-slate-200/60">
        <Link href="/obligaciones" className="px-4 py-1.5 text-xs font-bold bg-white text-indigo-700 rounded-xl shadow-xs border border-slate-200/60">
          Facturas Fijas
        </Link>
        <Link href="/gastos" className="px-4 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 rounded-xl transition-all">
          Gastos Diarios / Escáner OCR
        </Link>
      </div>

      {/* Summary Card */}
      <div className="p-5 bg-gradient-to-br from-slate-900 to-indigo-950 rounded-2xl text-white shadow-md flex items-center justify-between">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-slate-300">Obligaciones Mensuales Totales</span>
          <p className="text-3xl font-extrabold mt-1">${totalMonthlyObligations.toLocaleString('es-SV', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
          <CalendarDays className="h-8 w-8 text-white" />
        </div>
      </div>

      {/* Form */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-semibold text-slate-900 text-base">Agregar nueva obligación recurrente</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nombre (ej. Alquiler, Internet)</label>
              <input
                type="text"
                placeholder="ej. Electricidad CAESS"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Monto ($)</label>
              <input
                type="number"
                step="0.01"
                placeholder="ej. 45.00"
                value={monto}
                onChange={e => setMonto(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Día de Vencimiento (1-31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={diaVencimiento}
                onChange={e => setDiaVencimiento(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Frecuencia</label>
              <select
                value={frecuencia}
                onChange={e => setFrecuencia(e.target.value as RecurringFrequency)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              >
                <option value="mensual">Mensual (1 vez al mes)</option>
                <option value="quincenal">Quincenal</option>
                <option value="anual">Anual</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-sm"
            >
              {loading ? 'Guardando...' : 'Guardar Obligación'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="space-y-3">
        {expenses.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl">
            <CalendarDays className="h-10 w-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-600 font-medium">No has registrado facturas recurrentes</p>
            <p className="text-xs text-slate-400 mt-1">Registra tus servicios básicos para reservar este dinero antes de pagar tus deudas.</p>
          </div>
        ) : (
          expenses.map(e => (
            <div key={e.id} className="p-4 bg-white border border-slate-200 rounded-2xl flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-slate-900 text-sm">{e.nombre}</h4>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      e.frecuencia === 'quincenal'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : e.frecuencia === 'semanal'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    }`}>
                      {e.frecuencia === 'quincenal' ? 'Quincenal (2x al mes)' : e.frecuencia === 'semanal' ? 'Semanal' : e.frecuencia === 'anual' ? 'Anual' : 'Mensual'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {e.frecuencia === 'quincenal'
                      ? `Se cobra los días ${e.dia_vencimiento} y ${e.dia_vencimiento > 15 ? e.dia_vencimiento - 15 : e.dia_vencimiento + 15} de cada mes`
                      : e.frecuencia === 'semanal'
                      ? `Vence cada semana (ref: día ${e.dia_vencimiento})`
                      : e.frecuencia === 'anual'
                      ? `Vence 1 vez al año (día ${e.dia_vencimiento})`
                      : `Vence el día ${e.dia_vencimiento} de cada mes`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <span className="font-bold text-slate-900 text-base block">${e.monto.toLocaleString('es-SV', { minimumFractionDigits: 2 })}</span>
                  {e.frecuencia === 'quincenal' && (
                    <span className="text-[11px] text-slate-400 font-medium block">
                      (${(e.monto * 2).toLocaleString('es-SV', { minimumFractionDigits: 2 })}/mes)
                    </span>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(e.id)}
                  className="text-slate-400 hover:text-red-600 p-1 transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
