'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowSquareOut,
  CaretDown,
  CaretUp,
  Check,
  Plus,
  Sparkle,
  Trash,
} from '@phosphor-icons/react';
import { AppleSheet } from '@/components/apple/sheet';
import CategoryIcon from '@/components/category-icon';
import SelectorTicket from '@/components/selector-ticket';
import {
  actualizarGasto,
  crearGasto,
  crearGastoConItems,
} from '@/app/actions/expenses';

export interface ExpenseSheetCategory {
  id: string;
  nombre: string;
  icono: string;
  color: string;
}

export interface EditableExpense {
  id: string;
  comercio: string;
  monto: number;
  fecha: string;
  categoria_id: string | null;
  nota: string | null;
  ticket_imagen_url?: string | null;
}

interface OcrItem {
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  precio_total: number;
}

interface ExpenseSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'create' | 'edit';
  expense?: EditableExpense | null;
  categories: ExpenseSheetCategory[];
  frequentMerchants: string[];
  merchantCategoriesMap: Record<string, string>;
}

export function ExpenseSheet({
  open,
  onOpenChange,
  mode,
  expense,
  categories,
  frequentMerchants,
  merchantCategoriesMap,
}: ExpenseSheetProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [comercio, setComercio] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(() => new Date().toISOString().split('T')[0]);
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [nota, setNota] = useState('');
  const [showNote, setShowNote] = useState(false);

  // OCR state (create mode)
  const [ocrData, setOcrData] = useState<any | null>(null);
  const [ocrImageUrl, setOcrImageUrl] = useState<string | null>(null);
  const [ocrProductos, setOcrProductos] = useState<OcrItem[]>([]);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && expense) {
      setComercio(expense.comercio || '');
      setMonto(String(expense.monto ?? ''));
      setFecha(expense.fecha || new Date().toISOString().split('T')[0]);
      setCategoriaId(expense.categoria_id || null);
      setNota(expense.nota || '');
      setShowNote(Boolean(expense.nota));
      setOcrData(null);
      setOcrImageUrl(expense.ticket_imagen_url || null);
      setOcrProductos([]);
    } else {
      setComercio('');
      setMonto('');
      setFecha(new Date().toISOString().split('T')[0]);
      setCategoriaId(null);
      setNota('');
      setShowNote(false);
      setOcrData(null);
      setOcrImageUrl(null);
      setOcrProductos([]);
    }
  }, [open, mode, expense]);

  const matchCategoryForMerchant = (merchantName: string) => {
    const clean = merchantName.trim().toLowerCase();
    const matched = merchantCategoriesMap[clean];
    if (matched) {
      setCategoriaId(matched);
    }
  };

  const handleComercioChange = (value: string) => {
    setComercio(value);
    if (mode === 'create') {
      matchCategoryForMerchant(value);
    }
  };

  const handleOcrSuccess = (data: any, imageUrl: string) => {
    setOcrData(data);
    setOcrImageUrl(imageUrl);
    const parsedComercio = data?.comercio || '';
    setComercio(parsedComercio);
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
    if (parsedComercio) {
      matchCategoryForMerchant(parsedComercio);
    }
  };

  const handleProductChange = (
    index: number,
    field: keyof OcrItem,
    value: string | number
  ) => {
    const updated = [...ocrProductos];
    updated[index] = { ...updated[index], [field]: value };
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

  const handleSubmit = (e: React.FormEvent) => {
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
        if (mode === 'edit' && expense) {
          await actualizarGasto(expense.id, {
            comercio: comercio.trim(),
            monto: Number(monto),
            fecha,
            categoria_id: categoriaId,
            nota: nota.trim() || null,
          });
          toast.success('Gasto actualizado');
        } else if (ocrData) {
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
          toast.success('Ticket guardado');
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
        onOpenChange(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar el gasto');
      }
    });
  };

  return (
    <AppleSheet
      open={open}
      onOpenChange={onOpenChange}
      title={mode === 'edit' ? 'Editar gasto' : 'Registrar gasto'}
      description={
        mode === 'edit'
          ? 'Actualiza los detalles de este consumo.'
          : 'Escanea una foto de tu ticket o registra el gasto manualmente.'
      }
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'create' && !ocrData && (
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
        )}

        {mode === 'create' && ocrData && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-surface-secondary px-3.5 py-2.5 border border-border">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkle weight="duotone" className="h-4 w-4 text-primary shrink-0" />
              <span className="text-xs font-medium text-foreground truncate">
                Ticket escaneado · verifica los datos
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setOcrData(null);
                setOcrImageUrl(null);
                setOcrProductos([]);
              }}
              className="text-xs font-medium text-muted-foreground hover:text-foreground shrink-0 cursor-pointer"
            >
              Volver
            </button>
          </div>
        )}

        {mode === 'edit' && expense?.ticket_imagen_url && (
          <a
            href={expense.ticket_imagen_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl bg-surface-secondary px-3.5 py-2.5 border border-border text-xs font-medium text-primary hover:opacity-85"
          >
            <span>Ver foto del ticket adjunto</span>
            <ArrowSquareOut className="h-3.5 w-3.5" />
          </a>
        )}

        {/* Monto */}
        <div className="space-y-1.5">
          <label
            htmlFor="exp-sheet-monto"
            className="text-xs font-medium text-muted-foreground"
          >
            Monto
          </label>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-muted-foreground">
              $
            </span>
            <input
              id="exp-sheet-monto"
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
              htmlFor="exp-sheet-comercio"
              className="text-xs font-medium text-muted-foreground"
            >
              Comercio / Lugar
            </label>
            <input
              id="exp-sheet-comercio"
              type="text"
              list="exp-sheet-merchants"
              required
              placeholder="Ej. Super Selectos"
              value={comercio}
              onChange={(e) => handleComercioChange(e.target.value)}
              disabled={isPending}
              className="h-10 w-full px-3 text-sm"
            />
            <datalist id="exp-sheet-merchants">
              {frequentMerchants.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="exp-sheet-fecha"
              className="text-xs font-medium text-muted-foreground"
            >
              Fecha
            </label>
            <input
              id="exp-sheet-fecha"
              type="date"
              required
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              disabled={isPending}
              className="h-10 w-full px-3 text-sm"
            />
          </div>
        </div>

        {/* Categoría */}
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
          <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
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

        {/* OCR items */}
        {mode === 'create' && ocrData && (
          <div className="space-y-2 pt-1 border-t border-border">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                Artículos ({ocrProductos.length})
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

        {/* Nota */}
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

        <div className="flex items-center gap-2 pt-1">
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
            {isPending
              ? 'Guardando...'
              : mode === 'edit'
              ? 'Guardar cambios'
              : 'Guardar gasto'}
          </button>
        </div>
      </form>
    </AppleSheet>
  );
}
