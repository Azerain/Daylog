import React, { useId, useState } from 'react';
import { Minus, Plus, Star } from 'lucide-react';
import { FoodDraft, FoodEntry, MealType } from '../types';
import { formatCalories, formatCleanNumber, formatMacros } from '../utils/units';
import { parseStrictNumber } from '../utils/validation';
import { MEAL_LABELS, MEAL_ORDER } from './TodayView';

export function createEmptyFoodDraft(defaultMeal: MealType = 'breakfast'): FoodDraft {
  return {
    name: '',
    meal: defaultMeal,
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    servings: 1,
    note: '',
    saveFavorite: false,
  };
}

export function foodEntryToDraft(entry: FoodEntry): FoodDraft {
  return {
    name: entry.name,
    meal: entry.meal,
    calories: String(formatCleanNumber(entry.baseCalories, 2)),
    protein: entry.baseProtein !== null ? String(formatCleanNumber(entry.baseProtein, 1)) : '',
    carbs: entry.baseCarbs !== null ? String(formatCleanNumber(entry.baseCarbs, 1)) : '',
    fat: entry.baseFat !== null ? String(formatCleanNumber(entry.baseFat, 1)) : '',
    servings: entry.servings,
    note: entry.note ?? '',
    saveFavorite: false,
  };
}

export interface FoodSubmitPayload {
  name: string;
  meal: MealType;
  baseCalories: number;
  baseProtein: number | null;
  baseCarbs: number | null;
  baseFat: number | null;
  servings: number;
  note: string;
  saveFavorite: boolean;
}

interface FoodFormProps {
  draft: FoodDraft;
  onChange: (next: FoodDraft) => void;
  onSubmit: (payload: FoodSubmitPayload) => void;
  mode: 'create' | 'edit';
  onCancelEdit?: () => void;
  submitLabel?: string;
}

interface FormErrors {
  name?: string;
  calories?: string;
  protein?: string;
  carbs?: string;
  fat?: string;
  servings?: string;
}

export function FoodForm({
  draft,
  onChange,
  onSubmit,
  mode,
  onCancelEdit,
  submitLabel,
}: FoodFormProps) {
  const idPrefix = useId();
  const [errors, setErrors] = useState<FormErrors>({});

  const parsedCal = parseStrictNumber(draft.calories);
  const parsedP = parseStrictNumber(draft.protein);
  const parsedC = parseStrictNumber(draft.carbs);
  const parsedF = parseStrictNumber(draft.fat);

  const validMultiplier = Number.isFinite(draft.servings) && draft.servings > 0 ? draft.servings : 1;
  const liveTotalCalories = parsedCal !== null && parsedCal >= 0 ? parsedCal * validMultiplier : null;
  const liveTotalProtein = parsedP !== null && parsedP >= 0 ? parsedP * validMultiplier : null;
  const liveTotalCarbs = parsedC !== null && parsedC >= 0 ? parsedC * validMultiplier : null;
  const liveTotalFat = parsedF !== null && parsedF >= 0 ? parsedF * validMultiplier : null;

  const updateField = <K extends keyof FoodDraft>(key: K, value: FoodDraft[K]) => {
    onChange({ ...draft, [key]: value });
    if (key in errors) {
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const stepServings = (delta: number) => {
    const next = Math.max(0.5, Math.round((draft.servings + delta) * 4) / 4);
    updateField('servings', next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: FormErrors = {};

    const cleanName = draft.name.trim();
    if (!cleanName) {
      nextErrors.name = 'Enter a food or meal name.';
    }

    const cal = parseStrictNumber(draft.calories);
    if (draft.calories.trim() === '' || cal === null || cal < 0) {
      nextErrors.calories = 'Enter 0 or a positive number for calories.';
    }

    const checkOptionalMacro = (raw: string, field: 'protein' | 'carbs' | 'fat', label: string) => {
      if (raw.trim() === '') return null;
      const num = parseStrictNumber(raw);
      if (num === null || num < 0) {
        nextErrors[field] = `${label} must be 0 or greater.`;
        return null;
      }
      return num;
    };

    const p = checkOptionalMacro(draft.protein, 'protein', 'Protein');
    const c = checkOptionalMacro(draft.carbs, 'carbs', 'Carbs');
    const f = checkOptionalMacro(draft.fat, 'fat', 'Fat');

    if (!Number.isFinite(draft.servings) || draft.servings <= 0) {
      nextErrors.servings = 'Servings must be greater than 0.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmit({
      name: cleanName,
      meal: draft.meal,
      baseCalories: cal!,
      baseProtein: p,
      baseCarbs: c,
      baseFat: f,
      servings: draft.servings,
      note: draft.note.trim(),
      saveFavorite: draft.saveFavorite,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {mode === 'edit' && onCancelEdit && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
            Editing entry
          </p>
          <button
            type="button"
            onClick={onCancelEdit}
            className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold underline-offset-4 hover:underline"
            style={{ color: 'var(--accent-ink)' }}
          >
            Cancel edit
          </button>
        </div>
      )}

      {/* Meal type segmented control */}
      <div>
        <span className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
          Meal
        </span>
        <div
          role="group"
          aria-label="Meal category"
          className="grid grid-cols-4 gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
        >
          {MEAL_ORDER.map((meal) => {
            const active = draft.meal === meal;
            return (
              <button
                key={meal}
                type="button"
                aria-pressed={active}
                onClick={() => updateField('meal', meal)}
                className="min-h-[40px] rounded-lg px-1 text-xs font-semibold whitespace-nowrap transition-colors sm:text-sm"
                style={{
                  backgroundColor: active ? 'var(--surface)' : 'transparent',
                  color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {MEAL_LABELS[meal]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Name */}
      <div>
        <label htmlFor={`${idPrefix}-name`} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
          Food name *
        </label>
        <input
          id={`${idPrefix}-name`}
          type="text"
          value={draft.name}
          onChange={(e) => updateField('name', e.target.value)}
          placeholder="e.g., Greek yogurt with berries"
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? `${idPrefix}-name-err` : undefined}
          className="h-12 w-full rounded-xl border px-3.5 text-base transition-colors"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: errors.name ? 'var(--error)' : 'var(--border-strong)',
            color: 'var(--text)',
          }}
        />
        {errors.name && (
          <p id={`${idPrefix}-name-err`} role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }}>
            {errors.name}
          </p>
        )}
      </div>

      {/* Calories & Servings */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idPrefix}-cal`} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
            Calories per serving (kcal) *
          </label>
          <input
            id={`${idPrefix}-cal`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft.calories}
            onChange={(e) => updateField('calories', e.target.value)}
            placeholder="0"
            aria-invalid={Boolean(errors.calories)}
            aria-describedby={errors.calories ? `${idPrefix}-cal-err` : undefined}
            className="h-12 w-full rounded-xl border px-3.5 text-base tabular-nums transition-colors"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: errors.calories ? 'var(--error)' : 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
          {errors.calories && (
            <p id={`${idPrefix}-cal-err`} role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }}>
              {errors.calories}
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${idPrefix}-servings`} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
            Servings
          </label>
          <div
            className="flex h-12 items-center rounded-xl border"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: errors.servings ? 'var(--error)' : 'var(--border-strong)',
            }}
          >
            <button
              type="button"
              onClick={() => stepServings(-0.5)}
              aria-label="Decrease servings by 0.5"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-l-xl transition-colors hover:bg-[var(--surface-subtle)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Minus className="h-4 w-4" aria-hidden="true" />
            </button>
            <input
              id={`${idPrefix}-servings`}
              type="number"
              inputMode="decimal"
              min="0.25"
              step="0.25"
              value={Number.isFinite(draft.servings) ? draft.servings : ''}
              onChange={(e) => {
                const n = parseStrictNumber(e.target.value);
                updateField('servings', n !== null ? n : 0);
              }}
              aria-label="Servings multiplier"
              className="h-full min-w-0 flex-1 bg-transparent text-center text-base font-semibold tabular-nums"
              style={{ color: 'var(--text)' }}
            />
            <button
              type="button"
              onClick={() => stepServings(0.5)}
              aria-label="Increase servings by 0.5"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-r-xl transition-colors hover:bg-[var(--surface-subtle)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {errors.servings && (
            <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }}>
              {errors.servings}
            </p>
          )}
        </div>
      </div>

      {/* Optional Macros */}
      <div className="grid grid-cols-3 gap-2.5">
        <div>
          <label htmlFor={`${idPrefix}-p`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Protein (g)
          </label>
          <input
            id={`${idPrefix}-p`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft.protein}
            onChange={(e) => updateField('protein', e.target.value)}
            placeholder="Optional"
            aria-invalid={Boolean(errors.protein)}
            className="h-12 w-full rounded-xl border px-3 text-base tabular-nums transition-colors"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: errors.protein ? 'var(--error)' : 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
          {errors.protein && (
            <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--error)' }}>
              {errors.protein}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${idPrefix}-c`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Carbs (g)
          </label>
          <input
            id={`${idPrefix}-c`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft.carbs}
            onChange={(e) => updateField('carbs', e.target.value)}
            placeholder="Optional"
            aria-invalid={Boolean(errors.carbs)}
            className="h-12 w-full rounded-xl border px-3 text-base tabular-nums transition-colors"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: errors.carbs ? 'var(--error)' : 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
          {errors.carbs && (
            <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--error)' }}>
              {errors.carbs}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${idPrefix}-f`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
            Fat (g)
          </label>
          <input
            id={`${idPrefix}-f`}
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={draft.fat}
            onChange={(e) => updateField('fat', e.target.value)}
            placeholder="Optional"
            aria-invalid={Boolean(errors.fat)}
            className="h-12 w-full rounded-xl border px-3 text-base tabular-nums transition-colors"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: errors.fat ? 'var(--error)' : 'var(--border-strong)',
              color: 'var(--text)',
            }}
          />
          {errors.fat && (
            <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--error)' }}>
              {errors.fat}
            </p>
          )}
        </div>
      </div>

      {/* Note */}
      <div>
        <label htmlFor={`${idPrefix}-note`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
          Note (optional)
        </label>
        <input
          id={`${idPrefix}-note`}
          type="text"
          value={draft.note}
          onChange={(e) => updateField('note', e.target.value)}
          placeholder="Portion detail or brand"
          className="h-12 w-full rounded-xl border px-3.5 text-base transition-colors"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text)',
          }}
        />
      </div>

      {/* Live calculated total preview */}
      {liveTotalCalories !== null && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm tabular-nums"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>
            Total ({formatCleanNumber(validMultiplier, 2)}×)
          </span>
          <span className="font-semibold" style={{ color: 'var(--text)' }}>
            {formatCalories(liveTotalCalories)} kcal
            {liveTotalProtein !== null && ` · ${formatMacros(liveTotalProtein)}g P`}
            {liveTotalCarbs !== null && ` · ${formatMacros(liveTotalCarbs)}g C`}
            {liveTotalFat !== null && ` · ${formatMacros(liveTotalFat)}g F`}
          </span>
        </div>
      )}

      {/* Save to favorites */}
      {mode === 'create' && (
        <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm" style={{ color: 'var(--text)' }}>
          <input
            type="checkbox"
            checked={draft.saveFavorite}
            onChange={(e) => updateField('saveFavorite', e.target.checked)}
            className="h-5 w-5 rounded accent-[var(--accent)]"
          />
          <Star className="h-4 w-4 shrink-0" style={{ color: 'var(--accent-ink)' }} aria-hidden="true" />
          <span>Save to favorites for quick logging</span>
        </label>
      )}

      <div className="flex gap-2.5 pt-1">
        {mode === 'edit' && onCancelEdit && (
          <button
            type="button"
            onClick={onCancelEdit}
            className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text)',
            }}
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          className="flex min-h-[48px] flex-[2] items-center justify-center rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.99]"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-text)',
          }}
        >
          {submitLabel ?? (mode === 'edit' ? 'Save changes' : 'Add food')}
        </button>
      </div>
    </form>
  );
}
