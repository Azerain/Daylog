import React, { useState } from 'react';
import { AlertCircle, Download, Upload, RefreshCw } from 'lucide-react';

interface RecoveryBannerProps {
  reason: string | null;
  onDownloadRaw: () => void;
  onOpenImport: () => void;
  onConfirmReset: () => void;
}

export function RecoveryBanner({
  reason,
  onDownloadRaw,
  onOpenImport,
  onConfirmReset,
}: RecoveryBannerProps) {
  const [confirming, setConfirming] = useState(false);

  return (
    <section
      role="alert"
      aria-label="Saved data recovery"
      className="mb-4 rounded-2xl border p-4"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border-strong)',
      }}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 h-5 w-5 shrink-0"
          style={{ color: 'var(--error)' }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
            Saved data could not be read
          </h2>
          <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Auto-save is paused so your existing browser data is not overwritten. You can download a raw copy, import a backup JSON file, or start fresh.
          </p>
          {reason && (
            <p className="mt-1 text-xs" style={{ color: 'var(--text-muted)' }}>
              Details: {reason}
            </p>
          )}

          {!confirming ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onDownloadRaw}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download raw copy
              </button>
              <button
                type="button"
                onClick={onOpenImport}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import backup
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-medium whitespace-nowrap transition-colors hover:bg-[var(--error-soft)]"
                style={{ color: 'var(--error)' }}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Start fresh
              </button>
            </div>
          ) : (
            <div
              className="mt-3 rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--error-soft)',
                borderColor: 'var(--error-border)',
              }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                Replace the unreadable local data with a blank log and resume auto-save?
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirming(false);
                    onConfirmReset();
                  }}
                  className="flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold whitespace-nowrap text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: 'var(--error)' }}
                >
                  Confirm reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  className="flex min-h-[44px] items-center rounded-xl border px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
