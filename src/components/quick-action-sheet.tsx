'use client';

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  CaretDown,
  CaretUp,
  Check,
  CreditCard,
  Plus,
  Receipt,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { AppleSheet } from '@/components/apple/sheet';
import { SegmentedControl } from '@/components/apple/segmented-control';
import CategoryIcon from '@/components/category-icon';
import SelectorTicket from '@/components/selector-ticket';
import { crearGasto, crearGastoConItems } from '@/app/actions/expenses';
import { registrarPago } from '@/app/actions/debts';

export interface QuickActionDebt {
  id: string;
  nombre: string;
  saldo_actual: number;
  pago_minimo: number;
}

export interface QuickActionCategory {
  id: string;
  nombre: string;
  icono: string;
  color: string;
}

interface OcrProductItem {
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  precio_total: number;
}

interface QuickActionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTab?: 'gasto' | 'pago';
  activeDebts: QuickActionDebt[];
  categories: QuickActionCategory[];
  frequentMerchants: string[];
  merchantCategoriesMap: Record<string, string>;
}

export function QuickActionSheet({
  open,
  onOpenChange,
  defaultTab = 'gasto',
  activeDebts,
  categories,
  frequentMerchants,
  merchantCategoriesMap,
}: QuickActionSheetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [tab, setTab] = useState<'gasto' | 'pago'>(defaultTab);

  // Manual expense state
  const [monto, setMonto] = useState('');
  const [comercio, setComercio] = useState('');
  const [fecha, setFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [showNote, setShowNote] = useState(false);

  // OCR review state
  const [ocrData, setOcrData] = useState<any | null>(null);
  const [ocrImageUrl, setOcrImageUrl] = useState<string | null>(null);
  const [ocrProductos, setOcrProductos] = useState<OcrProductItem[]>([]);

  // Debt payment state
  const [selectedDebtId, setSelectedDebtId] = useState<string>(
    activeDebts[0]?.id ?? ''
  );
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(
    () => new Date().toISOString().split('T')[0]
  );
  const [paymentNote, setPaymentNote] = useState('');

  useEffect(() => {
    if (open) {
      setTab(defaultTab);
    }
  }, [open, defaultTab]);

  useEffect(() => {
    if (!selectedDebtId && activeDebts.length > 0) {
      setSelectedDebtId(activeDebts[0].id);
    }
  }, [activeDebts, selectedDebtId]);

  const resetExpenseForm = () => {
    setMonto('');
    setComercio('');
    setFecha(new Date().toISOString().split('T')[0]);
    setCategoriaId(null);
    setNota('');
    setShowNote(false);
    setOcrData(null);
    setOcrImageUrl(null);
    setOcrProductos([]);
  };

  const resetPaymentForm = () => {
    setPaymentAmount('');
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setPaymentNote('');
  };

  const matchCategoryForMerchant = (merchantName: string) => {
    const clean = merchantName.trim().toLowerCase();
    const matched = merchantCategoriesMap[clean];
    if (matched) {
      setCategoriaId(matched);
    }
  };

  const handleComercioChange = (value: string) => {
    setComercio(value);
    matchCategoryForMerchant(value);
  };

  const handleOcrSuccess = (data: any, imageUrl: string) => {
    setOcrData(data);
    setOcrImageUrl(imageUrl);
    const parsedMerchant = data?.comercio || '';
    setComercio(parsedMerchant);
    setMonto(data?.monto_total ? String(data.monto_total) : '');
    setFecha(data?.fecha || new Date().toISOString().split('T')[0]);
    setOcrProductos(
      Array.isArray(data?.productos)
        ? data.productos.map((p: any) => ({
            nombre: p.nombre || '',
            cantidad: Number(p.cantidad || 1),
            precio_unitario: Number(p.precio_unitario || 0),
            precio_total: Number(p.precio_total || 0),
          }))
        : []
    );
    if (parsedMerchant) {
      matchCategoryForMerchant(parsedMerchant);
    }
  };

  const handleProductChange = (
    index: number,
    field: keyof OcrProductItem,
    value: string | number
  ) => {
    const updated = [...ocrProductos];
    updated[index] = {
      ...updated[index],
      [field]: value,
    };

    if (field === 'cantidad' || field === 'precio_unitario') {
      const qty = Number(updated[index].cantidad || 0);
      const unit = Number(updated[index].precio_unitario || 0);
      updated[index].precio_total = Number((qty * unit).toFixed(2));
    }

    setOcrProductos(updated);
    const sum = updated.reduce((acc, item) => acc + Number(item.precio_total || 0), 0);
    if (sum > 0) {
      setMonto(sum.toFixed(2));
    }
  };

  const handleRemoveProduct = (index: number) => {
    const updated = ocrProductos.filter((_, idx) => idx !== index);
    setOcrProductos(updated);
    const sum = updated.reduce((acc, item) => acc + Number(item.precio_total || 0), 0);
    setMonto(sum > 0 ? sum.toFixed(2) : '');
  };

  const handleAddProduct = () => {
    setOcrProductos((prev) => [
      ...prev,
      { nombre: '', cantidad: 1, precio_unitario: 0, precio_total: 0 },
    ]);
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comercio.trim()) {
      toast.error('Ingresa el comercio o concepto.');
      return;
    }
    if (!monto || Number(monto) <= 0) {
      toast.error('Ingresa un monto mayor a 0.');
      return;
    }
    if (!categoriaId) {
      toast.error('Selecciona una categoría.');
      return;
    }

    startTransition(async () => {
      try {
        if (ocrData) {
          await crearGastoConItems(
            {
              comercio: comercio.trim(),
              monto: Number(monto),
              fecha,
              categoria_id: categoriaId,
              ticket_imagen_url: ocrImageUrl,
              nota: nota.trim() || 'Procesado con escáner de ticket',
              fuente: 'ocr_ticket',
            },
            ocrProductos.map((p) => ({
              nombre: p.nombre.trim() || 'Producto',
              cantidad: Number(p.cantidad || 1),
              precio_unitario: p.precio_unitario ? Number(p.precio_unitario) : null,
              precio_total: p.precio_total ? Number(p.precio_total) : null,
            }))
          );
          toast.success('Ticket guardado correctamente');
        } else {
          await crearGasto({
            comercio: comercio.trim(),
            monto: Number(monto),
            fecha,
            categoria_id: categoriaId,
            nota: nota.trim() || null,
            fuente: 'manual',
          });
          toast.success('Gasto registrado');
        }
        resetExpenseForm();
        onOpenChange(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar el gasto');
      }
    });
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebtId) {
      toast.error('Selecciona una deuda.');
      return;
    }
    if (!paymentAmount || Number(paymentAmount) <= 0) {
      toast.error('Ingresa un monto válido.');
      return;
    }

    startTransition(async () => {
      try {
        await registrarPago(
          selectedDebtId,
          Number(paymentAmount),
          paymentDate,
          paymentNote.trim() || null
        );
        toast.success('Abono registrado con éxito');
        resetPaymentForm();
        onOpenChange(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al registrar el abono');
      }
    });
  };

  const selectedDebt = activeDebts.find((d) => d.id === selectedDebtId);

  return (
    <AppleSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Registrar movimiento"
      description="Anota un gasto, escanea un ticket o abona a una deuda."
      maxWidth="md"
    >
      <div className="space-y-4">
        <SegmentedControl<'gasto' | 'pago'>
          layoutId="quick-action-tabs"
          fullWidth
          ariaLabel="Tipo de movimiento"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'gasto',
              label: 'Gasto',
              icon: <Receipt weight={tab === 'gasto' ? 'fill' : 'regular'} className="h-3.5 w-3.5" />,
            },
            {
              value: 'pago',
              label: 'Abono a deuda',
              icon: <CreditCard weight={tab === 'pago' ? 'fill' : 'regular'} className="h-3.5 w-3.5" />,
            },
          ]}
        />

        {tab === 'gasto' ? (
          <form onSubmit={handleExpenseSubmit} className="space-y-4">
            {!ocrData ? (
              <>
                <SelectorTicket onSuccess={handleOcrSuccess} />
                <div className="flex items-center gap-3">
                  <div className="h-px flex-1 bg-border" />
                  <span className="text-[11px] font-medium text-muted-foreground">
                    o ingreso manual
                  </span>
                  <div className="h-px flex-1 bg-border" />
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-secondary px-3.5 py-2.5 border border-border">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkle weight="duotone" className="h-4 w-4 text-primary shrink-0" />
                  <span className="text-xs font-medium text-foreground truncate">
                    Ticket escaneado · revisa los datos
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetExpenseForm}
                  className="text-xs font-medium text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
                >
                  Reiniciar
                </button>
              </div>
            )}

            {/* Monto */}
            <div className="space-y-1.5">
              <label
                htmlFor="qa-monto"
                className="text-xs font-medium text-muted-foreground"
              >
                Monto
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
                  $
                </span>
                <input
                  id="qa-monto"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={monto}
                  onChange={(e) => setMonto(e.target.value)}
                  disabled={isPending}
                  className="h-12 w-full pl-8 pr-4 text-2xl font-semibold text-numeric"
                />
              </div>
            </div>

            {/* Comercio + Fecha */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="qa-comercio"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Comercio / Lugar
                </label>
                <input
                  id="qa-comercio"
                  type="text"
                  list="qa-merchants"
                  required
                  placeholder="Ej. Super Selectos"
                  value={comercio}
                  onChange={(e) => handleComercioChange(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm"
                />
                <datalist id="qa-merchants">
                  {frequentMerchants.map((m) => (
                    <option key={m} value={m} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="qa-fecha"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Fecha
                </label>
                <input
                  id="qa-fecha"
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm"
                />
              </div>
            </div>

            {/* Categorías */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Categoría
                </span>
                {categoriaId && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                    <Check weight="bold" className="h-3 w-3" />
                    Seleccionada
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-0.5">
                {categories.map((cat) => {
                  const isSelected = categoriaId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isPending}
                      onClick={() => setCategoriaId(cat.id)}
                      style={
                        isSelected
                          ? {
                              borderColor: cat.color,
                              backgroundColor: `${cat.color}14`,
                            }
                          : undefined
                      }
                      className="flex items-center gap-2.5 rounded-xl border border-border bg-surface-secondary/50 p-2 text-left text-xs transition-colors hover:bg-surface-secondary apple-press cursor-pointer"
                    >
                      <span
                        style={{
                          backgroundColor: `${cat.color}20`,
                          color: cat.color,
                        }}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                      >
                        <CategoryIcon name={cat.icono} className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-medium text-foreground truncate">
                        {cat.nombre}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* OCR items if present */}
            {ocrData && (
              <div className="space-y-2 pt-1 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    Artículos del ticket ({ocrProductos.length})
                  </span>
                  <button
                    type="button"
                    onClick={handleAddProduct}
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:opacity-80 cursor-pointer"
                  >
                    <Plus weight="bold" className="h-3.5 w-3.5" />
                    Agregar
                  </button>
                </div>
                {ocrProductos.length > 0 && (
                  <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                    {ocrProductos.map((item, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={item.nombre}
                          placeholder="Artículo"
                          onChange={(e) =>
                            handleProductChange(idx, 'nombre', e.target.value)
                          }
                          className="h-9 flex-1 min-w-0 px-2.5 text-xs"
                        />
                        <input
                          type="number"
                          step="0.01"
                          value={item.precio_total}
                          placeholder="0.00"
                          onChange={(e) =>
                            handleProductChange(
                              idx,
                              'precio_total',
                              Number(e.target.value)
                            )
                          }
                          className="h-9 w-20 px-2.5 text-xs text-right text-numeric font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveProduct(idx)}
                          aria-label="Quitar artículo"
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Nota colapsable */}
            <div>
              <button
                type="button"
                onClick={() => setShowNote((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer"
              >
                {showNote ? (
                  <CaretUp weight="bold" className="h-3.5 w-3.5" />
                ) : (
                  <CaretDown weight="bold" className="h-3.5 w-3.5" />
                )}
                {showNote ? 'Ocultar nota' : 'Agregar nota (opcional)'}
              </button>
              {showNote && (
                <input
                  type="text"
                  placeholder="Ej. Compras de la semana"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  disabled={isPending}
                  className="mt-2 h-10 w-full px-3 text-sm"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="h-11 w-full rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Guardando...' : 'Guardar gasto'}
            </button>
          </form>
        ) : activeDebts.length === 0 ? (
          <div className="rounded-2xl bg-surface-secondary/70 border border-border p-6 text-center space-y-3">
            <CreditCard weight="duotone" className="h-8 w-8 mx-auto text-muted-foreground" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">
                No tienes deudas activas
              </p>
              <p className="text-xs text-muted-foreground">
                Agrega un crédito o tarjeta para comenzar a registrar abonos.
              </p>
            </div>
            <Link
              href="/deudas"
              onClick={() => onOpenChange(false)}
              className="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground apple-press"
            >
              Ir a Deudas
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="qa-debt"
                className="text-xs font-medium text-muted-foreground"
              >
                Deuda a abonar
              </label>
              <select
                id="qa-debt"
                value={selectedDebtId}
                onChange={(e) => setSelectedDebtId(e.target.value)}
                disabled={isPending}
                className="h-10 w-full px-3 text-sm"
              >
                {activeDebts.map((debt) => (
                  <option key={debt.id} value={debt.id}>
                    {debt.nombre} (Saldo: $
                    {Number(debt.saldo_actual).toLocaleString('es-SV', {
                      minimumFractionDigits: 2,
                    })}
                    )
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="qa-pay-amount"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Monto del abono
                </label>
                {selectedDebt && (
                  <div className="flex items-center gap-1.5">
                    {selectedDebt.pago_minimo > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPaymentAmount(String(selectedDebt.pago_minimo))
                        }
                        className="rounded-lg bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-surface-tertiary apple-press cursor-pointer"
                      >
                        Mínimo ${selectedDebt.pago_minimo}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPaymentAmount(String(selectedDebt.saldo_actual))
                      }
                      className="rounded-lg bg-accent px-2 py-0.5 text-[11px] font-medium text-accent-foreground hover:opacity-80 apple-press cursor-pointer"
                    >
                      Liquidar ${selectedDebt.saldo_actual}
                    </button>
                  </div>
                )}
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
                  $
                </span>
                <input
                  id="qa-pay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  inputMode="decimal"
                  required
                  placeholder="0.00"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  disabled={isPending}
                  className="h-12 w-full pl-8 pr-4 text-2xl font-semibold text-numeric"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="qa-pay-date"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Fecha de pago
                </label>
                <input
                  id="qa-pay-date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="qa-pay-note"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Nota (opcional)
                </label>
                <input
                  id="qa-pay-note"
                  type="text"
                  placeholder="Ej. Abono quincenal"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  disabled={isPending}
                  className="h-10 w-full px-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="h-11 w-full rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 apple-press cursor-pointer disabled:opacity-50"
            >
              {isPending ? 'Registrando...' : 'Confirmar abono'}
            </button>
          </form>
        )}
      </div>
    </AppleSheet>
  );
}
