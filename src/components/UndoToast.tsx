import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { UndoToastState } from '../types';

interface UndoToastProps {
  toast: UndoToastState | null;
  onDismiss: () => void;
}

export function UndoToast({ toast, onDismiss }: UndoToastProps) {
  if (!toast) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-[78px] z-40 flex justify-center px-4 md:bottom-6"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div
        className="toast-enter pointer-events-auto flex w-full max-w-[448px] items-center justify-between gap-2 rounded-2xl py-1.5 pl-4 pr-1.5"
        style={{
          backgroundColor: 'var(--toast-bg)',
          color: 'var(--toast-text)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        <p className="min-w-0 flex-1 text-sm font-medium leading-snug">
          {toast.message}
        </p>
        <div className="flex shrink-0 items-center gap-0.5">
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                onDismiss();
              }}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-85"
              style={{ color: 'var(--toast-action)' }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Undo
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss message"
            className="flex h-11 w-11 items-center justify-center rounded-xl transition-opacity hover:opacity-75"
            style={{ color: 'var(--toast-text)' }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
