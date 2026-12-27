import React, { useMemo } from 'react';
import { Pencil, Plus, Trash2, Dumbbell, Utensils } from 'lucide-react';
import {
  DistanceUnit,
  FoodEntry,
  MealType,
  WeightUnit,
  WorkoutEntry,
} from '../types';
import {
  formatCalories,
  formatCleanNumber,
  formatDistance,
  formatDuration,
  formatMacros,
  formatWeight,
  getFoodEntryCalories,
  getFoodEntryMacro,
} from '../utils/units';
import { DateNavigator } from './DateNavigator';

export const MEAL_ORDER: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snack',
};

interface TodayViewProps {
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  foods: FoodEntry[];
  workouts: WorkoutEntry[];
  calorieGoal: number | null;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  onAddFood: (meal?: MealType) => void;
  onAddWorkout: () => void;
  onEditFood: (entry: FoodEntry) => void;
  onDeleteFood: (entry: FoodEntry) => void;
  onEditWorkout: (entry: WorkoutEntry) => void;
  onDeleteWorkout: (entry: WorkoutEntry) => void;
}

export function TodayView({
  selectedDate,
  onSelectDate,
  foods,
  workouts,
  calorieGoal,
  weightUnit,
  distanceUnit,
  onAddFood,
  onAddWorkout,
  onEditFood,
  onDeleteFood,
  onEditWorkout,
  onDeleteWorkout,
}: TodayViewProps) {
  const dayFoods = useMemo(
    () =>
      foods
        .filter((f) => f.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt),
    [foods, selectedDate]
  );

  const dayWorkouts = useMemo(
    () =>
      workouts
        .filter((w) => w.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt),
    [workouts, selectedDate]
  );

  const totals = useMemo(() => {
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;
    let hasProtein = false;
    let hasCarbs = false;
    let hasFat = false;

    for (const f of dayFoods) {
      calories += getFoodEntryCalories(f);
      const p = getFoodEntryMacro(f.baseProtein, f.servings);
      const c = getFoodEntryMacro(f.baseCarbs, f.servings);
      const ft = getFoodEntryMacro(f.baseFat, f.servings);
      if (p !== null) {
        protein += p;
        hasProtein = true;
      }
      if (c !== null) {
        carbs += c;
        hasCarbs = true;
      }
      if (ft !== null) {
        fat += ft;
        hasFat = true;
      }
    }

    return {
      calories,
      protein: hasProtein ? protein : null,
      carbs: hasCarbs ? carbs : null,
      fat: hasFat ? fat : null,
      hasEntries: dayFoods.length > 0,
    };
  }, [dayFoods]);

  const groupedFoods = useMemo(() => {
    const map: Record<MealType, FoodEntry[]> = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snack: [],
    };
    for (const f of dayFoods) {
      map[f.meal].push(f);
    }
    return map;
  }, [dayFoods]);

  const goalPct = calorieGoal && calorieGoal > 0 ? Math.min(100, (totals.calories / calorieGoal) * 100) : 0;
  const diffFromGoal = calorieGoal && calorieGoal > 0 ? Math.round(totals.calories - calorieGoal) : null;
  const isAboveGoal = diffFromGoal !== null && diffFromGoal > 0;

  return (
    <div className="space-y-5">
      <DateNavigator selectedDate={selectedDate} onSelectDate={onSelectDate} />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left column on desktop: Summary & Quick Actions */}
        <div className="space-y-4 lg:col-span-5 lg:sticky lg:top-6">
          <section
            aria-label="Daily nutrition summary"
            className="rounded-2xl border p-4 sm:p-5"
            style={{
              backgroundColor: 'var(--surface)',
              borderColor: 'var(--border)',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Calories logged
                </p>
                <p className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-4xl font-bold tracking-tight" style={{ color: 'var(--text)' }}>
                    {totals.hasEntries ? formatCalories(totals.calories) : '—'}
                  </span>
                  <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
                    {totals.hasEntries ? 'kcal' : 'No entries yet'}
                  </span>
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Protein
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: 'var(--accent-ink)' }}>
                  {totals.protein !== null ? `${formatMacros(totals.protein)} g` : '—'}
                </p>
              </div>
            </div>

            {calorieGoal !== null && calorieGoal > 0 && (
              <div className="mt-4">
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--goal-track)' }}
                  role="progressbar"
                  aria-label="Daily calorie goal progress"
                  aria-valuenow={Math.round(totals.calories)}
                  aria-valuemin={0}
                  aria-valuemax={calorieGoal}
                >
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${goalPct}%`,
                      backgroundColor: isAboveGoal
                        ? 'var(--goal-bar-complete)'
                        : 'var(--goal-bar)',
                    }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-xs tabular-nums">
                  <span style={{ color: 'var(--text-secondary)' }}>
                    {diffFromGoal !== null && diffFromGoal < 0 && `${formatCalories(Math.abs(diffFromGoal))} kcal left`}
                    {diffFromGoal === 0 && 'Goal reached'}
                    {diffFromGoal !== null && diffFromGoal > 0 && `${formatCalories(diffFromGoal)} kcal above goal`}
                  </span>
                  <span style={{ color: 'var(--text-muted)' }}>
                    Goal {formatCalories(calorieGoal)} kcal
                  </span>
                </div>
              </div>
            )}

            <div
              className="mt-4 grid grid-cols-3 gap-2 border-t pt-3.5 text-left"
              style={{ borderColor: 'var(--border)' }}
            >
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Carbs
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                  {totals.carbs !== null ? `${formatMacros(totals.carbs)} g` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Fat
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                  {totals.fat !== null ? `${formatMacros(totals.fat)} g` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Workouts
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                  {dayWorkouts.length}
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onAddFood()}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add food
            </button>
            <button
              type="button"
              onClick={onAddWorkout}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface-subtle)] active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--surface)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
              }}
            >
              <Dumbbell className="h-4 w-4" aria-hidden="true" />
              Log workout
            </button>
          </div>
        </div>

        {/* Right column on desktop: Meals & Workouts */}
        <div className="space-y-5 lg:col-span-7">
          <section aria-label="Meals">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Meals
              </h2>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {dayFoods.length} {dayFoods.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {dayFoods.length === 0 ? (
              <div
                className="flex flex-col items-center rounded-2xl border px-4 py-8 text-center"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <Utensils className="h-6 w-6" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                <p className="mt-2.5 text-sm font-medium" style={{ color: 'var(--text)' }}>
                  No meals logged for this day
                </p>
                <p className="mt-1 max-w-[280px] text-sm" style={{ color: 'var(--text-muted)' }}>
                  Add an entry when you are ready. Unlogged days stay blank on your history chart.
                </p>
                <button
                  type="button"
                  onClick={() => onAddFood()}
                  className="mt-4 flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors hover:bg-[var(--accent-soft)]"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add first meal
                </button>
              </div>
            ) : (
              <div
                className="divide-y rounded-2xl border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                {MEAL_ORDER.map((meal) => {
                  const items = groupedFoods[meal];
                  if (items.length === 0) return null;
                  const mealCals = items.reduce((sum, item) => sum + getFoodEntryCalories(item), 0);

                  return (
                    <div key={meal} className="p-3.5 sm:p-4" style={{ borderColor: 'var(--border)' }}>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <div className="flex items-baseline gap-2">
                          <h3 className="text-sm font-semibold" style={{ color: 'var(--text)' }}>
                            {MEAL_LABELS[meal]}
                          </h3>
                          <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            {formatCalories(mealCals)} kcal
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onAddFood(meal)}
                          aria-label={`Add item to ${MEAL_LABELS[meal]}`}
                          className="flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold transition-colors hover:bg-[var(--surface-subtle)]"
                          style={{ color: 'var(--accent-ink)' }}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Add
                        </button>
                      </div>

                      <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
                        {items.map((item) => {
                          const totalCals = getFoodEntryCalories(item);
                          const p = getFoodEntryMacro(item.baseProtein, item.servings);
                          const c = getFoodEntryMacro(item.baseCarbs, item.servings);
                          const ft = getFoodEntryMacro(item.baseFat, item.servings);

                          const metaParts: string[] = [];
                          if (item.servings !== 1) {
                            metaParts.push(`${formatCleanNumber(item.servings, 2)}×`);
                          }
                          if (p !== null) metaParts.push(`${formatMacros(p)}g P`);
                          if (c !== null) metaParts.push(`${formatMacros(c)}g C`);
                          if (ft !== null) metaParts.push(`${formatMacros(ft)}g F`);

                          return (
                            <li
                              key={item.id}
                              className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                              style={{ borderColor: 'var(--border)' }}
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium" style={{ color: 'var(--text)' }}>
                                  {item.name}
                                </p>
                                <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                  <span>{formatCalories(totalCals)} kcal</span>
                                  {metaParts.map((part) => (
                                    <span key={part}> · {part}</span>
                                  ))}
                                </p>
                                {item.note && (
                                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                                    {item.note}
                                  </p>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center">
                                <button
                                  type="button"
                                  onClick={() => onEditFood(item)}
                                  aria-label={`Edit ${item.name}`}
                                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-subtle)]"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  <Pencil className="h-4 w-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteFood(item)}
                                  aria-label={`Delete ${item.name}`}
                                  className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[var(--error-soft)]"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section aria-label="Workouts">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Workouts
              </h2>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                {dayWorkouts.length} {dayWorkouts.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>

            {dayWorkouts.length === 0 ? (
              <div
                className="flex flex-col items-center rounded-2xl border px-4 py-7 text-center"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                <Dumbbell className="h-6 w-6" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                <p className="mt-2.5 text-sm font-medium" style={{ color: 'var(--text)' }}>
                  No workouts logged for this day
                </p>
                <button
                  type="button"
                  onClick={onAddWorkout}
                  className="mt-3 flex min-h-[44px] items-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-colors hover:bg-[var(--accent-soft)]"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Log workout
                </button>
              </div>
            ) : (
              <ul
                className="divide-y rounded-2xl border"
                style={{
                  backgroundColor: 'var(--surface)',
                  borderColor: 'var(--border)',
                }}
              >
                {dayWorkouts.map((wo) => {
                  const title = wo.type === 'strength' ? wo.exercise : wo.activity;
                  const summary =
                    wo.type === 'strength'
                      ? (() => {
                          const heaviest = Math.max(...wo.sets.map((s) => s.weightKg));
                          return `Strength · ${wo.sets.length} ${wo.sets.length === 1 ? 'set' : 'sets'} · Top ${formatWeight(heaviest, weightUnit)}`;
                        })()
                      : `Cardio · ${formatDuration(wo.durationMinutes)}${
                          wo.distanceKm !== null ? ` · ${formatDistance(wo.distanceKm, distanceUnit)}` : ''
                        }`;

                  return (
                    <li
                      key={wo.id}
                      className="flex items-start justify-between gap-2 p-3.5 sm:p-4"
                      style={{ borderColor: 'var(--border)' }}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold" style={{ color: 'var(--text)' }}>
                          {title}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                          {summary}
                        </p>
                        {wo.type === 'strength' && (
                          <p className="mt-1.5 text-xs leading-relaxed tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                            {wo.sets
                              .map((s) => `${s.reps} × ${formatWeight(s.weightKg, weightUnit)}`)
                              .join('  ·  ')}
                          </p>
                        )}
                        {wo.note && (
                          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            {wo.note}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => onEditWorkout(wo)}
                          aria-label={`Edit ${title}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[var(--surface-subtle)]"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWorkout(wo)}
                          aria-label={`Delete ${title}`}
                          className="flex h-11 w-11 items-center justify-center rounded-xl transition-colors hover:bg-[var(--error-soft)]"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
