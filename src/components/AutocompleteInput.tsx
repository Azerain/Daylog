import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AutocompleteOption {
  value: string;
  meta?: string;
}

interface AutocompleteInputProps {
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: AutocompleteOption[];
  placeholder?: string;
  error?: string;
  required?: boolean;
}

export function AutocompleteInput({
  id,
  label,
  value,
  onChange,
  options,
  placeholder,
  error,
  required,
}: AutocompleteInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listboxId = `${inputId}-listbox`;
  const errorId = `${inputId}-error`;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? options.filter((opt) => opt.value.toLowerCase().includes(q))
      : options;
    return list.slice(0, 8);
  }, [options, value]);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const showList = open && filtered.length > 0;

  const selectOption = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else {
        setActiveIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (open && filtered.length > 0) {
        setActiveIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
      }
    } else if (e.key === 'Enter' && showList && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      selectOption(filtered[activeIndex].value);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium" style={{ color: 'var(--text)' }}>
          {label}
          {required && (
            <span className="ml-0.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true">
              *
            </span>
          )}
        </label>
        {options.length > 0 && (
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {options.length} saved
          </span>
        )}
      </div>

      <div className="relative">
        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-activedescendant={showList && activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            if (options.length > 0) setOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className="h-12 w-full rounded-xl border px-3.5 pr-11 text-base transition-colors"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: error ? 'var(--error)' : 'var(--border-strong)',
            color: 'var(--text)',
          }}
        />
        {options.length > 0 && (
          <button
            type="button"
            tabIndex={-1}
            aria-label={`Toggle ${label.toLowerCase()} suggestions`}
            onClick={() => setOpen((prev) => !prev)}
            className="absolute right-0 top-0 flex h-12 w-11 items-center justify-center rounded-r-xl"
            style={{ color: 'var(--text-muted)' }}
          >
            <ChevronDown
              className={`h-4 w-4 transition-transform ${showList ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      {showList && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute left-0 right-0 z-30 mt-1.5 max-h-60 overflow-y-auto rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          {filtered.map((opt, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li
                key={opt.value}
                id={`${listboxId}-${idx}`}
                role="option"
                aria-selected={isActive}
                onMouseDown={(e) => {
                  // Prevent input blur before selection runs
                  e.preventDefault();
                  selectOption(opt.value);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className="flex min-h-[44px] cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors"
                style={{
                  backgroundColor: isActive ? 'var(--accent-soft)' : 'transparent',
                  color: 'var(--text)',
                }}
              >
                <span className="truncate font-medium">{opt.value}</span>
                {opt.meta && (
                  <span className="shrink-0 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {opt.meta}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
