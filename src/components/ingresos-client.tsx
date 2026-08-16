'use client';

import React, { useState } from 'react';
import { Paycheck, PaycheckFrequency } from '@/types/finance';
import { crearQuincena, actualizarQuincena, eliminarQuincena } from '@/app/actions/paychecks';
import { Plus, Wallet, Trash2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  initialPaychecks: Paycheck[];
}

export function IngresosClient({ initialPaychecks }: Props) {
  const [paychecks, setPaychecks] = useState<Paycheck[]>(initialPaychecks);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [diaPago, setDiaPago] = useState('15');
  const [frecuencia, setFrecuencia] = useState<PaycheckFrequency>('quincenal');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nombre || !monto) {
      toast.error('Por favor completa todos los campos.');
      return;
    }

    setLoading(true);
    try {
      await crearQuincena({
        nombre,
        monto: parseFloat(monto),
        dia_pago: parseInt(diaPago, 10),
        frecuencia,
      });
      toast.success('Ingreso/Quincena agregada con éxito');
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
    if (!confirm('¿Seguro que deseas eliminar este ingreso?')) return;
    try {
      await eliminarQuincena(id);
      setPaychecks(prev => prev.filter(p => p.id !== id));
      toast.success('Ingreso eliminado');
    } catch (err: any) {
      toast.error(err.message || 'Error al eliminar');
    }
  }

  const totalMonthlyIncome = paychecks
    .filter(p => p.activa)
    .reduce((sum, p) => {
      if (p.frecuencia === 'quincenal') return sum + p.monto * 2;
      if (p.frecuencia === 'semanal') return sum + p.monto * 4;
      return sum + p.monto;
    }, 0);

  return (
    <div className="space-y-6 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Ingresos & Quincenas</h1>
          <p className="text-sm text-slate-500">Configura tus entradas de dinero periódicas</p>
        </div>
        <button
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-xl shadow-sm transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo Ingreso</span>
        </button>
      </div>

      {/* Summary Card */}
      <div className="p-5 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl text-white shadow-md flex items-center justify-between">
        <div>
          <span className="text-xs font-medium uppercase tracking-wider text-blue-100">Ingreso Total Estimado (Mensual)</span>
          <p className="text-3xl font-extrabold mt-1">${totalMonthlyIncome.toLocaleString('es-SV', { minimumFractionDigits: 2 })}</p>
        </div>
        <div className="p-3 bg-white/10 backdrop-blur-md rounded-xl">
          <Wallet className="h-8 w-8 text-white" />
        </div>
      </div>

      {/* Form */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="font-semibold text-slate-900 text-base">Agregar nuevo ingreso</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nombre / Fuente</label>
              <input
                type="text"
                placeholder="ej. Salario Empresa X"
                value={nombre}
                onChange={e => setNombre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Monto ($)</label>
              <input
                type="number"
                step="0.01"
                placeholder="ej. 900.00"
                value={monto}
                onChange={e => setMonto(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Día de Pago (1-31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={diaPago}
                onChange={e => setDiaPago(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Frecuencia</label>
              <select
                value={frecuencia}
                onChange={e => setFrecuencia(e.target.value as PaycheckFrequency)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="quincenal">Quincenal (Cada 15 días)</option>
                <option value="mensual">Mensual (1 vez al mes)</option>
                <option value="semanal">Semanal</option>
                <option value="unico">Pago Único (Venta, trabajo extra, freelance, etc.)</option>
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
              className="px-4 py-2 text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm"
            >
              {loading ? 'Guardando...' : 'Guardar Ingreso'}
            </button>
          </div>
        </form>
      )}

      {/* List */}
      <div className="space-y-3">
        {paychecks.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl">
            <Wallet className="h-10 w-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm text-slate-600 font-medium">No has registrado ingresos aún</p>
            <p className="text-xs text-slate-400 mt-1">Agrega tus quincenas o ingresos extra para proyectar tu flujo de caja.</p>
          </div>
        ) : (
          paychecks.map(p => (
            <div key={p.id} className="p-4 bg-white border border-slate-200 rounded-2xl flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-slate-900 text-sm">{p.nombre}</h4>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      p.frecuencia === 'unico'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : p.frecuencia === 'quincenal'
                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                        : 'bg-slate-100 text-slate-700 border-slate-200'
                    }`}>
                      {p.frecuencia === 'unico' ? 'Pago Único (Extra)' : p.frecuencia === 'quincenal' ? 'Quincenal' : p.frecuencia === 'semanal' ? 'Semanal' : 'Mensual'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {p.frecuencia === 'unico' ? `Ingreso de 1 sola vez • Día de cobro: ${p.dia_pago}` : `${p.frecuencia} • Día de pago: ${p.dia_pago}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold text-slate-900 text-base">${p.monto.toLocaleString('es-SV', { minimumFractionDigits: 2 })}</span>
                <button
                  onClick={() => handleDelete(p.id)}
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
