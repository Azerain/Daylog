import React, { useMemo } from 'react';
import { Copy, Dumbbell } from 'lucide-react';
import {
  CardioDraft,
  DistanceUnit,
  StrengthDraft,
  WeightUnit,
  WorkoutEntry,
} from '../types';
import { formatHeaderDate, formatShortAxisDate } from '../utils/dates';
import { formatDistance, formatDuration, formatWeight } from '../utils/units';
import { DateNavigator } from './DateNavigator';
import { WorkoutForm, WorkoutSubmitPayload } from './WorkoutForm';

interface WorkoutViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  workoutType: 'strength' | 'cardio';
  onChangeType: (t: 'strength' | 'cardio') => void;
  strengthDraft: StrengthDraft;
  onChangeStrengthDraft: (next: StrengthDraft) => void;
  cardioDraft: CardioDraft;
  onChangeCardioDraft: (next: CardioDraft) => void;
  workouts: WorkoutEntry[];
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  editingEntry: WorkoutEntry | null;
  onCancelEdit: () => void;
  onSubmitWorkout: (payload: WorkoutSubmitPayload) => void;
  onLoadTemplate: (entry: WorkoutEntry) => void;
}

export function WorkoutView({
  selectedDate,
  onSelectDate,
  workoutType,
  onChangeType,
  strengthDraft,
  onChangeStrengthDraft,
  cardioDraft,
  onChangeCardioDraft,
  workouts,
  weightUnit,
  distanceUnit,
  editingEntry,
  onCancelEdit,
  onSubmitWorkout,
  onLoadTemplate,
}: WorkoutViewProps) {
  const { primary, secondary } = formatHeaderDate(selectedDate);

  const recentWorkouts = useMemo(
    () =>
      [...workouts]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
        .slice(0, 10),
    [workouts]
  );

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
            Log workout for {primary}
          </h2>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {secondary}
          </span>
        </div>
        <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} compact />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        <section
          aria-label="Workout entry form"
          className="rounded-2xl border p-4 sm:p-5 lg:col-span-7"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <WorkoutForm
            workoutType={workoutType}
            onChangeType={onChangeType}
            lockType={Boolean(editingEntry)}
            strengthDraft={strengthDraft}
            onChangeStrengthDraft={onChangeStrengthDraft}
            cardioDraft={cardioDraft}
            onChangeCardioDraft={onChangeCardioDraft}
            allWorkouts={workouts}
            weightUnit={weightUnit}
            distanceUnit={distanceUnit}
            mode={editingEntry ? 'edit' : 'create'}
            editingId={editingEntry?.id ?? null}
            onCancelEdit={onCancelEdit}
            onSubmit={onSubmitWorkout}
          />
        </section>

        <section
          aria-label="Recent sessions"
          className="rounded-2xl border p-4 sm:p-5 lg:col-span-5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Recent sessions
            </h3>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Tap to reuse
            </span>
          </div>

          {recentWorkouts.length === 0 ? (
            <div className="py-8 text-center">
              <Dumbbell className="mx-auto h-6 w-6" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
              <p className="mt-2.5 text-sm font-medium" style={{ color: 'var(--text)' }}>
                No workouts recorded yet
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                Saved workouts appear here so you can repeat sets in one tap.
              </p>
            </div>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {recentWorkouts.map((wo) => {
                const title = wo.type === 'strength' ? wo.exercise : wo.activity;
                const detail =
                  wo.type === 'strength'
                    ? `${wo.sets.length} ${wo.sets.length === 1 ? 'set' : 'sets'} · Top ${formatWeight(
                        Math.max(...wo.sets.map((s) => s.weightKg)),
                        weightUnit
                      )}`
                    : `${formatDuration(wo.durationMinutes)}${
                        wo.distanceKm !== null ? ` · ${formatDistance(wo.distanceKm, distanceUnit)}` : ''
                      }`;

                return (
                  <li
                    key={wo.id}
                    className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                    style={{ borderColor: 'var(--border)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold" style={{ color: 'var(--text)' }}>
                        {title}
                      </p>
                      <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {formatShortAxisDate(wo.date)} · {detail}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLoadTemplate(wo)}
                      aria-label={`Load ${title} from ${formatShortAxisDate(wo.date)} into form`}
                      className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)]"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Load
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
