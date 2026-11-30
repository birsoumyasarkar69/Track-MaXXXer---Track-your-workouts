import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayBlur } from './OverlayContext';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  confirmVariant?: 'primary' | 'danger' | 'success';
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  confirmVariant,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  useOverlayBlur(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open || typeof document === 'undefined') return null;

  const resolvedVariant = confirmVariant ?? (destructive ? 'danger' : 'primary');
  const confirmButtonClass =
    resolvedVariant === 'danger'
      ? 'btn-danger-solid'
      : resolvedVariant === 'success'
        ? 'btn-green-pill'
        : 'btn-primary-pill';

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-50 glass-backdrop"
        role="presentation"
        onClick={onCancel}
      />
      <div
        className="fixed inset-0 h-[100dvh] z-50 flex items-center justify-center p-4 sm:p-6 pointer-events-none"
        role="presentation"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-dialog-title"
          className="pointer-events-auto my-auto mx-auto w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl glass-popup p-6 space-y-4 text-white"
        >
          <div className="space-y-1.5">
            <h2
              id="confirm-dialog-title"
              className="text-lg font-bold tracking-tight text-white"
            >
              {title}
            </h2>
            <p className="text-sm text-[#E4E4EC] leading-relaxed">
              {description}
            </p>
          </div>

          {children}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 py-2 rounded-xl btn-secondary-glass text-sm font-medium whitespace-nowrap"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`min-h-[44px] px-5 py-2 text-sm font-semibold whitespace-nowrap ${confirmButtonClass}`}
            >
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}
