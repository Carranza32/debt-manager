'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CheckCircle,
  PauseCircle,
  PencilSimple,
  Plus,
  Trash,
  Wallet,
} from '@phosphor-icons/react';
import {
  actualizarQuincena,
  crearQuincena,
  eliminarQuincena,
} from '@/app/actions/paychecks';
import type { Paycheck, PaycheckFrequency } from '@/types/finance';
import { AppleSheet } from '@/components/apple/sheet';
import { ConfirmDialog } from '@/components/apple/confirm-dialog';
import { cn } from '@/lib/utils';

interface IngresosClientProps {
  initialPaychecks: Paycheck[];
  embedded?: boolean;
}

const FREQUENCY_LABEL: Record<PaycheckFrequency, string> = {
  quincenal: 'Quincenal',
  mensual: 'Mensual',
  semanal: 'Semanal',
  unico: 'Pago único',
};

function formatMoney(value: number): string {
  return value.toLocaleString('es-SV', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function IngresosClient({
  initialPaychecks,
  embedded = false,
}: IngresosClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [paychecks, setPaychecks] = useState<Paycheck[]>(initialPaychecks);

  useEffect(() => {
    setPaychecks(initialPaychecks);
  }, [initialPaychecks]);

  // Create / Edit Sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Paycheck | null>(null);
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [diaPago, setDiaPago] = useState('15');
  const [frecuencia, setFrecuencia] = useState<PaycheckFrequency>('quincenal');

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = useState<Paycheck | null>(null);

  const openCreate = () => {
    setEditingItem(null);
    setNombre('');
    setMonto('');
    setDiaPago('15');
    setFrecuencia('quincenal');
    setSheetOpen(true);
  };

  const openEdit = (item: Paycheck) => {
    setEditingItem(item);
    setNombre(item.nombre);
    setMonto(String(item.monto));
    setDiaPago(String(item.dia_pago));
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
          await actualizarQuincena(editingItem.id, {
            nombre: nombre.trim(),
            monto: Number(monto),
            dia_pago: parseInt(diaPago, 10) || 15,
            frecuencia,
            activa: editingItem.activa,
          });
          toast.success('Ingreso actualizado');
        } else {
          await crearQuincena({
            nombre: nombre.trim(),
            monto: Number(monto),
            dia_pago: parseInt(diaPago, 10) || 15,
            frecuencia,
          });
          toast.success('Ingreso agregado');
        }
        setSheetOpen(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar ingreso');
      }
    });
  };

  const handleToggleActive = (item: Paycheck) => {
    startTransition(async () => {
      try {
        const nextActive = !item.activa;
        setPaychecks((prev) =>
          prev.map((p) => (p.id === item.id ? { ...p, activa: nextActive } : p))
        );
        await actualizarQuincena(item.id, {
          nombre: item.nombre,
          monto: Number(item.monto),
          dia_pago: item.dia_pago,
          frecuencia: item.frecuencia,
          activa: nextActive,
        });
        toast.success(nextActive ? 'Ingreso activado' : 'Ingreso pausado');
        router.refresh();
      } catch (err: any) {
        setPaychecks(initialPaychecks);
        toast.error(err?.message || 'Error al actualizar estado');
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      try {
        await eliminarQuincena(deleteTarget.id);
        setPaychecks((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        toast.success('Ingreso eliminado');
        setDeleteTarget(null);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al eliminar');
      }
    });
  };

  const activeCount = paychecks.filter((p) => p.activa).length;
  const totalMonthlyIncome = paychecks
    .filter((p) => p.activa)
    .reduce((sum, p) => {
      if (p.frecuencia === 'quincenal') return sum + Number(p.monto) * 2;
      if (p.frecuencia === 'semanal') return sum + Number(p.monto) * 4;
      return sum + Number(p.monto);
    }, 0);

  return (
    <div className="space-y-5">
      {!embedded && (
        <div className="space-y-3">
          <Link
            href="/gastos?tab=ingresos"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a Flujo</span>
          </Link>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
                Ingresos y quincenas
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                Configura tus entradas de dinero para calcular tu liquidez real.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              <span>Nuevo ingreso</span>
            </button>
          </div>
        </div>
      )}

      {/* Summary Card */}
      <div className="apple-frost-hero p-5 sm:p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted-foreground">
            Ingreso mensual estimado ({activeCount}{' '}
            {activeCount === 1 ? 'fuente activa' : 'fuentes activas'})
          </p>
          <p className="text-3xl font-bold text-foreground text-display text-numeric mt-1">
            ${formatMoney(totalMonthlyIncome)}
          </p>
        </div>

        {embedded && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Nuevo ingreso</span>
          </button>
        )}
      </div>

      {/* Paychecks List */}
      {paychecks.length === 0 ? (
        <div className="apple-frost p-10 text-center space-y-3">
          <Wallet weight="duotone" className="h-8 w-8 text-muted-foreground mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-foreground">
              Sin ingresos registrados
            </p>
            <p className="text-xs text-muted-foreground max-w-xs mx-auto">
              Agrega tu salario quincenal, mensual o ingresos extra para proyectar cuánto puedes abonar a tus deudas.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar primer ingreso
          </button>
        </div>
      ) : (
        <div className="apple-frost divide-y divide-border overflow-hidden">
          {paychecks.map((p) => (
            <div
              key={p.id}
              className={cn(
                'p-4 sm:px-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between transition-opacity',
                !p.activa && 'opacity-55'
              )}
            >
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => handleToggleActive(p)}
                  disabled={isPending}
                  title={p.activa ? 'Pausar ingreso' : 'Activar ingreso'}
                  aria-label={p.activa ? 'Pausar ingreso' : 'Activar ingreso'}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl apple-press cursor-pointer',
                    p.activa
                      ? 'bg-emerald-500/12 text-success'
                      : 'bg-surface-secondary text-muted-foreground'
                  )}
                >
                  {p.activa ? (
                    <CheckCircle weight="duotone" className="h-4.5 w-4.5" />
                  ) : (
                    <PauseCircle weight="duotone" className="h-4.5 w-4.5" />
                  )}
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-foreground truncate">
                      {p.nombre}
                    </span>
                    <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {FREQUENCY_LABEL[p.frecuencia]}
                    </span>
                    {!p.activa && (
                      <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                        Pausado
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Día de cobro: {p.dia_pago}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0">
                <span className="text-base font-semibold text-foreground text-numeric">
                  ${formatMoney(Number(p.monto))}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    aria-label={`Editar ${p.nombre}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-secondary apple-press cursor-pointer"
                  >
                    <PencilSimple className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    aria-label={`Eliminar ${p.nombre}`}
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
        title={editingItem ? 'Editar ingreso' : 'Nuevo ingreso'}
        description="Registra tus quincenas, salario o pagos puntuales."
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="paycheck-name"
              className="text-xs font-medium text-muted-foreground"
            >
              Nombre o fuente
            </label>
            <input
              id="paycheck-name"
              type="text"
              required
              placeholder="Ej. Salario quincenal"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              disabled={isPending}
              className="h-10 w-full px-3 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="paycheck-amount"
              className="text-xs font-medium text-muted-foreground"
            >
              Monto ($)
            </label>
            <input
              id="paycheck-amount"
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
                htmlFor="paycheck-day"
                className="text-xs font-medium text-muted-foreground"
              >
                Día de pago (1-31)
              </label>
              <input
                id="paycheck-day"
                type="number"
                min="1"
                max="31"
                required
                value={diaPago}
                onChange={(e) => setDiaPago(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="paycheck-freq"
                className="text-xs font-medium text-muted-foreground"
              >
                Frecuencia
              </label>
              <select
                id="paycheck-freq"
                value={frecuencia}
                onChange={(e) =>
                  setFrecuencia(e.target.value as PaycheckFrequency)
                }
                disabled={isPending}
                className="h-10 w-full px-3 text-sm"
              >
                <option value="quincenal">Quincenal</option>
                <option value="mensual">Mensual</option>
                <option value="semanal">Semanal</option>
                <option value="unico">Pago único</option>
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
        title="Eliminar ingreso"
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
