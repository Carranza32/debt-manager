'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  ArrowLeft,
  LockSimple,
  PencilSimple,
  Plus,
  Trash,
} from '@phosphor-icons/react';
import {
  actualizarCategoria,
  crearCategoria,
  eliminarCategoria,
} from '@/app/actions/categories';
import CategoryIcon from '@/components/category-icon';
import { AppleSheet } from '@/components/apple/sheet';
import { ConfirmDialog } from '@/components/apple/confirm-dialog';
import { cn } from '@/lib/utils';

const AVAILABLE_COLORS = [
  { hex: '#FF3B30', label: 'Rojo' },
  { hex: '#FF9500', label: 'Ámbar' },
  { hex: '#34C759', label: 'Verde' },
  { hex: '#007AFF', label: 'Azul' },
  { hex: '#AF52DE', label: 'Violeta' },
  { hex: '#FF2D55', label: 'Rosa' },
  { hex: '#5AC8FA', label: 'Cian' },
  { hex: '#30B0C7', label: 'Teal' },
  { hex: '#8E8E93', label: 'Gris' },
];

const AVAILABLE_ICONS = [
  'ShoppingCart',
  'Utensils',
  'Car',
  'Zap',
  'Film',
  'HeartPulse',
  'Shirt',
  'HelpCircle',
  'Gift',
  'Home',
  'BookOpen',
  'Plane',
];

interface CategoriasClientProps {
  categories: any[];
}

export default function CategoriasClient({ categories }: CategoriasClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#007AFF');
  const [icon, setIcon] = useState('HelpCircle');

  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

  const openCreate = () => {
    setEditingCategory(null);
    setName('');
    setColor('#007AFF');
    setIcon('HelpCircle');
    setSheetOpen(true);
  };

  const openEdit = (category: any) => {
    setEditingCategory(category);
    setName(category.nombre);
    setColor(category.color || '#007AFF');
    setIcon(category.icono || 'HelpCircle');
    setSheetOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Escribe un nombre para la categoría.');
      return;
    }

    startTransition(async () => {
      try {
        if (editingCategory) {
          await actualizarCategoria(
            editingCategory.id,
            name.trim(),
            icon,
            color
          );
          toast.success('Categoría actualizada');
        } else {
          await crearCategoria(name.trim(), icon, color);
          toast.success('Categoría creada');
        }
        setSheetOpen(false);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al guardar la categoría');
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      try {
        await eliminarCategoria(deleteTarget.id);
        toast.success('Categoría eliminada');
        setDeleteTarget(null);
        router.refresh();
      } catch (err: any) {
        toast.error(err?.message || 'Error al eliminar');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-3">
        <Link
          href="/gastos?tab=presupuestos"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Volver a Flujo</span>
        </Link>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground text-display">
              Categorías
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Organiza tus gastos habituales y asigna límites por rubro.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 apple-press cursor-pointer self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            <span>Nueva categoría</span>
          </button>
        </div>
      </div>

      {/* Categories Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="apple-frost p-4 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{
                  backgroundColor: `${cat.color}18`,
                  color: cat.color,
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              >
                <CategoryIcon name={cat.icono} className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {cat.nombre}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cat.es_default ? 'Por defecto' : 'Personalizada'}
                </p>
              </div>
            </div>

            {cat.es_default ? (
              <span
                title="Categoría del sistema"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground/70"
              >
                <LockSimple className="h-3.5 w-3.5" />
              </span>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openEdit(cat)}
                  aria-label={`Editar ${cat.nombre}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-secondary apple-press cursor-pointer"
                >
                  <PencilSimple className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(cat)}
                  aria-label={`Eliminar ${cat.nombre}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 apple-press cursor-pointer"
                >
                  <Trash className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Create / Edit Sheet */}
      <AppleSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={editingCategory ? 'Editar categoría' : 'Nueva categoría'}
        description="Elige un nombre, icono y color para identificarla rápido."
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="cat-name"
              className="text-xs font-medium text-muted-foreground"
            >
              Nombre
            </label>
            <input
              id="cat-name"
              type="text"
              required
              placeholder="Ej. Suscripciones"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isPending}
              className="h-10 w-full px-3 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground block">
              Icono
            </span>
            <div className="grid grid-cols-6 gap-2 rounded-xl border border-border bg-surface-secondary/50 p-2.5">
              {AVAILABLE_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  className={cn(
                    'flex h-10 items-center justify-center rounded-xl border transition-colors cursor-pointer apple-press',
                    icon === ic
                      ? 'border-primary bg-accent text-primary'
                      : 'border-transparent text-muted-foreground hover:bg-surface-secondary hover:text-foreground'
                  )}
                >
                  <CategoryIcon name={ic} className="h-4.5 w-4.5" />
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-muted-foreground block">
              Color
            </span>
            <div className="flex flex-wrap gap-2.5 rounded-xl border border-border bg-surface-secondary/50 p-3">
              {AVAILABLE_COLORS.map((col) => (
                <button
                  key={col.hex}
                  type="button"
                  title={col.label}
                  aria-label={col.label}
                  onClick={() => setColor(col.hex)}
                  style={{ backgroundColor: col.hex }}
                  className={cn(
                    'h-7 w-7 rounded-full transition-transform cursor-pointer',
                    color === col.hex
                      ? 'scale-110 ring-2 ring-offset-2 ring-offset-surface ring-foreground'
                      : 'hover:scale-105'
                  )}
                />
              ))}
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
        title="Eliminar categoría"
        description={`¿Seguro que deseas eliminar "${deleteTarget?.nombre || ''}"? Los gastos asociados quedarán sin categoría.`}
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        destructive
        loading={isPending}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
