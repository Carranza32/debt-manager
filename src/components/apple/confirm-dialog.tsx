'use client';

import React from 'react';
import { AppleSheet } from '@/components/apple/sheet';
import { cn } from '@/lib/utils';

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}

/**
 * Clean confirmation dialog replacing browser native confirm().
 * Places initial focus on Cancel when destructive to prevent accidental commits.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  destructive = false,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AppleSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      maxWidth="sm"
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
        <button
          type="button"
          autoFocus={destructive}
          disabled={loading}
          onClick={() => onOpenChange(false)}
          className="h-10 px-4 rounded-xl bg-surface-secondary text-foreground text-sm font-medium hover:bg-surface-tertiary apple-press cursor-pointer disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={cn(
            'h-10 px-4 rounded-xl text-sm font-semibold apple-press cursor-pointer disabled:opacity-50',
            destructive
              ? 'bg-destructive text-white hover:opacity-90'
              : 'bg-primary text-primary-foreground hover:opacity-90'
          )}
        >
          {loading ? 'Procesando...' : confirmLabel}
        </button>
      </div>
    </AppleSheet>
  );
}
