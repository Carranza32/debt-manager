'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CalendarBlank,
  CheckCircle,
  PauseCircle,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import {
  actualizarObligacionRecurrente,
  crearObligacionRecurrente,
  eliminarObligacionRecurrente,
} from '@/app/actions/recurring-expenses';
import type { RecurringExpense, RecurringFrequency } from '@/types/finance';
import { AppleSheet } from '@/components/apple/sheet';
import { ConfirmDialog } from '@/components/apple/confirm-dialog';
import { cn } from '@/lib/utils';

interface ObligacionesClientProps {
  initialExpenses: RecurringExpense[];
  embedded?: boolean;
}

const FREQUENCY_LABEL: Record<RecurringFrequency, string> = {
  mensual: 'Mensual',
  quincenal: 'Quincenal',
  semanal: 'Semanal',
  anual: 'Anual',
};

function formatMoney(value: number): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ObligacionesClient({
  initialExpenses,
  embedded = false,
}: ObligacionesClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [expenses, setExpenses] = useState<RecurringExpense[]>(initialExpenses);

  useEffect(() => {
    setExpenses(initialExpenses);
  }, [initialExpenses]);

  // Create / Edit Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringExpense | null>(null);
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [diaVencimiento, setDiaVencimiento] = useState('1');
  const [frecuencia, setFrecuencia] = useState<RecurringFrequency>('mensual');

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = useState<RecurringExpense | null>(
    null
  );

  const openCreate = () => {
    setEditingItem(null);
    setNombre('');
    setMonto('');
    setDiaVencimiento('1');
    setFrecuencia('mensual');
    setSheetOpen(true);
  };

  const openEdit = (item: RecurringExpense) => {
    setEditingItem(item);
    setNombre(item.nombre);
    setMonto(String(item.monto));
    setDiaVencimiento(String(item.dia_vencimiento));
    setFrecuencia(item.frecuencia);
    setSheetOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !monto || Number(monto) <= 0) {
      toast.error('Ingresa el nombre y un monto válido.');
      return;
    }

    startTransition(async () => {
      try {
        if (editingItem) {
          await actualizarObligacionRecurrente(editingItem.id, {
            nombre: nombre.trim(),
            monto: Number(monto),
            dia_vencimiento: parseInt(diaVencimiento, 10) || 1,
            frecuencia,
            es_esencial: editingItem.es_esencial,
            activa: editingItem.activa,
          });
          toast.success('Factura actualizada');
        } else {
          await crearObligacionRecurrente({
            nombre: nombre.trim(),
            monto: Number(monto),
            dia_vencimiento: parseInt(diaVencimiento, 10) || 1,
            frecuencia,
            es_esencial: true,
          });
          toast.success('Factura agregada');
        }
        setSheetOpen(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar factura');
      }
    });
  };

  const handleToggleActive = (item: RecurringExpense) => {
    startTransition(async () => {
      try {
        const nextActive = !item.activa;
        setExpenses((prev) =>
          prev.map((e) => (e.id === item.id ? { ...e, activa: nextActive } : e))
        );
        await actualizarObligacionRecurrente(item.id, {
          nombre: item.nombre,
          monto: Number(item.monto),
          dia_vencimiento: item.dia_vencimiento,
          frecuencia: item.frecuencia,
          es_esencial: item.es_esencial,
          activa: nextActive,
        });
        toast.success(nextActive ? 'Factura activada' : 'Factura pausada');
        router.refresh();
      } catch (err: any) {
        setExpenses(initialExpenses);
        toast.error(err?.message || 'Error al actualizar estado');
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      try {
        await eliminarObligacionRecurrente(deleteTarget.id);
        setExpenses((prev) => prev.filter((e) => e.id !== deleteTarget.id));
        toast.success('Factura eliminada');
        setDeleteTarget(null);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al eliminar');
      }
    });
  };

  const activeCount = expenses.filter((e) => e.activa).length;
  const totalMonthlyObligations = expenses
    .filter((e) => e.activa)
    .reduce((sum, e) => {
      if (e.frecuencia === 'mensual') return sum + Number(e.monto);
      if (e.frecuencia === 'quincenal') return sum + Number(e.monto) * 2;
      if (e.frecuencia === 'semanal') return sum + Number(e.monto) * 4;
      return sum + Number(e.monto) / 12;
    }, 0);

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="space-y-3">
          <Link
            href="/gastos?tab=facturas"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a Flujo</span>
          </Link>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
                Facturas fijas
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Obligaciones esenciales que protegemos antes de calcular tu abono extra.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Nueva factura</span>
            </button>
          </div>
        </div>
      )}

      {/* Summary Card */}
      <div className="apple-frost-hero p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Obligaciones fijas al mes ({activeCount}{' '}
            {activeCount === 1 ? 'activa' : 'activas'})
          </p>
          <p className="text-3xl font-bold text-foreground text-display text-numeric mt-1">
            ${formatMoney(totalMonthlyObligations)}
          </p>
        </div>

        {embedded && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva factura</span>
          </button>
        )}
      </div>

      {/* Bills List */}
      {expenses.length === 0 ? (
        <div className="apple-frost p-10 text-center space-y-3">
          <CalendarBlank weight="duotone" className="h-8 w-8 text-muted-foreground mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              Sin facturas registradas
            </p>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Registra alquiler, luz, agua o internet para reservar ese dinero en cada quincena.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar primera factura
          </button>
        </div>
      ) : (
        <div className="apple-frost divide-y divide-border overflow-hidden">
          {expenses.map((item) => (
            <div
              key={item.id}
              className={cn(
                'p-4 sm:px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between transition-opacity',
                !item.activa && 'opacity-55'
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggleActive(item)}
                  disabled={isPending}
                  title={item.activa ? 'Pausar factura' : 'Activar factura'}
                  aria-label={item.activa ? 'Pausar factura' : 'Activar factura'}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl apple-press cursor-pointer',
                    item.activa
                      ? 'bg-accent text-primary'
                      : 'bg-surface-secondary text-muted-foreground'
                  )}
                >
                  {item.activa ? (
                    <CheckCircle weight="duotone" className="h-4.5 w-4.5" />
                  ) : (
                    <PauseCircle weight="duotone" className="h-4.5 w-4.5" />
                  )}
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {item.nombre}
                    </span>
                    <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {FREQUENCY_LABEL[item.frecuencia]}
                    </span>
                    {!item.activa && (
                      <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Pausada
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {item.frecuencia === 'quincenal'
                      ? `Días ${item.dia_vencimiento} y ${
                          item.dia_vencimiento > 15
                            ? item.dia_vencimiento - 15
                            : item.dia_vencimiento + 15
                        } de cada mes`
                      : `Vence día ${item.dia_vencimiento}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                <div className="sm:text-right">
                  <span className="text-base font-semibold text-foreground text-numeric block">
                    ${formatMoney(Number(item.monto))}
                  </span>
                  {item.frecuencia === 'quincenal' && (
                    <span className="text-[11px] text-muted-foreground text-numeric">
                      ${formatMoney(Number(item.monto) * 2)}/mes
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Editar ${item.nombre}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-secondary apple-press cursor-pointer"
                  >
                    <PencilSimple className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Eliminar ${item.nombre}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
                  >
                    <Trash className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Sheet */}
      <AppleSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editingItem ? 'Editar factura fija' : 'Nueva factura fija'}
        description="Servicios básicos, alquiler o compromisos recurrentes."
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="bill-name"
              className="text-xs font-medium text-muted-foreground"
            >
              Nombre
            </label>
            <input
              id="bill-name"
              type="text"
              required
              placeholder="Ej. Alquiler o Internet"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={isPending}
              className="h-10 w-full px-3 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="bill-amount"
              className="text-xs font-medium text-muted-foreground"
            >
              Monto ($)
            </label>
            <input
              id="bill-amount"
              type="number"
              step="0.01"
              min="0.01"
              required
              placeholder="0.00"
              value={monto}
              onChange={(e) => setMonto(e.target.value)}
              disabled={isPending}
              className="h-11 w-full px-3 text-lg font-semibold text-numeric"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="bill-day"
                className="text-xs font-medium text-muted-foreground"
              >
                Día vencimiento (1-31)
              </label>
              <input
                id="bill-day"
                type="number"
                min="1"
                max="31"
                required
                value={diaVencimiento}
                onChange={(e) => setDiaVencimiento(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bill-freq"
                className="text-xs font-medium text-muted-foreground"
              >
                Frecuencia
              </label>
              <select
                id="bill-freq"
                value={frecuencia}
                onChange={(e) =>
                  setFrecuencia(e.target.value as RecurringFrequency)
                }
                disabled={isPending}
                className="h-10 w-full px-3 text-sm"
              >
                <option value="mensual">Mensual</option>
                <option value="quincenal">Quincenal</option>
                <option value="semanal">Semanal</option>
                <option value="anual">Anual</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              disabled={isPending}
              onClick={() => setSheetOpen(false)}
              className="h-10 flex-1 rounded-xl bg-surface-secondary text-sm font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="h-10 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </AppleSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Eliminar factura"
        description={`¿Seguro que deseas eliminar "${deleteTarget?.nombre || ''}"?`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
