import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatHeaderDate, getTodayKey, shiftDateKey } from '../utils/dates';

interface DateNavigatorProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  compact?: boolean;
}

export function DateNavigator({ selectedDate, onSelectDate, compact = false }: DateNavigatorProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const today = getTodayKey();
  const isToday = selectedDate === today;
  const { primary, secondary } = formatHeaderDate(selectedDate);

  const openPicker = () => {
    const el = inputRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className={compact ? 'flex items-center justify-between gap-2' : 'space-y-1.5'}>
      <div
        className="flex items-center justify-between gap-1 rounded-2xl border p-1"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
        }}
      >
        <button
          type="button"
          onClick={() => onSelectDate(shiftDateKey(selectedDate, -1))}
          aria-label="Previous day"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="relative flex min-w-0 flex-1 items-center justify-center">
          <button
            type="button"
            onClick={openPicker}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-2 text-center transition-colors hover:bg-[var(--surface-subtle)]"
            aria-label={`Selected date: ${primary}, ${secondary}. Choose another date`}
          >
            <Calendar className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink)' }} aria-hidden="true" />
            <span className="min-w-0 truncate text-sm font-semibold sm:text-base" style={{ color: 'var(--text)' }}>
              {primary}
            </span>
            {!compact && (
              <span className="hidden text-sm sm:inline" style={{ color: 'var(--text-muted)' }}>
                · {secondary}
              </span>
            )}
          </button>
          <input
            ref={inputRef}
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onSelectDate(e.target.value);
            }}
            aria-label="Jump to date"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
            tabIndex={-1}
          />
        </div>

        <button
          type="button"
          onClick={() => onSelectDate(shiftDateKey(selectedDate, 1))}
          aria-label="Next day"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-subtle)] active:scale-95"
          style={{ color: 'var(--text-secondary)' }}
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {!compact && (
        <div className="flex min-h-[24px] items-center justify-between px-1">
          <p className="text-xs sm:hidden" style={{ color: 'var(--text-muted)' }}>
            {secondary}
          </p>
          <span className="hidden sm:inline" />
          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(today)}
              className="min-h-[32px] text-xs font-semibold underline-offset-4 hover:underline"
              style={{ color: 'var(--accent-ink)' }}
            >
              Jump to today
            </button>
          )}
        </div>
      )}
    </div>
  );
}
