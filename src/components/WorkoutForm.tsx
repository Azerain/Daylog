import React, { useId, useMemo, useState } from 'react';
import { Copy, History, Plus, Trash2 } from 'lucide-react';
import {
  CardioDraft,
  CardioWorkoutEntry,
  DistanceUnit,
  StrengthDraft,
  StrengthDraftSet,
  StrengthSet,
  StrengthWorkoutEntry,
  WeightUnit,
  WorkoutEntry,
} from '../types';
import { formatShortAxisDate } from '../utils/dates';
import {
  formatCleanNumber,
  formatWeight,
  fromCanonicalKg,
  fromCanonicalKm,
  toCanonicalKg,
  toCanonicalKm,
} from '../utils/units';
import { createId, normalizeKey, parseStrictInt, parseStrictNumber } from '../utils/validation';
import { AutocompleteInput, AutocompleteOption } from './AutocompleteInput';

export function createEmptyStrengthDraft(unit: WeightUnit): StrengthDraft {
  return {
    exercise: '',
    sets: [{ id: createId('dset'), reps: '', weight: '' }],
    note: '',
    unit,
  };
}

export function createEmptyCardioDraft(unit: DistanceUnit): CardioDraft {
  return {
    activity: '',
    durationMinutes: '',
    distance: '',
    note: '',
    unit,
  };
}

export function workoutToStrengthDraft(entry: StrengthWorkoutEntry, unit: WeightUnit): StrengthDraft {
  return {
    exercise: entry.exercise,
    sets: entry.sets.map((s) => ({
      id: s.id,
      reps: String(s.reps),
      weight: formatCleanNumber(fromCanonicalKg(s.weightKg, unit), 2),
    })),
    note: entry.note ?? '',
    unit,
  };
}

export function workoutToCardioDraft(entry: CardioWorkoutEntry, unit: DistanceUnit): CardioDraft {
  return {
    activity: entry.activity,
    durationMinutes: formatCleanNumber(entry.durationMinutes, 1),
    distance:
      entry.distanceKm !== null
        ? formatCleanNumber(fromCanonicalKm(entry.distanceKm, unit), 2)
        : '',
    note: entry.note ?? '',
    unit,
  };
}

export type WorkoutSubmitPayload =
  | {
      type: 'strength';
      exercise: string;
      sets: StrengthSet[];
      note: string;
    }
  | {
      type: 'cardio';
      activity: string;
      durationMinutes: number;
      distanceKm: number | null;
      note: string;
    };

interface WorkoutFormProps {
  workoutType: 'strength' | 'cardio';
  onChangeType?: (type: 'strength' | 'cardio') => void;
  lockType?: boolean;
  strengthDraft: StrengthDraft;
  onChangeStrengthDraft: (next: StrengthDraft) => void;
  cardioDraft: CardioDraft;
  onChangeCardioDraft: (next: CardioDraft) => void;
  allWorkouts: WorkoutEntry[];
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  mode: 'create' | 'edit';
  editingId?: string | null;
  onCancelEdit?: () => void;
  onSubmit: (payload: WorkoutSubmitPayload) => void;
}

interface SetError {
  reps?: string;
  weight?: string;
}

interface StrengthErrors {
  exercise?: string;
  sets?: Record<string, SetError>;
}

interface CardioErrors {
  activity?: string;
  durationMinutes?: string;
  distance?: string;
}

export function WorkoutForm({
  workoutType,
  onChangeType,
  lockType = false,
  strengthDraft,
  onChangeStrengthDraft,
  cardioDraft,
  onChangeCardioDraft,
  allWorkouts,
  weightUnit,
  distanceUnit,
  mode,
  editingId,
  onCancelEdit,
  onSubmit,
}: WorkoutFormProps) {
  const idPrefix = useId();
  const [strengthErrors, setStrengthErrors] = useState<StrengthErrors>({});
  const [cardioErrors, setCardioErrors] = useState<CardioErrors>({});

  // Autocomplete options for strength exercises
  const strengthOptions = useMemo<AutocompleteOption[]>(() => {
    const map = new Map<string, { label: string; count: number; latestDate: string }>();
    for (const wo of allWorkouts) {
      if (wo.type !== 'strength') continue;
      const k = normalizeKey(wo.exercise);
      const existing = map.get(k);
      if (!existing) {
        map.set(k, { label: wo.exercise, count: 1, latestDate: wo.date });
      } else {
        existing.count += 1;
        if (wo.date >= existing.latestDate) {
          existing.latestDate = wo.date;
          existing.label = wo.exercise;
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.latestDate.localeCompare(a.latestDate) || a.label.localeCompare(b.label))
      .map((item) => ({
        value: item.label,
        meta: `${item.count} ${item.count === 1 ? 'session' : 'sessions'}`,
      }));
  }, [allWorkouts]);

  // Autocomplete options for cardio activities
  const cardioOptions = useMemo<AutocompleteOption[]>(() => {
    const map = new Map<string, { label: string; count: number; latestDate: string }>();
    for (const wo of allWorkouts) {
      if (wo.type !== 'cardio') continue;
      const k = normalizeKey(wo.activity);
      const existing = map.get(k);
      if (!existing) {
        map.set(k, { label: wo.activity, count: 1, latestDate: wo.date });
      } else {
        existing.count += 1;
        if (wo.date >= existing.latestDate) {
          existing.latestDate = wo.date;
          existing.label = wo.activity;
        }
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.latestDate.localeCompare(a.latestDate) || a.label.localeCompare(b.label))
      .map((item) => ({
        value: item.label,
        meta: `${item.count} ${item.count === 1 ? 'log' : 'logs'}`,
      }));
  }, [allWorkouts]);

  // Most recent matching session preview for current strength exercise
  const lastStrengthSession = useMemo<StrengthWorkoutEntry | null>(() => {
    const key = normalizeKey(strengthDraft.exercise);
    if (!key) return null;
    const matches = allWorkouts
      .filter(
        (w): w is StrengthWorkoutEntry =>
          w.type === 'strength' &&
          w.id !== editingId &&
          normalizeKey(w.exercise) === key
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
    return matches[0] ?? null;
  }, [allWorkouts, strengthDraft.exercise, editingId]);

  const updateSetField = (setId: string, field: 'reps' | 'weight', val: string) => {
    onChangeStrengthDraft({
      ...strengthDraft,
      sets: strengthDraft.sets.map((s) => (s.id === setId ? { ...s, [field]: val } : s)),
    });
    if (strengthErrors.sets?.[setId]?.[field]) {
      setStrengthErrors((prev) => ({
        ...prev,
        sets: {
          ...prev.sets,
          [setId]: {
            ...prev.sets?.[setId],
            [field]: undefined,
          },
        },
      }));
    }
  };

  const addSet = () => {
    onChangeStrengthDraft({
      ...strengthDraft,
      sets: [...strengthDraft.sets, { id: createId('dset'), reps: '', weight: '' }],
    });
  };

  const repeatLastSet = () => {
    const last = strengthDraft.sets[strengthDraft.sets.length - 1];
    const next: StrengthDraftSet = last
      ? { id: createId('dset'), reps: last.reps, weight: last.weight }
      : { id: createId('dset'), reps: '', weight: '' };
    onChangeStrengthDraft({
      ...strengthDraft,
      sets: [...strengthDraft.sets, next],
    });
  };

  const copyPreviousSet = (idx: number) => {
    if (idx <= 0) return;
    const prev = strengthDraft.sets[idx - 1];
    const cur = strengthDraft.sets[idx];
    onChangeStrengthDraft({
      ...strengthDraft,
      sets: strengthDraft.sets.map((s) =>
        s.id === cur.id ? { ...s, reps: prev.reps, weight: prev.weight } : s
      ),
    });
    setStrengthErrors((old) => ({
      ...old,
      sets: {
        ...old.sets,
        [cur.id]: {},
      },
    }));
  };

  const removeSet = (setId: string) => {
    if (strengthDraft.sets.length <= 1) return;
    onChangeStrengthDraft({
      ...strengthDraft,
      sets: strengthDraft.sets.filter((s) => s.id !== setId),
    });
  };

  const applyLastSessionSets = () => {
    if (!lastStrengthSession) return;
    onChangeStrengthDraft({
      ...strengthDraft,
      unit: weightUnit,
      sets: lastStrengthSession.sets.map((s) => ({
        id: createId('dset'),
        reps: String(s.reps),
        weight: formatCleanNumber(fromCanonicalKg(s.weightKg, weightUnit), 2),
      })),
    });
    setStrengthErrors((prev) => ({ ...prev, sets: {} }));
  };

  const handleSubmitStrength = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: StrengthErrors = {};
    const cleanExercise = strengthDraft.exercise.trim();
    if (!cleanExercise) {
      errs.exercise = 'Enter an exercise name.';
    }

    const setErrs: Record<string, SetError> = {};
    const parsedSets: StrengthSet[] = [];
    let hasSetErr = false;

    for (const s of strengthDraft.sets) {
      const se: SetError = {};
      const reps = parseStrictInt(s.reps);
      if (reps === null || reps < 1) {
        se.reps = 'Enter whole reps (1+).';
        hasSetErr = true;
      }
      const weightVal = parseStrictNumber(s.weight);
      if (s.weight.trim() === '' || weightVal === null || weightVal < 0) {
        se.weight = 'Enter 0 or higher.';
        hasSetErr = true;
      }
      if (se.reps || se.weight) {
        setErrs[s.id] = se;
      } else {
        parsedSets.push({
          id: createId('set'),
          reps: reps!,
          weightKg: toCanonicalKg(weightVal!, strengthDraft.unit),
        });
      }
    }

    if (hasSetErr) {
      errs.sets = setErrs;
    }

    if (errs.exercise || hasSetErr) {
      setStrengthErrors(errs);
      return;
    }

    setStrengthErrors({});
    onSubmit({
      type: 'strength',
      exercise: cleanExercise,
      sets: parsedSets,
      note: strengthDraft.note.trim(),
    });
  };

  const handleSubmitCardio = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: CardioErrors = {};
    const cleanActivity = cardioDraft.activity.trim();
    if (!cleanActivity) {
      errs.activity = 'Enter a cardio activity name.';
    }

    const dur = parseStrictNumber(cardioDraft.durationMinutes);
    if (cardioDraft.durationMinutes.trim() === '' || dur === null || dur <= 0) {
      errs.durationMinutes = 'Enter a duration greater than 0.';
    }

    let distanceKm: number | null = null;
    if (cardioDraft.distance.trim() !== '') {
      const dist = parseStrictNumber(cardioDraft.distance);
      if (dist === null || dist < 0) {
        errs.distance = 'Distance must be 0 or higher.';
      } else {
        distanceKm = toCanonicalKm(dist, cardioDraft.unit);
      }
    }

    if (Object.keys(errs).length > 0) {
      setCardioErrors(errs);
      return;
    }

    setCardioErrors({});
    onSubmit({
      type: 'cardio',
      activity: cleanActivity,
      durationMinutes: dur!,
      distanceKm,
      note: cardioDraft.note.trim(),
    });
  };

  return (
    <div className="space-y-4">
      {mode === 'edit' && onCancelEdit && (
        <div
          className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
          style={{
            backgroundColor: 'var(--accent-soft)',
            borderColor: 'var(--border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
            Editing workout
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

      {!lockType && onChangeType && (
        <div
          role="group"
          aria-label="Workout type"
          className="grid grid-cols-2 gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
        >
          {(['strength', 'cardio'] as const).map((t) => {
            const active = workoutType === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeType(t)}
                className="min-h-[42px] rounded-lg text-sm font-semibold whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--surface)' : 'transparent',
                  color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {t === 'strength' ? 'Strength' : 'Cardio'}
              </button>
            );
          })}
        </div>
      )}

      {workoutType === 'strength' ? (
        <form onSubmit={handleSubmitStrength} noValidate className="space-y-4">
          <AutocompleteInput
            id={`${idPrefix}-exercise`}
            label="Exercise"
            required
            value={strengthDraft.exercise}
            onChange={(val) => {
              onChangeStrengthDraft({ ...strengthDraft, exercise: val });
              if (strengthErrors.exercise) {
                setStrengthErrors((prev) => ({ ...prev, exercise: undefined }));
              }
            }}
            options={strengthOptions}
            placeholder="e.g., Back Squat, Bench Press"
            error={strengthErrors.exercise}
          />

          {/* Smart recent session preview */}
          {lastStrengthSession && (
            <div
              className="rounded-xl border p-3"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    <History className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    Last session · {formatShortAxisDate(lastStrengthSession.date)}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed tabular-nums" style={{ color: 'var(--text)' }}>
                    {lastStrengthSession.sets
                      .map((s) => `${s.reps} × ${formatWeight(s.weightKg, weightUnit)}`)
                      .join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={applyLastSessionSets}
                  className="min-h-[38px] shrink-0 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface)]"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--accent-ink)',
                    backgroundColor: 'var(--surface)',
                  }}
                >
                  Use sets
                </button>
              </div>
            </div>
          )}

          {/* Sets list — carefully sized to avoid horizontal overflow at 360px */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                Sets ({strengthDraft.sets.length})
              </span>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Weight in {weightUnit} (0 for bodyweight)
              </span>
            </div>

            <div className="space-y-2.5">
              {strengthDraft.sets.map((set, idx) => {
                const err = strengthErrors.sets?.[set.id];
                return (
                  <div
                    key={set.id}
                    className="rounded-xl border p-3"
                    style={{
                      backgroundColor: 'var(--surface)',
                      borderColor: err?.reps || err?.weight ? 'var(--error-border)' : 'var(--border)',
                    }}
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        Set {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => copyPreviousSet(idx)}
                            aria-label={`Copy set ${idx} values to set ${idx + 1}`}
                            className="flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors hover:bg-[var(--surface-subtle)]"
                            style={{ color: 'var(--accent-ink)' }}
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            Copy prev
                          </button>
                        )}
                        {strengthDraft.sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSet(set.id)}
                            aria-label={`Remove set ${idx + 1}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-[var(--error-soft)]"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor={`${idPrefix}-reps-${set.id}`}
                          className="mb-1 block text-xs font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Reps
                        </label>
                        <input
                          id={`${idPrefix}-reps-${set.id}`}
                          type="number"
                          inputMode="numeric"
                          min="1"
                          step="1"
                          value={set.reps}
                          onChange={(e) => updateSetField(set.id, 'reps', e.target.value)}
                          placeholder="e.g., 8"
                          aria-invalid={Boolean(err?.reps)}
                          className="h-11 w-full rounded-xl border px-3 text-base tabular-nums transition-colors"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: err?.reps ? 'var(--error)' : 'var(--border-strong)',
                            color: 'var(--text)',
                          }}
                        />
                        {err?.reps && (
                          <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--error)' }}>
                            {err.reps}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor={`${idPrefix}-wt-${set.id}`}
                          className="mb-1 block text-xs font-medium"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          Weight ({weightUnit})
                        </label>
                        <input
                          id={`${idPrefix}-wt-${set.id}`}
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          value={set.weight}
                          onChange={(e) => updateSetField(set.id, 'weight', e.target.value)}
                          placeholder="e.g., 135"
                          aria-invalid={Boolean(err?.weight)}
                          className="h-11 w-full rounded-xl border px-3 text-base tabular-nums transition-colors"
                          style={{
                            backgroundColor: 'var(--surface)',
                            borderColor: err?.weight ? 'var(--error)' : 'var(--border-strong)',
                            color: 'var(--text)',
                          }}
                        />
                        {err?.weight && (
                          <p role="alert" className="mt-1 text-xs font-medium" style={{ color: 'var(--error)' }}>
                            {err.weight}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={addSet}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text)',
                  backgroundColor: 'var(--surface)',
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add set
              </button>
              <button
                type="button"
                onClick={repeatLastSet}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold whitespace-nowrap transition-colors hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent-ink)',
                }}
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Repeat last
              </button>
            </div>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-snote`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Note (optional)
            </label>
            <input
              id={`${idPrefix}-snote`}
              type="text"
              value={strengthDraft.note}
              onChange={(e) => onChangeStrengthDraft({ ...strengthDraft, note: e.target.value })}
              placeholder="Tempo, rest time, or how it felt"
              className="h-12 w-full rounded-xl border px-3.5 text-base transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>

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
              {mode === 'edit' ? 'Save changes' : 'Save strength workout'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSubmitCardio} noValidate className="space-y-4">
          <AutocompleteInput
            id={`${idPrefix}-activity`}
            label="Activity"
            required
            value={cardioDraft.activity}
            onChange={(val) => {
              onChangeCardioDraft({ ...cardioDraft, activity: val });
              if (cardioErrors.activity) {
                setCardioErrors((prev) => ({ ...prev, activity: undefined }));
              }
            }}
            options={cardioOptions}
            placeholder="e.g., Run, Cycling, Walk, Swim"
            error={cardioErrors.activity}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${idPrefix}-dur`} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
                Duration (minutes) *
              </label>
              <input
                id={`${idPrefix}-dur`}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={cardioDraft.durationMinutes}
                onChange={(e) => {
                  onChangeCardioDraft({ ...cardioDraft, durationMinutes: e.target.value });
                  if (cardioErrors.durationMinutes) {
                    setCardioErrors((prev) => ({ ...prev, durationMinutes: undefined }));
                  }
                }}
                placeholder="e.g., 30"
                aria-invalid={Boolean(cardioErrors.durationMinutes)}
                className="h-12 w-full rounded-xl border px-3.5 text-base tabular-nums transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: cardioErrors.durationMinutes ? 'var(--error)' : 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
              {cardioErrors.durationMinutes && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }}>
                  {cardioErrors.durationMinutes}
                </p>
              )}
            </div>

            <div>
              <label htmlFor={`${idPrefix}-dist`} className="mb-1.5 block text-sm font-medium" style={{ color: 'var(--text)' }}>
                Distance ({distanceUnit}, optional)
              </label>
              <input
                id={`${idPrefix}-dist`}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={cardioDraft.distance}
                onChange={(e) => {
                  onChangeCardioDraft({ ...cardioDraft, distance: e.target.value });
                  if (cardioErrors.distance) {
                    setCardioErrors((prev) => ({ ...prev, distance: undefined }));
                  }
                }}
                placeholder="Optional"
                aria-invalid={Boolean(cardioErrors.distance)}
                className="h-12 w-full rounded-xl border px-3.5 text-base tabular-nums transition-colors"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: cardioErrors.distance ? 'var(--error)' : 'var(--border-strong)',
                  color: 'var(--text)',
                }}
              />
              {cardioErrors.distance && (
                <p role="alert" className="mt-1.5 text-xs font-medium" style={{ color: 'var(--error)' }}>
                  {cardioErrors.distance}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-cnote`} className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
              Note (optional)
            </label>
            <input
              id={`${idPrefix}-cnote`}
              type="text"
              value={cardioDraft.note}
              onChange={(e) => onChangeCardioDraft({ ...cardioDraft, note: e.target.value })}
              placeholder="Pace, route, or effort level"
              className="h-12 w-full rounded-xl border px-3.5 text-base transition-colors"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            />
          </div>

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
              {mode === 'edit' ? 'Save changes' : 'Save cardio workout'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
