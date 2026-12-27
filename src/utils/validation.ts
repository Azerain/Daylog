import {
  AppData,
  CardioWorkoutEntry,
  DistanceUnit,
  FavoriteFood,
  FoodEntry,
  MealType,
  StrengthSet,
  StrengthWorkoutEntry,
  ThemePreference,
  UserSettings,
  WeightUnit,
  WorkoutEntry,
} from '../types';
import { isValidDateKey } from './dates';

const MEAL_TYPES: readonly MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const WEIGHT_UNITS: readonly WeightUnit[] = ['lb', 'kg'];
const DISTANCE_UNITS: readonly DistanceUnit[] = ['mi', 'km'];
const THEMES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function isFiniteNonNeg(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isFinitePos(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isOptionalNonNeg(value: unknown): value is number | null {
  return value === null || value === undefined || isFiniteNonNeg(value);
}

function sanitizeText(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

export interface ValidationResult {
  ok: true;
  data: AppData;
}

export interface ValidationError {
  ok: false;
  error: string;
}

/**
 * Strictly validates an untrusted JSON payload (localStorage or imported backup).
 * Rejects malformed shapes, wrong schema versions, negative numbers, and invalid dates.
 */
export function validateAppData(raw: unknown): ValidationResult | ValidationError {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Backup file must contain a JSON object at the root.' };
  }

  if (raw.schemaVersion !== 1) {
    return {
      ok: false,
      error: `Unsupported backup schema version (${String(raw.schemaVersion ?? 'missing')}). Expected version 1.`,
    };
  }

  // Settings
  if (!isPlainObject(raw.settings)) {
    return { ok: false, error: 'Backup settings section is missing or invalid.' };
  }
  const s = raw.settings;
  if (s.calorieGoal !== null && s.calorieGoal !== undefined && !isFinitePos(s.calorieGoal)) {
    return { ok: false, error: 'Settings calorie goal must be empty or a positive number.' };
  }
  if (!WEIGHT_UNITS.includes(s.weightUnit as WeightUnit)) {
    return { ok: false, error: 'Settings weight unit must be "lb" or "kg".' };
  }
  if (!DISTANCE_UNITS.includes(s.distanceUnit as DistanceUnit)) {
    return { ok: false, error: 'Settings distance unit must be "mi" or "km".' };
  }
  const theme: ThemePreference = THEMES.includes(s.theme as ThemePreference)
    ? (s.theme as ThemePreference)
    : 'system';

  const settings: UserSettings = {
    calorieGoal: s.calorieGoal === undefined || s.calorieGoal === null ? null : Math.round(s.calorieGoal),
    weightUnit: s.weightUnit as WeightUnit,
    distanceUnit: s.distanceUnit as DistanceUnit,
    theme,
  };

  // Foods
  if (!Array.isArray(raw.foods)) {
    return { ok: false, error: 'Backup "foods" must be an array.' };
  }
  const foods: FoodEntry[] = [];
  for (let i = 0; i < raw.foods.length; i++) {
    const item = raw.foods[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Food entry at index ${i} is not an object.` };
    }
    const name = sanitizeText(item.name, 140);
    if (!name) {
      return { ok: false, error: `Food entry at index ${i} is missing a valid name.` };
    }
    if (typeof item.date !== 'string' || !isValidDateKey(item.date)) {
      return { ok: false, error: `Food entry "${name}" has an invalid date.` };
    }
    if (!MEAL_TYPES.includes(item.meal as MealType)) {
      return { ok: false, error: `Food entry "${name}" has an invalid meal type.` };
    }
    if (!isFiniteNonNeg(item.baseCalories)) {
      return { ok: false, error: `Food entry "${name}" has invalid calories.` };
    }
    if (!isFinitePos(item.servings)) {
      return { ok: false, error: `Food entry "${name}" has invalid servings.` };
    }
    if (
      !isOptionalNonNeg(item.baseProtein) ||
      !isOptionalNonNeg(item.baseCarbs) ||
      !isOptionalNonNeg(item.baseFat)
    ) {
      return { ok: false, error: `Food entry "${name}" has invalid macro values.` };
    }
    const createdAt = typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    const updatedAt = typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : createdAt;

    foods.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 120) : createId('food'),
      date: item.date,
      name,
      meal: item.meal as MealType,
      baseCalories: item.baseCalories,
      baseProtein: item.baseProtein ?? null,
      baseCarbs: item.baseCarbs ?? null,
      baseFat: item.baseFat ?? null,
      servings: item.servings,
      ...(typeof item.note === 'string' && item.note.trim() ? { note: item.note.trim().slice(0, 400) } : {}),
      createdAt,
      updatedAt,
    });
  }

  // Favorites
  if (!Array.isArray(raw.favorites)) {
    return { ok: false, error: 'Backup "favorites" must be an array.' };
  }
  const favorites: FavoriteFood[] = [];
  for (let i = 0; i < raw.favorites.length; i++) {
    const item = raw.favorites[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Favorite food at index ${i} is not an object.` };
    }
    const name = sanitizeText(item.name, 140);
    if (!name) {
      return { ok: false, error: `Favorite food at index ${i} is missing a valid name.` };
    }
    if (!MEAL_TYPES.includes(item.defaultMeal as MealType)) {
      return { ok: false, error: `Favorite food "${name}" has an invalid meal type.` };
    }
    if (!isFiniteNonNeg(item.calories)) {
      return { ok: false, error: `Favorite food "${name}" has invalid calories.` };
    }
    if (
      !isOptionalNonNeg(item.protein) ||
      !isOptionalNonNeg(item.carbs) ||
      !isOptionalNonNeg(item.fat)
    ) {
      return { ok: false, error: `Favorite food "${name}" has invalid macro values.` };
    }
    favorites.push({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 120) : createId('fav'),
      name,
      defaultMeal: item.defaultMeal as MealType,
      calories: item.calories,
      protein: item.protein ?? null,
      carbs: item.carbs ?? null,
      fat: item.fat ?? null,
      createdAt: typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now(),
    });
  }

  // Workouts
  if (!Array.isArray(raw.workouts)) {
    return { ok: false, error: 'Backup "workouts" must be an array.' };
  }
  const workouts: WorkoutEntry[] = [];
  for (let i = 0; i < raw.workouts.length; i++) {
    const item = raw.workouts[i];
    if (!isPlainObject(item)) {
      return { ok: false, error: `Workout entry at index ${i} is not an object.` };
    }
    if (typeof item.date !== 'string' || !isValidDateKey(item.date)) {
      return { ok: false, error: `Workout entry at index ${i} has an invalid date.` };
    }
    const createdAt = typeof item.createdAt === 'number' && Number.isFinite(item.createdAt) ? item.createdAt : Date.now();
    const updatedAt = typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : createdAt;

    if (item.type === 'strength') {
      const exercise = sanitizeText(item.exercise, 140);
      if (!exercise) {
        return { ok: false, error: `Strength workout at index ${i} is missing an exercise name.` };
      }
      if (!Array.isArray(item.sets) || item.sets.length === 0) {
        return { ok: false, error: `Strength workout "${exercise}" must include at least one set.` };
      }
      const sets: StrengthSet[] = [];
      for (let j = 0; j < item.sets.length; j++) {
        const st = item.sets[j];
        if (!isPlainObject(st)) {
          return { ok: false, error: `Set ${j + 1} in "${exercise}" is invalid.` };
        }
        if (typeof st.reps !== 'number' || !Number.isInteger(st.reps) || st.reps < 1) {
          return { ok: false, error: `Set ${j + 1} in "${exercise}" must have valid positive whole reps.` };
        }
        if (!isFiniteNonNeg(st.weightKg)) {
          return { ok: false, error: `Set ${j + 1} in "${exercise}" must have a non-negative weight.` };
        }
        sets.push({
          id: typeof st.id === 'string' && st.id.trim() ? st.id.trim().slice(0, 120) : createId('set'),
          reps: st.reps,
          weightKg: st.weightKg,
        });
      }
      const entry: StrengthWorkoutEntry = {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 120) : createId('wo'),
        date: item.date,
        type: 'strength',
        exercise,
        sets,
        ...(typeof item.note === 'string' && item.note.trim() ? { note: item.note.trim().slice(0, 400) } : {}),
        createdAt,
        updatedAt,
      };
      workouts.push(entry);
    } else if (item.type === 'cardio') {
      const activity = sanitizeText(item.activity, 140);
      if (!activity) {
        return { ok: false, error: `Cardio workout at index ${i} is missing an activity name.` };
      }
      if (!isFinitePos(item.durationMinutes)) {
        return { ok: false, error: `Cardio workout "${activity}" must have a positive duration.` };
      }
      if (!isOptionalNonNeg(item.distanceKm)) {
        return { ok: false, error: `Cardio workout "${activity}" has an invalid distance.` };
      }
      const entry: CardioWorkoutEntry = {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim().slice(0, 120) : createId('wo'),
        date: item.date,
        type: 'cardio',
        activity,
        durationMinutes: item.durationMinutes,
        distanceKm: item.distanceKm ?? null,
        ...(typeof item.note === 'string' && item.note.trim() ? { note: item.note.trim().slice(0, 400) } : {}),
        createdAt,
        updatedAt,
      };
      workouts.push(entry);
    } else {
      return { ok: false, error: `Workout entry at index ${i} has an unknown type.` };
    }
  }

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      settings,
      foods,
      favorites,
      workouts,
    },
  };
}

/**
 * Safely parses a JSON string into AppData using prototype-pollution guards.
 */
export function parseBackupJson(jsonText: string): ValidationResult | ValidationError {
  try {
    const parsed = JSON.parse(jsonText, (key, value) => {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        return undefined;
      }
      return value;
    });
    return validateAppData(parsed);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
}

export function normalizeKey(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseStrictNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^-?\d*(\.\d+)?$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function parseStrictInt(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  return Number.isSafeInteger(num) ? num : null;
}
