/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  Plus,
  Settings,
  Utensils,
} from 'lucide-react';
import {
  AppData,
  CardioDraft,
  FavoriteFood,
  FoodDraft,
  FoodEntry,
  MealType,
  StrengthDraft,
  TabId,
  UndoToastState,
  UserSettings,
  WorkoutEntry,
} from './types';
import { getTodayKey } from './utils/dates';
import {
  clearAppStorage,
  createEmptyData,
  createSampleData,
  exportJsonBackup,
  exportRawBackup,
  loadAppData,
  mergeAppData,
  saveAppData,
} from './utils/storage';
import {
  convertDistanceInputString,
  convertWeightInputString,
  formatCleanNumber,
} from './utils/units';
import { createId, normalizeKey } from './utils/validation';
import { FoodForm, FoodSubmitPayload, createEmptyFoodDraft, foodEntryToDraft } from './components/FoodForm';
import { FoodView } from './components/FoodView';
import { HistoryView } from './components/HistoryView';
import { Modal } from './components/Modal';
import { RecoveryBanner } from './components/RecoveryBanner';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { UndoToast } from './components/UndoToast';
import {
  WorkoutForm,
  WorkoutSubmitPayload,
  createEmptyCardioDraft,
  createEmptyStrengthDraft,
  workoutToCardioDraft,
  workoutToStrengthDraft,
} from './components/WorkoutForm';
import { WorkoutView } from './components/WorkoutView';

const NAV_ITEMS: ReadonlyArray<{
  id: TabId;
  label: string;
  Icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'today', label: 'Today', Icon: CalendarDays },
  { id: 'food', label: 'Food', Icon: Utensils },
  { id: 'workout', label: 'Workout', Icon: Dumbbell },
  { id: 'history', label: 'History', Icon: BarChart3 },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export default function App() {
  const initialLoad = useRef<ReturnType<typeof loadAppData> | null>(null);
  if (initialLoad.current === null) {
    initialLoad.current = loadAppData();
  }

  const [data, setData] = useState<AppData>(initialLoad.current.data);
  const [storageCorrupted, setStorageCorrupted] = useState(initialLoad.current.corrupted);
  const [corruptedReason, setCorruptedReason] = useState<string | null>(
    initialLoad.current.corruptedReason
  );
  const [rawCorrupted, setRawCorrupted] = useState<string | null>(
    initialLoad.current.rawCorrupted
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayKey());

  // Persistent form drafts across tab switches & unit toggles
  const [foodDraft, setFoodDraft] = useState<FoodDraft>(() => createEmptyFoodDraft('breakfast'));
  const [workoutType, setWorkoutType] = useState<'strength' | 'cardio'>('strength');
  const [strengthDraft, setStrengthDraft] = useState<StrengthDraft>(() =>
    createEmptyStrengthDraft(initialLoad.current!.data.settings.weightUnit)
  );
  const [cardioDraft, setCardioDraft] = useState<CardioDraft>(() =>
    createEmptyCardioDraft(initialLoad.current!.data.settings.distanceUnit)
  );

  // Modal editing state (when editing from Today)
  const [editingFoodModal, setEditingFoodModal] = useState<FoodEntry | null>(null);
  const [editingFoodModalDraft, setEditingFoodModalDraft] = useState<FoodDraft | null>(null);

  const [editingWorkoutModal, setEditingWorkoutModal] = useState<WorkoutEntry | null>(null);
  const [modalStrengthDraft, setModalStrengthDraft] = useState<StrengthDraft>(() =>
    createEmptyStrengthDraft(initialLoad.current!.data.settings.weightUnit)
  );
  const [modalCardioDraft, setModalCardioDraft] = useState<CardioDraft>(() =>
    createEmptyCardioDraft(initialLoad.current!.data.settings.distanceUnit)
  );

  // Trigger for opening Settings JSON import picker from RecoveryBanner
  const [importTrigger, setImportTrigger] = useState(0);

  // Calm undo toast
  const [toast, setToast] = useState<UndoToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const isFirstRender = useRef(true);

  const showToast = useCallback((message: string, onUndo?: () => void) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = createId('toast');
    setToast({ id, message, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
      toastTimerRef.current = null;
    }, onUndo ? 7000 : 3200);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Safe auto-save: NEVER overwrites corrupted storage
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (storageCorrupted) return;
    const res = saveAppData(data);
    setSaveError(res.ok ? null : res.error ?? 'Could not save data.');
  }, [data, storageCorrupted]);

  // Apply light / dark theme cleanly synced with system prefers-color-scheme
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const pref = data.settings.theme;
      const shouldBeDark = pref === 'dark' || (pref === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    if (data.settings.theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
    return undefined;
  }, [data.settings.theme]);

  // Convert active drafts cleanly whenever units change so there's zero unit mismatch
  const convertDraftsForUnits = useCallback(
    (newWeightUnit: UserSettings['weightUnit'], newDistanceUnit: UserSettings['distanceUnit']) => {
      setStrengthDraft((prev) =>
        prev.unit === newWeightUnit
          ? prev
          : {
              ...prev,
              unit: newWeightUnit,
              sets: prev.sets.map((s) => ({
                ...s,
                weight: convertWeightInputString(s.weight, prev.unit, newWeightUnit),
              })),
            }
      );
      setModalStrengthDraft((prev) =>
        prev.unit === newWeightUnit
          ? prev
          : {
              ...prev,
              unit: newWeightUnit,
              sets: prev.sets.map((s) => ({
                ...s,
                weight: convertWeightInputString(s.weight, prev.unit, newWeightUnit),
              })),
            }
      );
      setCardioDraft((prev) =>
        prev.unit === newDistanceUnit
          ? prev
          : {
              ...prev,
              unit: newDistanceUnit,
              distance: convertDistanceInputString(prev.distance, prev.unit, newDistanceUnit),
            }
      );
      setModalCardioDraft((prev) =>
        prev.unit === newDistanceUnit
          ? prev
          : {
              ...prev,
              unit: newDistanceUnit,
              distance: convertDistanceInputString(prev.distance, prev.unit, newDistanceUnit),
            }
      );
    },
    []
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      setData((prev) => {
        const nextSettings = { ...prev.settings, ...partial };
        convertDraftsForUnits(nextSettings.weightUnit, nextSettings.distanceUnit);
        return { ...prev, settings: nextSettings };
      });
    },
    [convertDraftsForUnits]
  );

  // --- Food handlers ---
  const addFoodFromPayload = useCallback(
    (payload: FoodSubmitPayload, dateKey: string) => {
      const now = Date.now();
      const entry: FoodEntry = {
        id: createId('food'),
        date: dateKey,
        name: payload.name,
        meal: payload.meal,
        baseCalories: payload.baseCalories,
        baseProtein: payload.baseProtein,
        baseCarbs: payload.baseCarbs,
        baseFat: payload.baseFat,
        servings: payload.servings,
        ...(payload.note ? { note: payload.note } : {}),
        createdAt: now,
        updatedAt: now,
      };

      setData((prev) => {
        let nextFavorites = prev.favorites;
        if (payload.saveFavorite) {
          const sig = `${normalizeKey(payload.name)}|${payload.baseCalories}`;
          const exists = prev.favorites.some(
            (f) => `${normalizeKey(f.name)}|${f.calories}` === sig
          );
          if (!exists) {
            const fav: FavoriteFood = {
              id: createId('fav'),
              name: payload.name,
              defaultMeal: payload.meal,
              calories: payload.baseCalories,
              protein: payload.baseProtein,
              carbs: payload.baseCarbs,
              fat: payload.baseFat,
              createdAt: now,
            };
            nextFavorites = [...prev.favorites, fav];
          }
        }
        return {
          ...prev,
          foods: [...prev.foods, entry],
          favorites: nextFavorites,
        };
      });

      setFoodDraft(createEmptyFoodDraft(payload.meal));
      showToast(`Added ${payload.name}`);
    },
    [showToast]
  );

  const handleSaveFoodModalEdit = useCallback(
    (payload: FoodSubmitPayload) => {
      if (!editingFoodModal) return;
      const targetId = editingFoodModal.id;
      const now = Date.now();
      setData((prev) => ({
        ...prev,
        foods: prev.foods.map((f) =>
          f.id === targetId
            ? {
                ...f,
                name: payload.name,
                meal: payload.meal,
                baseCalories: payload.baseCalories,
                baseProtein: payload.baseProtein,
                baseCarbs: payload.baseCarbs,
                baseFat: payload.baseFat,
                servings: payload.servings,
                note: payload.note || undefined,
                updatedAt: now,
              }
            : f
        ),
      }));
      setEditingFoodModal(null);
      setEditingFoodModalDraft(null);
      showToast(`Updated ${payload.name}`);
    },
    [editingFoodModal, showToast]
  );

  const handleDeleteFood = useCallback(
    (entry: FoodEntry) => {
      setData((prev) => ({
        ...prev,
        foods: prev.foods.filter((f) => f.id !== entry.id),
      }));
      showToast(`Removed ${entry.name}`, () => {
        setData((prev) => ({
          ...prev,
          foods: prev.foods.some((f) => f.id === entry.id)
            ? prev.foods
            : [...prev.foods, entry],
        }));
      });
    },
    [showToast]
  );

  const handleQuickLogFood = useCallback(
    (
      item: {
        name: string;
        calories: number;
        protein: number | null;
        carbs: number | null;
        fat: number | null;
      },
      servings: number,
      meal: MealType
    ) => {
      const now = Date.now();
      const entry: FoodEntry = {
        id: createId('food'),
        date: selectedDate,
        name: item.name,
        meal,
        baseCalories: item.calories,
        baseProtein: item.protein,
        baseCarbs: item.carbs,
        baseFat: item.fat,
        servings,
        createdAt: now,
        updatedAt: now,
      };
      setData((prev) => ({
        ...prev,
        foods: [...prev.foods, entry],
      }));
      const multLabel = servings !== 1 ? ` (${formatCleanNumber(servings, 2)}×)` : '';
      showToast(`Logged ${item.name}${multLabel}`);
    },
    [selectedDate, showToast]
  );

  const handleToggleFavorite = useCallback(
    (item: {
      favoriteId?: string;
      name: string;
      defaultMeal: MealType;
      calories: number;
      protein: number | null;
      carbs: number | null;
      fat: number | null;
      isFavorite: boolean;
    }) => {
      if (item.isFavorite) {
        const sig = `${normalizeKey(item.name)}|${item.calories}`;
        const removed = data.favorites.find(
          (f) => f.id === item.favoriteId || `${normalizeKey(f.name)}|${f.calories}` === sig
        );
        setData((prev) => ({
          ...prev,
          favorites: prev.favorites.filter(
            (f) => f.id !== item.favoriteId && `${normalizeKey(f.name)}|${f.calories}` !== sig
          ),
        }));
        showToast(`Removed ${item.name} from favorites`, removed ? () => {
          setData((prev) => ({
            ...prev,
            favorites: prev.favorites.some((f) => f.id === removed.id)
              ? prev.favorites
              : [...prev.favorites, removed],
          }));
        } : undefined);
      } else {
        const fav: FavoriteFood = {
          id: createId('fav'),
          name: item.name,
          defaultMeal: item.defaultMeal,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
          createdAt: Date.now(),
        };
        setData((prev) => ({
          ...prev,
          favorites: [...prev.favorites, fav],
        }));
        showToast(`Saved ${item.name} to favorites`);
      }
    },
    [data.favorites, showToast]
  );

  // --- Workout handlers ---
  const handleAddWorkout = useCallback(
    (payload: WorkoutSubmitPayload) => {
      const now = Date.now();
      const entry: WorkoutEntry =
        payload.type === 'strength'
          ? {
              id: createId('wo'),
              date: selectedDate,
              type: 'strength',
              exercise: payload.exercise,
              sets: payload.sets,
              ...(payload.note ? { note: payload.note } : {}),
              createdAt: now,
              updatedAt: now,
            }
          : {
              id: createId('wo'),
              date: selectedDate,
              type: 'cardio',
              activity: payload.activity,
              durationMinutes: payload.durationMinutes,
              distanceKm: payload.distanceKm,
              ...(payload.note ? { note: payload.note } : {}),
              createdAt: now,
              updatedAt: now,
            };

      setData((prev) => ({
        ...prev,
        workouts: [...prev.workouts, entry],
      }));

      if (payload.type === 'strength') {
        setStrengthDraft(createEmptyStrengthDraft(data.settings.weightUnit));
        showToast(`Saved ${payload.exercise}`);
      } else {
        setCardioDraft(createEmptyCardioDraft(data.settings.distanceUnit));
        showToast(`Saved ${payload.activity}`);
      }
    },
    [selectedDate, data.settings.weightUnit, data.settings.distanceUnit, showToast]
  );

  const handleSaveWorkoutModalEdit = useCallback(
    (payload: WorkoutSubmitPayload) => {
      if (!editingWorkoutModal) return;
      const targetId = editingWorkoutModal.id;
      const now = Date.now();

      setData((prev) => ({
        ...prev,
        workouts: prev.workouts.map((w) => {
          if (w.id !== targetId) return w;
          if (payload.type === 'strength') {
            return {
              id: w.id,
              date: w.date,
              type: 'strength',
              exercise: payload.exercise,
              sets: payload.sets,
              ...(payload.note ? { note: payload.note } : {}),
              createdAt: w.createdAt,
              updatedAt: now,
            };
          }
          return {
            id: w.id,
            date: w.date,
            type: 'cardio',
            activity: payload.activity,
            durationMinutes: payload.durationMinutes,
            distanceKm: payload.distanceKm,
            ...(payload.note ? { note: payload.note } : {}),
            createdAt: w.createdAt,
            updatedAt: now,
          };
        }),
      }));

      setEditingWorkoutModal(null);
      showToast(`Updated ${payload.type === 'strength' ? payload.exercise : payload.activity}`);
    },
    [editingWorkoutModal, showToast]
  );

  const handleDeleteWorkout = useCallback(
    (entry: WorkoutEntry) => {
      const label = entry.type === 'strength' ? entry.exercise : entry.activity;
      setData((prev) => ({
        ...prev,
        workouts: prev.workouts.filter((w) => w.id !== entry.id),
      }));
      showToast(`Removed ${label}`, () => {
        setData((prev) => ({
          ...prev,
          workouts: prev.workouts.some((w) => w.id === entry.id)
            ? prev.workouts
            : [...prev.workouts, entry],
        }));
      });
    },
    [showToast]
  );

  const handleLoadWorkoutTemplate = useCallback(
    (entry: WorkoutEntry) => {
      if (entry.type === 'strength') {
        setWorkoutType('strength');
        setStrengthDraft(workoutToStrengthDraft(entry, data.settings.weightUnit));
        showToast(`Loaded ${entry.exercise}`);
      } else {
        setWorkoutType('cardio');
        setCardioDraft(workoutToCardioDraft(entry, data.settings.distanceUnit));
        showToast(`Loaded ${entry.activity}`);
      }
    },
    [data.settings.weightUnit, data.settings.distanceUnit, showToast]
  );

  // --- Navigation shortcuts ---
  const openEditFood = useCallback((entry: FoodEntry) => {
    setEditingFoodModal(entry);
    setEditingFoodModalDraft(foodEntryToDraft(entry));
  }, []);

  const openEditWorkout = useCallback(
    (entry: WorkoutEntry) => {
      setEditingWorkoutModal(entry);
      if (entry.type === 'strength') {
        setModalStrengthDraft(workoutToStrengthDraft(entry, data.settings.weightUnit));
      } else {
        setModalCardioDraft(workoutToCardioDraft(entry, data.settings.distanceUnit));
      }
    },
    [data.settings.weightUnit, data.settings.distanceUnit]
  );

  const goToAddFood = useCallback((meal?: MealType) => {
    if (meal) {
      setFoodDraft((prev) => ({ ...prev, meal }));
    }
    setActiveTab('food');
  }, []);

  // --- Backup / recovery / clear handlers ---
  const handleConfirmResetFromCorruption = useCallback(() => {
    clearAppStorage();
    const fresh = createEmptyData();
    setStorageCorrupted(false);
    setCorruptedReason(null);
    setRawCorrupted(null);
    setSaveError(null);
    setData(fresh);
    setStrengthDraft(createEmptyStrengthDraft(fresh.settings.weightUnit));
    setCardioDraft(createEmptyCardioDraft(fresh.settings.distanceUnit));
    showToast('Started fresh. Auto-save resumed.');
  }, [showToast]);

  const handleApplyImport = useCallback(
    (incoming: AppData, mode: 'replace' | 'merge') => {
      setData((prev) => {
        const next = mode === 'replace' ? incoming : mergeAppData(prev, incoming);
        convertDraftsForUnits(next.settings.weightUnit, next.settings.distanceUnit);
        return next;
      });
      if (storageCorrupted) {
        setStorageCorrupted(false);
        setCorruptedReason(null);
        setRawCorrupted(null);
      }
      showToast(mode === 'replace' ? 'Backup restored' : 'Backup merged');
    },
    [convertDraftsForUnits, storageCorrupted, showToast]
  );

  const handleClearAllData = useCallback(() => {
    clearAppStorage();
    const fresh = createEmptyData();
    setData(fresh);
    setFoodDraft(createEmptyFoodDraft('breakfast'));
    setStrengthDraft(createEmptyStrengthDraft(fresh.settings.weightUnit));
    setCardioDraft(createEmptyCardioDraft(fresh.settings.distanceUnit));
    showToast('All local data cleared');
  }, [showToast]);

  const handleLoadSampleData = useCallback(() => {
    const sample = createSampleData();
    setData(sample);
    convertDraftsForUnits(sample.settings.weightUnit, sample.settings.distanceUnit);
    if (storageCorrupted) {
      setStorageCorrupted(false);
      setCorruptedReason(null);
      setRawCorrupted(null);
    }
    showToast('Sample data loaded');
  }, [convertDraftsForUnits, storageCorrupted, showToast]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}>
      {/* Clean single-row top bar: 1-line brand + desktop tabs + 1 primary action */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 90%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto flex h-14 max-w-[480px] items-center justify-between gap-4 px-4 md:max-w-[1024px] md:gap-8 md:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
            style={{ color: 'var(--text)' }}
          >
            Daylog
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map(({ id, label }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className="relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors"
                  style={{ color: active ? 'var(--accent-ink)' : 'var(--text-secondary)' }}
                >
                  {label}
                  {active && (
                    <span
                      className="absolute inset-x-0 -bottom-[11px] h-0.5 rounded-full"
                      style={{ backgroundColor: 'var(--accent)' }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => goToAddFood()}
              className="flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-text)',
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add food
            </button>
          </div>
        </div>
      </header>

      {/* Main scrollable content area */}
      <main className="mx-auto max-w-[480px] px-4 pb-24 pt-4 md:max-w-[1024px] md:px-6 md:pb-12 md:pt-6">
        {storageCorrupted && (
          <RecoveryBanner
            reason={corruptedReason}
            onDownloadRaw={() => {
              if (rawCorrupted !== null) exportRawBackup(rawCorrupted);
            }}
            onOpenImport={() => {
              setActiveTab('settings');
              setImportTrigger((n) => n + 1);
            }}
            onConfirmReset={handleConfirmResetFromCorruption}
          />
        )}

        {saveError && !storageCorrupted && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border px-4 py-3 text-sm"
            style={{
              backgroundColor: 'var(--error-soft)',
              borderColor: 'var(--error-border)',
              color: 'var(--error)',
            }}
          >
            {saveError}
          </div>
        )}

        {activeTab === 'today' && (
          <TodayView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            foods={data.foods}
            workouts={data.workouts}
            calorieGoal={data.settings.calorieGoal}
            weightUnit={data.settings.weightUnit}
            distanceUnit={data.settings.distanceUnit}
            onAddFood={goToAddFood}
            onAddWorkout={() => setActiveTab('workout')}
            onEditFood={openEditFood}
            onDeleteFood={handleDeleteFood}
            onEditWorkout={openEditWorkout}
            onDeleteWorkout={handleDeleteWorkout}
          />
        )}

        {activeTab === 'food' && (
          <FoodView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            draft={foodDraft}
            onChangeDraft={setFoodDraft}
            editingEntry={null}
            onCancelEdit={() => setFoodDraft(createEmptyFoodDraft(foodDraft.meal))}
            onSubmitFood={(payload) => addFoodFromPayload(payload, selectedDate)}
            foods={data.foods}
            favorites={data.favorites}
            onQuickLog={handleQuickLogFood}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'workout' && (
          <WorkoutView
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            workoutType={workoutType}
            onChangeType={setWorkoutType}
            strengthDraft={strengthDraft}
            onChangeStrengthDraft={setStrengthDraft}
            cardioDraft={cardioDraft}
            onChangeCardioDraft={setCardioDraft}
            workouts={data.workouts}
            weightUnit={data.settings.weightUnit}
            distanceUnit={data.settings.distanceUnit}
            editingEntry={null}
            onCancelEdit={() => {
              setStrengthDraft(createEmptyStrengthDraft(data.settings.weightUnit));
              setCardioDraft(createEmptyCardioDraft(data.settings.distanceUnit));
            }}
            onSubmitWorkout={handleAddWorkout}
            onLoadTemplate={handleLoadWorkoutTemplate}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            foods={data.foods}
            workouts={data.workouts}
            calorieGoal={data.settings.calorieGoal}
            weightUnit={data.settings.weightUnit}
            distanceUnit={data.settings.distanceUnit}
            onOpenDate={(dateKey) => {
              setSelectedDate(dateKey);
              setActiveTab('today');
            }}
            onLoadSampleData={handleLoadSampleData}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            data={data}
            onUpdateSettings={handleUpdateSettings}
            onExportBackup={() => exportJsonBackup(data)}
            onApplyImport={handleApplyImport}
            onClearAllData={handleClearAllData}
            onLoadSampleData={handleLoadSampleData}
            autoOpenImportTrigger={importTrigger}
          />
        )}
      </main>

      {/* Fixed bottom tab bar for mobile (fits cleanly at 360px, ≥44px tap targets) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t backdrop-blur-md md:hidden"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--surface) 92%, transparent)',
          borderColor: 'var(--border)',
        }}
      >
        <div className="mx-auto grid max-w-[480px] grid-cols-5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-1 transition-colors"
                style={{
                  color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                }}
              >
                <Icon className="h-5 w-5" aria-hidden={true} />
                <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-semibold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Accessible Edit Food Modal */}
      <Modal
        open={Boolean(editingFoodModal && editingFoodModalDraft)}
        title="Edit food entry"
        subtitle={editingFoodModal?.name}
        onClose={() => {
          setEditingFoodModal(null);
          setEditingFoodModalDraft(null);
        }}
      >
        {editingFoodModal && editingFoodModalDraft && (
          <FoodForm
            draft={editingFoodModalDraft}
            onChange={setEditingFoodModalDraft}
            onSubmit={handleSaveFoodModalEdit}
            mode="edit"
            onCancelEdit={() => {
              setEditingFoodModal(null);
              setEditingFoodModalDraft(null);
            }}
          />
        )}
      </Modal>

      {/* Accessible Edit Workout Modal */}
      <Modal
        open={Boolean(editingWorkoutModal)}
        title="Edit workout"
        subtitle={
          editingWorkoutModal
            ? editingWorkoutModal.type === 'strength'
              ? editingWorkoutModal.exercise
              : editingWorkoutModal.activity
            : undefined
        }
        onClose={() => setEditingWorkoutModal(null)}
      >
        {editingWorkoutModal && (
          <WorkoutForm
            workoutType={editingWorkoutModal.type}
            lockType
            strengthDraft={modalStrengthDraft}
            onChangeStrengthDraft={setModalStrengthDraft}
            cardioDraft={modalCardioDraft}
            onChangeCardioDraft={setModalCardioDraft}
            allWorkouts={data.workouts}
            weightUnit={data.settings.weightUnit}
            distanceUnit={data.settings.distanceUnit}
            mode="edit"
            editingId={editingWorkoutModal.id}
            onCancelEdit={() => setEditingWorkoutModal(null)}
            onSubmit={handleSaveWorkoutModalEdit}
          />
        )}
      </Modal>

      <UndoToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
