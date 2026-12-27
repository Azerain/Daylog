import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BarChart3, TrendingUp } from 'lucide-react';
import {
  DistanceUnit,
  FoodEntry,
  StrengthWorkoutEntry,
  WeightUnit,
  WorkoutEntry,
} from '../types';
import {
  formatDayNumber,
  formatReadableDate,
  formatShortAxisDate,
  formatWeekdayInitial,
  getDateRangeKeys,
  getTodayKey,
} from '../utils/dates';
import {
  formatCalories,
  formatCleanNumber,
  formatDistance,
  formatDuration,
  formatMacros,
  formatWeight,
  fromCanonicalKg,
  getFoodEntryCalories,
  getFoodEntryMacro,
} from '../utils/units';
import { normalizeKey } from '../utils/validation';

interface HistoryViewProps {
  foods: FoodEntry[];
  workouts: WorkoutEntry[];
  calorieGoal: number | null;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  onOpenDate: (dateKey: string) => void;
  onLoadSampleData?: () => void;
}

interface DaySummary {
  date: string;
  foodCount: number;
  /** null means unlogged day; 0 means explicitly logged 0 kcal */
  calories: number | null;
  protein: number | null;
  workouts: WorkoutEntry[];
}

interface ProgressionPoint {
  date: string;
  heaviestKg: number;
  bestSetReps: number;
  bestSetWeightKg: number;
  totalSets: number;
  volumeKg: number;
}

export function HistoryView({
  foods,
  workouts,
  calorieGoal,
  weightUnit,
  distanceUnit,
  onOpenDate,
  onLoadSampleData,
}: HistoryViewProps) {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const todayKey = getTodayKey();

  const dateKeys = useMemo(() => getDateRangeKeys(todayKey, rangeDays), [todayKey, rangeDays]);

  const daySummaries = useMemo<DaySummary[]>(() => {
    const foodByDate = new Map<string, FoodEntry[]>();
    for (const f of foods) {
      const list = foodByDate.get(f.date) ?? [];
      list.push(f);
      foodByDate.set(f.date, list);
    }

    const workoutByDate = new Map<string, WorkoutEntry[]>();
    for (const w of workouts) {
      const list = workoutByDate.get(w.date) ?? [];
      list.push(w);
      workoutByDate.set(w.date, list);
    }

    return dateKeys.map((date) => {
      const df = foodByDate.get(date) ?? [];
      const dw = workoutByDate.get(date) ?? [];
      if (df.length === 0) {
        return { date, foodCount: 0, calories: null, protein: null, workouts: dw };
      }
      let calSum = 0;
      let pSum = 0;
      let hasP = false;
      for (const f of df) {
        calSum += getFoodEntryCalories(f);
        const p = getFoodEntryMacro(f.baseProtein, f.servings);
        if (p !== null) {
          pSum += p;
          hasP = true;
        }
      }
      return {
        date,
        foodCount: df.length,
        calories: calSum,
        protein: hasP ? pSum : null,
        workouts: dw,
      };
    });
  }, [dateKeys, foods, workouts]);

  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayKey);

  useEffect(() => {
    if (!dateKeys.includes(selectedDayKey)) {
      setSelectedDayKey(todayKey);
    }
  }, [dateKeys, selectedDayKey, todayKey]);

  const selectedDay = useMemo(
    () => daySummaries.find((d) => d.date === selectedDayKey) ?? daySummaries[daySummaries.length - 1],
    [daySummaries, selectedDayKey]
  );

  // Summary metrics across active window
  const windowStats = useMemo(() => {
    const logged = daySummaries.filter((d) => d.calories !== null);
    const avgCalories =
      logged.length > 0
        ? logged.reduce((sum, d) => sum + (d.calories ?? 0), 0) / logged.length
        : null;
    const workoutDays = daySummaries.filter((d) => d.workouts.length > 0).length;
    return {
      loggedDays: logged.length,
      avgCalories,
      workoutDays,
    };
  }, [daySummaries]);

  // Calorie bar chart geometry (SVG viewBox)
  const barChart = useMemo(() => {
    const W = 360;
    const H = 198;
    const padL = 38;
    const padR = 10;
    const padT = 16;
    const padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    const maxLogged = daySummaries.reduce((m, d) => Math.max(m, d.calories ?? 0), 0);
    const rawMax = Math.max(maxLogged, calorieGoal ?? 0, 500);
    // Round up cleanly to nearest 250/500 kcal step
    const step = rawMax <= 1200 ? 250 : 500;
    const maxY = Math.ceil((rawMax * 1.1) / step) * step;

    const yFor = (val: number) => baseY - (val / maxY) * plotH;
    const slotW = plotW / daySummaries.length;
    const barW = rangeDays === 7 ? Math.min(28, slotW * 0.6) : Math.max(4, slotW * 0.68);

    const gridValues = [0, maxY * 0.5, maxY];

    return { W, H, padL, padR, padT, padB, plotW, plotH, baseY, maxY, yFor, slotW, barW, gridValues };
  }, [daySummaries, calorieGoal, rangeDays]);

  // Strength exercises list for progression dropdown
  const strengthExercises = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const w of workouts) {
      if (w.type !== 'strength') continue;
      const key = normalizeKey(w.exercise);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { key, label: w.exercise, count: 1 });
      } else {
        existing.count += 1;
        existing.label = w.exercise;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [workouts]);

  const [selectedExerciseKey, setSelectedExerciseKey] = useState<string>('');

  useEffect(() => {
    if (strengthExercises.length === 0) {
      setSelectedExerciseKey('');
    } else if (!strengthExercises.some((ex) => ex.key === selectedExerciseKey)) {
      setSelectedExerciseKey(strengthExercises[0].key);
    }
  }, [strengthExercises, selectedExerciseKey]);

  const progressionPoints = useMemo<ProgressionPoint[]>(() => {
    if (!selectedExerciseKey) return [];
    const byDate = new Map<string, StrengthWorkoutEntry[]>();
    for (const w of workouts) {
      if (w.type !== 'strength') continue;
      if (normalizeKey(w.exercise) !== selectedExerciseKey) continue;
      const arr = byDate.get(w.date) ?? [];
      arr.push(w);
      byDate.set(w.date, arr);
    }

    const dates = Array.from(byDate.keys()).sort((a, b) => a.localeCompare(b));
    return dates.map((date) => {
      const entries = byDate.get(date)!;
      let heaviestKg = -1;
      let bestSetReps = 0;
      let bestSetWeightKg = 0;
      let totalSets = 0;
      let volumeKg = 0;

      for (const entry of entries) {
        for (const s of entry.sets) {
          totalSets += 1;
          volumeKg += s.reps * s.weightKg;
          if (
            s.weightKg > heaviestKg ||
            (s.weightKg === heaviestKg && s.reps > bestSetReps)
          ) {
            heaviestKg = s.weightKg;
            bestSetWeightKg = s.weightKg;
            bestSetReps = s.reps;
          }
        }
      }

      return {
        date,
        heaviestKg: Math.max(0, heaviestKg),
        bestSetReps,
        bestSetWeightKg,
        totalSets,
        volumeKg,
      };
    });
  }, [workouts, selectedExerciseKey]);

  const [selectedPointIndex, setSelectedPointIndex] = useState<number>(-1);

  useEffect(() => {
    setSelectedPointIndex(progressionPoints.length > 0 ? progressionPoints.length - 1 : -1);
  }, [selectedExerciseKey, progressionPoints.length]);

  const activePoint =
    selectedPointIndex >= 0 && selectedPointIndex < progressionPoints.length
      ? progressionPoints[selectedPointIndex]
      : progressionPoints[progressionPoints.length - 1] ?? null;

  // Line chart geometry
  const lineChart = useMemo(() => {
    const W = 360;
    const H = 190;
    const padL = 42;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = padT + plotH;

    const values = progressionPoints.map((p) => fromCanonicalKg(p.heaviestKg, weightUnit));
    const minRaw = values.length > 0 ? Math.min(...values) : 0;
    const maxRaw = values.length > 0 ? Math.max(...values) : 100;
    const span = maxRaw - minRaw;
    const pad = span === 0 ? Math.max(10, maxRaw * 0.15) : span * 0.2;
    const minY = Math.max(0, Math.floor((minRaw - pad) / 5) * 5);
    const maxY = Math.ceil((maxRaw + pad) / 5) * 5;
    const safeSpan = Math.max(1, maxY - minY);

    const xFor = (i: number) =>
      progressionPoints.length === 1
        ? padL + plotW / 2
        : padL + (i / (progressionPoints.length - 1)) * plotW;

    const yFor = (val: number) => baseY - ((val - minY) / safeSpan) * plotH;

    const coords = progressionPoints.map((p, i) => ({
      x: xFor(i),
      y: yFor(fromCanonicalKg(p.heaviestKg, weightUnit)),
      val: fromCanonicalKg(p.heaviestKg, weightUnit),
      point: p,
    }));

    const pathD =
      coords.length > 1
        ? coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ')
        : '';

    const gridValues = [minY, (minY + maxY) / 2, maxY];

    return { W, H, padL, padR, padT, padB, plotW, plotH, baseY, minY, maxY, coords, pathD, gridValues };
  }, [progressionPoints, weightUnit]);

  const isEmptyOverall = foods.length === 0 && workouts.length === 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold" style={{ color: 'var(--text)' }}>
            History
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Tap any day or data point to inspect details.
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart timeframe"
          className="grid grid-cols-2 gap-1 rounded-xl p-1"
          style={{ backgroundColor: 'var(--surface-subtle)' }}
        >
          {([7, 30] as const).map((days) => {
            const active = rangeDays === days;
            return (
              <button
                key={days}
                type="button"
                aria-pressed={active}
                onClick={() => setRangeDays(days)}
                className="min-h-[40px] rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: active ? 'var(--surface)' : 'transparent',
                  color: active ? 'var(--accent-ink)' : 'var(--text-secondary)',
                  boxShadow: active ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {days} days
              </button>
            );
          })}
        </div>
      </div>

      {/* Window metrics */}
      <div className="grid grid-cols-3 gap-2.5">
        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Avg kcal
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl" style={{ color: 'var(--text)' }}>
            {windowStats.avgCalories !== null ? formatCalories(windowStats.avgCalories) : '—'}
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            logged days
          </p>
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Days logged
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl" style={{ color: 'var(--text)' }}>
            {windowStats.loggedDays}
            <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>
              /{rangeDays}
            </span>
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            food logs
          </p>
        </div>

        <div
          className="rounded-2xl border p-3.5"
          style={{ backgroundColor: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Workout days
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums sm:text-xl" style={{ color: 'var(--accent-ink)' }}>
            {windowStats.workoutDays}
          </p>
          <p className="mt-0.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            past {rangeDays}d
          </p>
        </div>
      </div>

      {isEmptyOverall && onLoadSampleData && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
          }}
        >
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
              Your history is empty
            </p>
            <p className="mt-0.5 text-sm" style={{ color: 'var(--text-muted)' }}>
              Start logging on Today, or preview charts with sample entries.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSampleData}
            className="flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent-ink)',
            }}
          >
            Load sample data
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        {/* Calorie Bar Chart */}
        <section
          aria-label={`Calorie history for the past ${rangeDays} days`}
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" style={{ color: 'var(--accent-ink)' }} aria-hidden="true" />
              <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
                Calories & workouts
              </h3>
            </div>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Blank = unlogged
            </span>
          </div>

          <div className="w-full">
            <svg
              viewBox={`0 0 ${barChart.W} ${barChart.H}`}
              className="h-auto w-full select-none overflow-visible"
              role="img"
              aria-label={`Bar chart of daily calories over the past ${rangeDays} days with workout day markers`}
            >
              {/* Horizontal gridlines */}
              {barChart.gridValues.map((val) => {
                const y = barChart.yFor(val);
                return (
                  <g key={val}>
                    <line
                      x1={barChart.padL}
                      x2={barChart.W - barChart.padR}
                      y1={y}
                      y2={y}
                      stroke="var(--chart-grid)"
                      strokeWidth="1"
                      strokeDasharray={val === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={barChart.padL - 6}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="9.5"
                      fill="var(--text-muted)"
                      className="tabular-nums"
                    >
                      {val === 0 ? '0' : val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}k` : Math.round(val)}
                    </text>
                  </g>
                );
              })}

              {/* Optional calorie goal line */}
              {calorieGoal !== null && calorieGoal > 0 && calorieGoal <= barChart.maxY && (
                <g>
                  <line
                    x1={barChart.padL}
                    x2={barChart.W - barChart.padR}
                    y1={barChart.yFor(calorieGoal)}
                    y2={barChart.yFor(calorieGoal)}
                    stroke="var(--goal-bar-complete)"
                    strokeWidth="1.25"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={barChart.W - barChart.padR}
                    y={barChart.yFor(calorieGoal) - 4}
                    textAnchor="end"
                    fontSize="8.5"
                    fontWeight="600"
                    fill="var(--text-secondary)"
                    className="tabular-nums"
                  >
                    Goal {formatCalories(calorieGoal)}
                  </text>
                </g>
              )}

              {/* Day bars & interactive hit slots */}
              {daySummaries.map((day, idx) => {
                const slotX = barChart.padL + idx * barChart.slotW;
                const centerX = slotX + barChart.slotW / 2;
                const isSelected = day.date === selectedDay?.date;
                const hasWorkouts = day.workouts.length > 0;
                const isExplicitZero = day.calories !== null && day.calories === 0;
                const isPositive = day.calories !== null && day.calories > 0;
                const isOverGoal =
                  calorieGoal !== null && day.calories !== null && day.calories > calorieGoal;

                const barH = isPositive
                  ? Math.max(4, barChart.baseY - barChart.yFor(day.calories!))
                  : isExplicitZero
                  ? 4
                  : 0;
                const barY = barChart.baseY - barH;

                const showXLabel =
                  rangeDays === 7 || idx === 0 || idx === 14 || idx === 29 || (idx + 1) % 7 === 0;

                return (
                  <g
                    key={day.date}
                    role="button"
                    tabIndex={0}
                    aria-label={`${formatReadableDate(day.date)}: ${
                      day.calories === null
                        ? 'no food logged'
                        : `${formatCalories(day.calories)} kcal`
                    }${hasWorkouts ? `, ${day.workouts.length} workout` : ''}`}
                    onClick={() => setSelectedDayKey(day.date)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedDayKey(day.date);
                      } else if (e.key === 'ArrowLeft' && idx > 0) {
                        e.preventDefault();
                        setSelectedDayKey(daySummaries[idx - 1].date);
                      } else if (e.key === 'ArrowRight' && idx < daySummaries.length - 1) {
                        e.preventDefault();
                        setSelectedDayKey(daySummaries[idx + 1].date);
                      }
                    }}
                    style={{ cursor: 'pointer', outline: 'none' }}
                  >
                    {/* Active highlight column */}
                    {isSelected && (
                      <rect
                        x={slotX + 1}
                        y={barChart.padT}
                        width={Math.max(2, barChart.slotW - 2)}
                        height={barChart.plotH}
                        rx="4"
                        fill="var(--accent-soft)"
                        opacity="0.7"
                      />
                    )}

                    {/* Invisible full-height touch slot */}
                    <rect
                      x={slotX}
                      y={barChart.padT - 6}
                      width={barChart.slotW}
                      height={barChart.plotH + 34}
                      fill="transparent"
                    />

                    {/* Subtle baseline tick for unlogged days */}
                    {day.calories === null && (
                      <line
                        x1={centerX - barChart.barW / 2}
                        x2={centerX + barChart.barW / 2}
                        y1={barChart.baseY}
                        y2={barChart.baseY}
                        stroke="var(--border-strong)"
                        strokeWidth="1"
                      />
                    )}

                    {/* Actual bar (explicit 0 kcal shows minimal baseline bar) */}
                    {barH > 0 && (
                      <rect
                        x={centerX - barChart.barW / 2}
                        y={barY}
                        width={barChart.barW}
                        height={barH}
                        rx={rangeDays === 7 ? 4 : 1.5}
                        fill={
                          isExplicitZero
                            ? 'var(--chart-zero)'
                            : isOverGoal
                            ? 'var(--goal-bar-complete)'
                            : 'var(--goal-bar)'
                        }
                        opacity={isSelected ? 1 : 0.88}
                      />
                    )}

                    {/* Workout day marker */}
                    {hasWorkouts && (
                      <circle
                        cx={centerX}
                        cy={barChart.baseY + 9}
                        r={rangeDays === 7 ? 3 : 2}
                        fill="var(--chart-marker)"
                      />
                    )}

                    {/* X-axis label */}
                    {showXLabel && (
                      <text
                        x={centerX}
                        y={barChart.baseY + 24}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight={isSelected ? '700' : '400'}
                        fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                        className="tabular-nums"
                      >
                        {rangeDays === 7 ? formatWeekdayInitial(day.date) : formatDayNumber(day.date)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--chart-marker)' }} />
              Workout logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-1.5 w-3 rounded-sm" style={{ backgroundColor: 'var(--chart-zero)' }} />
              0 kcal logged
            </span>
          </div>

          {/* Interactive telemetry panel */}
          {selectedDay && (
            <div
              className="mt-3.5 rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--surface-subtle)',
                borderColor: 'var(--border)',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {formatReadableDate(selectedDay.date, true)}
                  </p>
                  <p className="mt-0.5 text-lg font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                    {selectedDay.calories === null
                      ? 'No food logged'
                      : `${formatCalories(selectedDay.calories)} kcal`}
                    {selectedDay.protein !== null && (
                      <span className="ml-2 text-sm font-medium" style={{ color: 'var(--accent-ink)' }}>
                        {formatMacros(selectedDay.protein)}g P
                      </span>
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDate(selectedDay.date)}
                  className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface)]"
                  style={{ color: 'var(--accent-ink)' }}
                >
                  Open day
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                {selectedDay.workouts.length === 0 ? (
                  <span>No workouts recorded</span>
                ) : (
                  <ul className="space-y-1">
                    {selectedDay.workouts.map((wo) => (
                      <li key={wo.id} className="tabular-nums">
                        {wo.type === 'strength'
                          ? `${wo.exercise} · ${wo.sets.length} sets · Top ${formatWeight(
                              Math.max(...wo.sets.map((s) => s.weightKg)),
                              weightUnit
                            )}`
                          : `${wo.activity} · ${formatDuration(wo.durationMinutes)}${
                              wo.distanceKm !== null ? ` · ${formatDistance(wo.distanceKm, distanceUnit)}` : ''
                            }`}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Strength Exercise Progression Line Chart */}
        <section
          aria-label="Strength exercise progression chart"
          className="rounded-2xl border p-4 sm:p-5"
          style={{
            backgroundColor: 'var(--surface)',
            borderColor: 'var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div className="mb-3 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" style={{ color: 'var(--accent-ink)' }} aria-hidden="true" />
            <h3 className="text-base font-semibold" style={{ color: 'var(--text)' }}>
              Exercise progression
            </h3>
          </div>

          {strengthExercises.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium" style={{ color: 'var(--text)' }}>
                No strength exercises logged yet
              </p>
              <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                Log a strength workout to track your heaviest lifted weight over time.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="exercise-select" className="mb-1 block text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                  Strength exercise (heaviest weight per day in {weightUnit})
                </label>
                <select
                  id="exercise-select"
                  value={selectedExerciseKey}
                  onChange={(e) => setSelectedExerciseKey(e.target.value)}
                  className="h-12 w-full rounded-xl border px-3.5 text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text)',
                  }}
                >
                  {strengthExercises.map((ex) => (
                    <option key={ex.key} value={ex.key}>
                      {ex.label} ({ex.count} {ex.count === 1 ? 'session' : 'sessions'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-full">
                <svg
                  viewBox={`0 0 ${lineChart.W} ${lineChart.H}`}
                  className="h-auto w-full select-none overflow-visible"
                  role="img"
                  aria-label={`Line chart showing heaviest lifted weight for ${
                    strengthExercises.find((e) => e.key === selectedExerciseKey)?.label ?? 'exercise'
                  }`}
                >
                  {/* Gridlines */}
                  {lineChart.gridValues.map((val, idx) => {
                    const y =
                      idx === 0
                        ? lineChart.baseY
                        : idx === 2
                        ? lineChart.padT
                        : (lineChart.padT + lineChart.baseY) / 2;
                    return (
                      <g key={idx}>
                        <line
                          x1={lineChart.padL}
                          x2={lineChart.W - lineChart.padR}
                          y1={y}
                          y2={y}
                          stroke="var(--chart-grid)"
                          strokeWidth="1"
                          strokeDasharray={idx === 0 ? undefined : '3 3'}
                        />
                        <text
                          x={lineChart.padL - 6}
                          y={y + 3.5}
                          textAnchor="end"
                          fontSize="9.5"
                          fill="var(--text-muted)"
                          className="tabular-nums"
                        >
                          {formatCleanNumber(val, 0)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Connecting polyline */}
                  {lineChart.pathD && (
                    <path
                      d={lineChart.pathD}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}

                  {/* Data points with large touch target */}
                  {lineChart.coords.map((c, idx) => {
                    const isSelected = activePoint?.date === c.point.date;
                    const showLabel =
                      lineChart.coords.length <= 5 ||
                      idx === 0 ||
                      idx === lineChart.coords.length - 1 ||
                      isSelected;

                    return (
                      <g
                        key={c.point.date}
                        role="button"
                        tabIndex={0}
                        aria-label={`${formatReadableDate(c.point.date)}: heaviest ${formatWeight(
                          c.point.heaviestKg,
                          weightUnit
                        )}`}
                        onClick={() => setSelectedPointIndex(idx)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPointIndex(idx);
                          }
                        }}
                        style={{ cursor: 'pointer', outline: 'none' }}
                      >
                        <circle cx={c.x} cy={c.y} r="20" fill="transparent" />
                        {isSelected && (
                          <circle
                            cx={c.x}
                            cy={c.y}
                            r="9"
                            fill="var(--accent-soft)"
                            stroke="var(--accent)"
                            strokeWidth="1.5"
                          />
                        )}
                        <circle
                          cx={c.x}
                          cy={c.y}
                          r={isSelected ? '4.5' : '4'}
                          fill={isSelected ? 'var(--accent)' : 'var(--surface)'}
                          stroke="var(--accent)"
                          strokeWidth="2.25"
                        />
                        {showLabel && (
                          <text
                            x={c.x}
                            y={lineChart.baseY + 18}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight={isSelected ? '700' : '400'}
                            fill={isSelected ? 'var(--text)' : 'var(--text-muted)'}
                          >
                            {formatShortAxisDate(c.point.date)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>

              {activePoint && (
                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    backgroundColor: 'var(--surface-subtle)',
                    borderColor: 'var(--border)',
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                        {formatReadableDate(activePoint.date, true)}
                      </p>
                      <p className="mt-0.5 text-lg font-semibold tabular-nums" style={{ color: 'var(--text)' }}>
                        {formatWeight(activePoint.heaviestKg, weightUnit)}
                        <span className="ml-2 text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                          heaviest set
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDate(activePoint.date)}
                      className="flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold whitespace-nowrap transition-colors hover:bg-[var(--surface)]"
                      style={{ color: 'var(--accent-ink)' }}
                    >
                      Open day
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    Best set: {activePoint.bestSetReps} × {formatWeight(activePoint.bestSetWeightKg, weightUnit)}
                    {' · '}
                    {activePoint.totalSets} {activePoint.totalSets === 1 ? 'set' : 'sets'}
                    {' · '}
                    Volume {formatWeight(activePoint.volumeKg, weightUnit)}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
