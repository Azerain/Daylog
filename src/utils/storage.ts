import { AppData, UserSettings } from '../types';
import { getTodayKey, shiftDateKey } from './dates';
import { KG_PER_LB, KM_PER_MI } from './units';
import { createId, parseBackupJson } from './validation';

export const STORAGE_KEY = 'daylog_v1_data';

export const DEFAULT_SETTINGS: UserSettings = {
  calorieGoal: null,
  weightUnit: 'lb',
  distanceUnit: 'mi',
  theme: 'system',
};

export function createEmptyData(): AppData {
  return {
    schemaVersion: 1,
    settings: { ...DEFAULT_SETTINGS },
    foods: [],
    favorites: [],
    workouts: [],
  };
}

export interface LoadStorageResult {
  data: AppData;
  corrupted: boolean;
  corruptedReason: string | null;
  rawCorrupted: string | null;
}

/**
 * Loads AppData from localStorage without ever overwriting unreadable data.
 */
export function loadAppData(): LoadStorageResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return {
        data: createEmptyData(),
        corrupted: false,
        corruptedReason: null,
        rawCorrupted: null,
      };
    }

    const result = parseBackupJson(raw);
    if (!result.ok) {
      return {
        data: createEmptyData(),
        corrupted: true,
        corruptedReason: result.error,
        rawCorrupted: raw,
      };
    }

    return {
      data: result.data,
      corrupted: false,
      corruptedReason: null,
      rawCorrupted: null,
    };
  } catch {
    return {
      data: createEmptyData(),
      corrupted: false,
      corruptedReason: null,
      rawCorrupted: null,
    };
  }
}

export interface SaveStorageResult {
  ok: boolean;
  error?: string;
}

/**
 * Persists AppData to localStorage only when storage is not flagged corrupted.
 */
export function saveAppData(data: AppData): SaveStorageResult {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Browser storage is full. Export a backup and clear older items.'
        : 'Could not save data to local storage.';
    return { ok: false, error: message };
  }
}

export function clearAppStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportJsonBackup(data: AppData): void {
  const payload = {
    ...data,
    exportedAt: new Date().toISOString(),
  };
  const dateKey = getTodayKey();
  triggerDownload(
    JSON.stringify(payload, null, 2),
    `daylog-backup-${dateKey}.json`,
    'application/json'
  );
}

export function exportRawBackup(raw: string): void {
  const dateKey = getTodayKey();
  triggerDownload(raw, `daylog-raw-recovery-${dateKey}.txt`, 'text/plain;charset=utf-8');
}

/**
 * Merges imported backup into existing data by ID, preferring imported items on conflict.
 */
export function mergeAppData(current: AppData, incoming: AppData): AppData {
  const mergeById = <T extends { id: string }>(existing: T[], added: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of existing) map.set(item.id, item);
    for (const item of added) map.set(item.id, item);
    return Array.from(map.values());
  };

  return {
    schemaVersion: 1,
    settings: { ...incoming.settings },
    foods: mergeById(current.foods, incoming.foods),
    favorites: mergeById(current.favorites, incoming.favorites),
    workouts: mergeById(current.workouts, incoming.workouts),
  };
}

/**
 * Generates an optional, opt-in sample dataset (never auto-loaded) so users can preview
 * charts, progression lines, zero-calorie days vs unlogged days, and quick-log favorites.
 */
export function createSampleData(): AppData {
  const today = getTodayKey();
  const now = Date.now();
  const d = (offset: number) => shiftDateKey(today, offset);

  const foods = [
    // Today
    { id: createId('food'), date: d(0), name: 'Greek yogurt with berries', meal: 'breakfast' as const, baseCalories: 260, baseProtein: 22, baseCarbs: 28, baseFat: 6, servings: 1, createdAt: now - 50000, updatedAt: now - 50000 },
    { id: createId('food'), date: d(0), name: 'Black coffee', meal: 'breakfast' as const, baseCalories: 0, baseProtein: 0, baseCarbs: 0, baseFat: 0, servings: 1, createdAt: now - 49000, updatedAt: now - 49000 },
    { id: createId('food'), date: d(0), name: 'Chicken rice bowl', meal: 'lunch' as const, baseCalories: 610, baseProtein: 48, baseCarbs: 62, baseFat: 16, servings: 1, createdAt: now - 30000, updatedAt: now - 30000 },
    // -1 day
    { id: createId('food'), date: d(-1), name: 'Oatmeal with peanut butter', meal: 'breakfast' as const, baseCalories: 390, baseProtein: 14, baseCarbs: 52, baseFat: 15, servings: 1, createdAt: now - 86400000, updatedAt: now - 86400000 },
    { id: createId('food'), date: d(-1), name: 'Salmon & roasted greens', meal: 'dinner' as const, baseCalories: 680, baseProtein: 46, baseCarbs: 24, baseFat: 42, servings: 1, createdAt: now - 86400000, updatedAt: now - 86400000 },
    { id: createId('food'), date: d(-1), name: 'Turkey avocado wrap', meal: 'lunch' as const, baseCalories: 540, baseProtein: 36, baseCarbs: 40, baseFat: 24, servings: 1, createdAt: now - 86400000, updatedAt: now - 86400000 },
    // -2 day: intentionally explicit 0 kcal log (fasting/water/black coffee demo)
    { id: createId('food'), date: d(-2), name: 'Sparkling water & green tea', meal: 'breakfast' as const, baseCalories: 0, baseProtein: 0, baseCarbs: 0, baseFat: 0, servings: 1, createdAt: now - 2 * 86400000, updatedAt: now - 2 * 86400000 },
    // -3 day: intentionally unlogged (blank in chart!)
    // -4 day
    { id: createId('food'), date: d(-4), name: 'Eggs on sourdough', meal: 'breakfast' as const, baseCalories: 460, baseProtein: 26, baseCarbs: 38, baseFat: 22, servings: 1, createdAt: now - 4 * 86400000, updatedAt: now - 4 * 86400000 },
    { id: createId('food'), date: d(-4), name: 'Steak stir-fry', meal: 'dinner' as const, baseCalories: 780, baseProtein: 54, baseCarbs: 64, baseFat: 32, servings: 1, createdAt: now - 4 * 86400000, updatedAt: now - 4 * 86400000 },
    { id: createId('food'), date: d(-4), name: 'Protein shake', meal: 'snack' as const, baseCalories: 180, baseProtein: 30, baseCarbs: 8, baseFat: 3, servings: 1.5, createdAt: now - 4 * 86400000, updatedAt: now - 4 * 86400000 },
    // -5 day
    { id: createId('food'), date: d(-5), name: 'Chicken rice bowl', meal: 'lunch' as const, baseCalories: 610, baseProtein: 48, baseCarbs: 62, baseFat: 16, servings: 1.5, createdAt: now - 5 * 86400000, updatedAt: now - 5 * 86400000 },
    { id: createId('food'), date: d(-5), name: 'Pasta marinara & meatballs', meal: 'dinner' as const, baseCalories: 820, baseProtein: 42, baseCarbs: 98, baseFat: 26, servings: 1, createdAt: now - 5 * 86400000, updatedAt: now - 5 * 86400000 },
    // -6 day
    { id: createId('food'), date: d(-6), name: 'Greek yogurt with berries', meal: 'breakfast' as const, baseCalories: 260, baseProtein: 22, baseCarbs: 28, baseFat: 6, servings: 1, createdAt: now - 6 * 86400000, updatedAt: now - 6 * 86400000 },
    { id: createId('food'), date: d(-6), name: 'Salmon & roasted greens', meal: 'dinner' as const, baseCalories: 680, baseProtein: 46, baseCarbs: 24, baseFat: 42, servings: 1, createdAt: now - 6 * 86400000, updatedAt: now - 6 * 86400000 },
    // -10, -14, -18 for 30-day chart richness
    { id: createId('food'), date: d(-10), name: 'Daily log', meal: 'dinner' as const, baseCalories: 1840, baseProtein: 118, baseCarbs: 190, baseFat: 64, servings: 1, createdAt: now - 10 * 86400000, updatedAt: now - 10 * 86400000 },
    { id: createId('food'), date: d(-14), name: 'Daily log', meal: 'dinner' as const, baseCalories: 2120, baseProtein: 132, baseCarbs: 215, baseFat: 72, servings: 1, createdAt: now - 14 * 86400000, updatedAt: now - 14 * 86400000 },
    { id: createId('food'), date: d(-18), name: 'Daily log', meal: 'dinner' as const, baseCalories: 1710, baseProtein: 105, baseCarbs: 170, baseFat: 58, servings: 1, createdAt: now - 18 * 86400000, updatedAt: now - 18 * 86400000 },
  ];

  const favorites = [
    { id: createId('fav'), name: 'Greek yogurt with berries', defaultMeal: 'breakfast' as const, calories: 260, protein: 22, carbs: 28, fat: 6, createdAt: now },
    { id: createId('fav'), name: 'Black coffee', defaultMeal: 'breakfast' as const, calories: 0, protein: 0, carbs: 0, fat: 0, createdAt: now },
    { id: createId('fav'), name: 'Chicken rice bowl', defaultMeal: 'lunch' as const, calories: 610, protein: 48, carbs: 62, fat: 16, createdAt: now },
    { id: createId('fav'), name: 'Protein shake', defaultMeal: 'snack' as const, calories: 180, protein: 30, carbs: 8, fat: 3, createdAt: now },
  ];

  const lb = (n: number) => n * KG_PER_LB;
  const mi = (n: number) => n * KM_PER_MI;

  const workouts = [
    {
      id: createId('wo'),
      date: d(-18),
      type: 'strength' as const,
      exercise: 'Bench Press',
      sets: [
        { id: createId('set'), reps: 8, weightKg: lb(135) },
        { id: createId('set'), reps: 6, weightKg: lb(145) },
        { id: createId('set'), reps: 5, weightKg: lb(145) },
      ],
      createdAt: now - 18 * 86400000,
      updatedAt: now - 18 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-14),
      type: 'strength' as const,
      exercise: 'Back Squat',
      sets: [
        { id: createId('set'), reps: 5, weightKg: lb(185) },
        { id: createId('set'), reps: 5, weightKg: lb(195) },
        { id: createId('set'), reps: 5, weightKg: lb(195) },
      ],
      createdAt: now - 14 * 86400000,
      updatedAt: now - 14 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-10),
      type: 'strength' as const,
      exercise: 'Bench Press',
      sets: [
        { id: createId('set'), reps: 6, weightKg: lb(145) },
        { id: createId('set'), reps: 5, weightKg: lb(155) },
        { id: createId('set'), reps: 5, weightKg: lb(155) },
      ],
      createdAt: now - 10 * 86400000,
      updatedAt: now - 10 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-6),
      type: 'strength' as const,
      exercise: 'Back Squat',
      sets: [
        { id: createId('set'), reps: 5, weightKg: lb(195) },
        { id: createId('set'), reps: 5, weightKg: lb(205) },
        { id: createId('set'), reps: 5, weightKg: lb(205) },
      ],
      createdAt: now - 6 * 86400000,
      updatedAt: now - 6 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-4),
      type: 'strength' as const,
      exercise: 'Bench Press',
      sets: [
        { id: createId('set'), reps: 6, weightKg: lb(150) },
        { id: createId('set'), reps: 5, weightKg: lb(160) },
        { id: createId('set'), reps: 4, weightKg: lb(165) },
      ],
      createdAt: now - 4 * 86400000,
      updatedAt: now - 4 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-4),
      type: 'cardio' as const,
      activity: 'Easy run',
      durationMinutes: 28,
      distanceKm: mi(3.1),
      note: 'Steady conversational pace',
      createdAt: now - 4 * 86400000,
      updatedAt: now - 4 * 86400000,
    },
    {
      id: createId('wo'),
      date: d(-1),
      type: 'strength' as const,
      exercise: 'Back Squat',
      sets: [
        { id: createId('set'), reps: 5, weightKg: lb(205) },
        { id: createId('set'), reps: 5, weightKg: lb(215) },
        { id: createId('set'), reps: 5, weightKg: lb(215) },
      ],
      createdAt: now - 86400000,
      updatedAt: now - 86400000,
    },
    {
      id: createId('wo'),
      date: d(0),
      type: 'cardio' as const,
      activity: 'Morning walk',
      durationMinutes: 35,
      distanceKm: mi(2.0),
      createdAt: now - 20000,
      updatedAt: now - 20000,
    },
  ];

  return {
    schemaVersion: 1,
    settings: {
      calorieGoal: 1900,
      weightUnit: 'lb',
      distanceUnit: 'mi',
      theme: 'system',
    },
    foods,
    favorites,
    workouts,
  };
}
