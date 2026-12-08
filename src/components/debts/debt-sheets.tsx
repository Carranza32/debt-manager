'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Car,
  CircleDashed,
  CreditCard,
  House,
  Money,
  Trash,
  type IconWeight,
} from '@phosphor-icons/react';
import { AppleSheet } from '@/components/apple/sheet';
import { ConfirmDialog } from '@/components/apple/confirm-dialog';
import {
  actualizarDeuda,
  crearDeuda,
  eliminarDeuda,
  registrarPago,
} from '@/app/actions/debts';
import type { Debt, DebtType } from '@/types/debt';
import { cn } from '@/lib/utils';

export const DEBT_TYPE_META: Record<
  DebtType,
  {
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string; weight?: IconWeight }>;
    colorClass: string;
  }
> = {
  tarjeta_credito: {
    label: 'Tarjeta de crédito',
    shortLabel: 'Tarjeta',
    icon: CreditCard,
    colorClass: 'bg-purple-500/12 text-purple-600 dark:text-purple-400',
  },
  prestamo_personal: {
    label: 'Préstamo personal',
    shortLabel: 'Personal',
    icon: Money,
    colorClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-400',
  },
  prestamo_auto: {
    label: 'Crédito vehicular',
    shortLabel: 'Auto',
    icon: Car,
    colorClass: 'bg-blue-500/12 text-blue-600 dark:text-blue-400',
  },
  prestamo_hipotecario: {
    label: 'Crédito hipotecario',
    shortLabel: 'Hipoteca',
    icon: House,
    colorClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
  },
  otro: {
    label: 'Otro crédito',
    shortLabel: 'Otro',
    icon: CircleDashed,
    colorClass: 'bg-slate-500/12 text-slate-600 dark:text-slate-400',
  },
};

interface DebtPaymentSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  debt: Debt | null;
  suggestedAmount?: number;
  onSuccess?: () => void;
}

export function DebtPaymentSheet({
  open,
  onOpenChange,
  debt,
  suggestedAmount,
  onSuccess,
}: DebtPaymentSheetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (!open || !debt) return;
    if (suggestedAmount && suggestedAmount > 0) {
      const capped = Math.min(Number(debt.saldo_actual), suggestedAmount);
      setAmount(String(Math.round(capped * 100) / 100));
    } else {
      setAmount('');
    }
    setDate(new Date().toISOString().split('T')[0]);
    setNote('');
  }, [open, debt, suggestedAmount]);

  if (!debt) return null;

  const recommended =
    suggestedAmount && suggestedAmount > 0
      ? Math.min(Number(debt.saldo_actual), Math.round(suggestedAmount * 100) / 100)
      : 0;
  const minimum =
    debt.pago_minimo > 0
      ? Math.min(Number(debt.saldo_actual), Number(debt.pago_minimo))
      : 0;
  const fullBalance = Number(debt.saldo_actual);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      toast.error('Ingresa un monto válido mayor a 0.');
      return;
    }

    startTransition(async () => {
      try {
        await registrarPago(debt.id, numericAmount, date, note.trim() || null);
        toast.success('Abono registrado');
        onSuccess?.();
        onOpenChange(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al registrar el abono');
      }
    });
  };

  return (
    <AppleSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Abonar a ${debt.nombre}`}
      description={`Saldo actual: $${fullBalance.toLocaleString('es-SV', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="debt-pay-amount"
              className="text-xs font-medium text-muted-foreground"
            >
              Monto del abono
            </label>
          </div>

          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
              $
            </span>
            <input
              id="debt-pay-amount"
              type="number"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              autoFocus
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
              className="h-12 w-full pl-8 pr-4 text-2xl font-semibold text-numeric"
            />
          </div>

          {/* Quick-fill chips */}
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {recommended > 0 && (
              <button
                type="button"
                onClick={() => setAmount(String(recommended))}
                className="rounded-lg bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground hover:opacity-85 apple-press cursor-pointer text-numeric"
              >
                Recomendado ${recommended.toLocaleString('es-SV')}
              </button>
            )}
            {minimum > 0 && minimum !== recommended && (
              <button
                type="button"
                onClick={() => setAmount(String(minimum))}
                className="rounded-lg bg-surface-secondary px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer text-numeric"
              >
                Mínimo ${minimum.toLocaleString('es-SV')}
              </button>
            )}
            {fullBalance > 0 && (
              <button
                type="button"
                onClick={() => setAmount(String(fullBalance))}
                className="rounded-lg bg-surface-secondary px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer text-numeric"
              >
                Liquidar ${fullBalance.toLocaleString('es-SV')}
              </button>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="debt-pay-date"
            className="text-xs font-medium text-muted-foreground"
          >
            Fecha de pago
          </label>
          <input
            id="debt-pay-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            disabled={isPending}
            className="h-10 w-full px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="debt-pay-note"
            className="text-xs font-medium text-muted-foreground"
          >
            Nota (opcional)
          </label>
          <input
            id="debt-pay-note"
            type="text"
            placeholder="Ej. Abono de quincena"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={isPending}
            className="h-10 w-full px-3 text-sm"
          />
        </div>

        <div className="flex items-center gap-2 pt-2">
          <button
            type="button"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
            className="h-10 flex-1 rounded-xl bg-surface-secondary text-sm font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="h-10 flex-1 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
          >
            {isPending ? 'Guardando...' : 'Confirmar abono'}
          </button>
        </div>
      </form>
    </AppleSheet>
  );
}

interface DebtFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  debt?: Debt | null;
  onDeleted?: () => void;
}

export function DebtFormSheet({
  open,
  onOpenChange,
  mode,
  debt,
  onDeleted,
}: DebtFormSheetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<DebtType>('tarjeta_credito');
  const [montoOriginal, setMontoOriginal] = useState('');
  const [saldoActual, setSaldoActual] = useState('');
  const [tasaAnual, setTasaAnual] = useState('');
  const [pagoMinimo, setPagoMinimo] = useState('');
  const [fechaCorte, setFechaCorte] = useState('');
  const [fechaPago, setFechaPago] = useState('');
  const [activa, setActiva] = useState(true);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && debt) {
      setNombre(debt.nombre);
      setTipo(debt.tipo);
      setMontoOriginal(String(debt.monto_original));
      setSaldoActual(String(debt.saldo_actual));
      setTasaAnual(String(debt.tasa_interes_anual ?? 0));
      setPagoMinimo(String(debt.pago_minimo ?? 0));
      setFechaCorte(debt.fecha_corte !== null ? String(debt.fecha_corte) : '');
      setFechaPago(debt.fecha_pago !== null ? String(debt.fecha_pago) : '');
      setActiva(debt.activa);
    } else {
      setNombre('');
      setTipo('tarjeta_credito');
      setMontoOriginal('');
      setSaldoActual('');
      setTasaAnual('');
      setPagoMinimo('');
      setFechaCorte('');
      setFechaPago('');
      setActiva(true);
    }
  }, [open, mode, debt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !montoOriginal || Number(montoOriginal) <= 0) {
      toast.error('Ingresa el nombre y el monto de la deuda.');
      return;
    }

    const corte = fechaCorte === '' ? null : Number(fechaCorte);
    const pago = fechaPago === '' ? null : Number(fechaPago);

    startTransition(async () => {
      try {
        if (mode === 'edit' && debt) {
          await actualizarDeuda(debt.id, {
            nombre: nombre.trim(),
            tipo,
            monto_original: Number(montoOriginal),
            saldo_actual: Number(saldoActual || 0),
            tasa_interes_anual: Number(tasaAnual || 0),
            fecha_corte: corte,
            fecha_pago: pago,
            pago_minimo: Number(pagoMinimo || 0),
            activa,
          });
          toast.success('Deuda actualizada');
        } else {
          const initialAmount = Number(montoOriginal);
          await crearDeuda({
            nombre: nombre.trim(),
            tipo,
            monto_original: initialAmount,
            saldo_actual: initialAmount,
            tasa_interes_anual: Number(tasaAnual || 0),
            fecha_corte: corte,
            fecha_pago: pago,
            pago_minimo: Number(pagoMinimo || 0),
          });
          toast.success('Deuda creada');
        }
        onOpenChange(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar la deuda');
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!debt) return;
    startTransition(async () => {
      try {
        await eliminarDeuda(debt.id);
        toast.success('Deuda eliminada');
        setConfirmDeleteOpen(false);
        onOpenChange(false);
        if (onDeleted) {
          onDeleted();
        } else {
          router.refresh();
        }
      } catch (err: any) {
        toast.error(err?.message || 'Error al eliminar la deuda');
      }
    });
  };

  return (
    <>
      <AppleSheet
        open={open}
        onOpenChange={onOpenChange}
        title={mode === 'edit' ? 'Editar deuda' : 'Nueva deuda'}
        description={
          mode === 'edit'
            ? 'Ajusta los parámetros de tu crédito o tarjeta.'
            : 'Registra tu crédito para incluirlo en el plan de pagos.'
        }
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-name"
                className="text-xs font-medium text-muted-foreground"
              >
                Nombre
              </label>
              <input
                id="debt-form-name"
                type="text"
                required
                placeholder="Ej. Visa Bac"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-type"
                className="text-xs font-medium text-muted-foreground"
              >
                Tipo de crédito
              </label>
              <select
                id="debt-form-type"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as DebtType)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm"
              >
                {(Object.keys(DEBT_TYPE_META) as DebtType[]).map((key) => (
                  <option key={key} value={key}>
                    {DEBT_TYPE_META[key].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {mode === 'edit' ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="debt-form-original"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Monto original ($)
                </label>
                <input
                  id="debt-form-original"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={montoOriginal}
                  onChange={(e) => setMontoOriginal(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm font-semibold text-numeric"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="debt-form-balance"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Saldo actual ($)
                </label>
                <input
                  id="debt-form-balance"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={saldoActual}
                  onChange={(e) => setSaldoActual(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm font-semibold text-numeric"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-amount"
                className="text-xs font-medium text-muted-foreground"
              >
                Saldo pendiente actual ($)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-semibold text-muted-foreground">
                  $
                </span>
                <input
                  id="debt-form-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={montoOriginal}
                  onChange={(e) => setMontoOriginal(e.target.value)}
                  disabled={isPending}
                  className="h-11 w-full pl-8 pr-3 text-lg font-semibold text-numeric"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-apr"
                className="text-xs font-medium text-muted-foreground"
              >
                Tasa anual (%)
              </label>
              <input
                id="debt-form-apr"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={tasaAnual}
                onChange={(e) => setTasaAnual(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-min"
                className="text-xs font-medium text-muted-foreground"
              >
                Pago mínimo ($)
              </label>
              <input
                id="debt-form-min"
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={pagoMinimo}
                onChange={(e) => setPagoMinimo(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-cutoff"
                className="text-xs font-medium text-muted-foreground"
              >
                Día de corte (1-31)
              </label>
              <input
                id="debt-form-cutoff"
                type="number"
                min="1"
                max="31"
                placeholder="Ej. 18"
                value={fechaCorte}
                onChange={(e) => setFechaCorte(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="debt-form-payday"
                className="text-xs font-medium text-muted-foreground"
              >
                Día de pago (1-31)
              </label>
              <input
                id="debt-form-payday"
                type="number"
                min="1"
                max="31"
                placeholder="Ej. 10"
                value={fechaPago}
                onChange={(e) => setFechaPago(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm text-numeric"
              />
            </div>
          </div>

          {mode === 'edit' && debt && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-secondary/70 border border-border px-3.5 py-2.5">
              <label
                htmlFor="debt-form-active"
                className="text-xs font-medium text-foreground cursor-pointer select-none"
              >
                Incluir deuda en cálculos y proyecciones
              </label>
              <input
                id="debt-form-active"
                type="checkbox"
                checked={activa}
                onChange={(e) => setActiva(e.target.checked)}
                disabled={isPending}
                className="h-4 w-4 rounded cursor-pointer"
              />
            </div>
          )}

          <div
            className={cn(
              'flex items-center gap-2 pt-2',
              mode === 'edit' && debt ? 'justify-between' : 'justify-end'
            )}
          >
            {mode === 'edit' && debt && (
              <button
                type="button"
                disabled={isPending}
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
              >
                <Trash className="h-3.5 w-3.5" />
                <span>Eliminar</span>
              </button>
            )}

            <div className="flex items-center gap-2 flex-1 justify-end">
              <button
                type="button"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
                className="h-10 px-4 rounded-xl bg-surface-secondary text-sm font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="h-10 px-5 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
              >
                {isPending
                  ? 'Guardando...'
                  : mode === 'edit'
                  ? 'Guardar cambios'
                  : 'Crear deuda'}
              </button>
            </div>
          </div>
        </form>
      </AppleSheet>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Eliminar deuda"
        description={`¿Seguro que deseas eliminar "${debt?.nombre || ''}"? Esta acción archivará la deuda y dejará de contar en tus proyecciones.`}
        confirmLabel="Eliminar deuda"
        cancelLabel="Cancelar"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />
    </>
  );
}
