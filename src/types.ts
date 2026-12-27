export type TabId = 'today' | 'food' | 'workout' | 'history' | 'settings';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type WeightUnit = 'lb' | 'kg';

export type DistanceUnit = 'mi' | 'km';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserSettings {
  calorieGoal: number | null;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
  theme: ThemePreference;
}

export interface FoodEntry {
  id: string;
  date: string; // YYYY-MM-DD (local date)
  name: string;
  meal: MealType;
  /** Per-serving calories (allows 0 for explicit zero-calorie logs) */
  baseCalories: number;
  baseProtein: number | null;
  baseCarbs: number | null;
  baseFat: number | null;
  servings: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface FavoriteFood {
  id: string;
  name: string;
  defaultMeal: MealType;
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  createdAt: number;
}

export interface StrengthSet {
  id: string;
  reps: number;
  /** Stored canonically in kilograms (full precision) to prevent toggle rounding drift */
  weightKg: number;
}

export interface StrengthWorkoutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'strength';
  exercise: string;
  sets: StrengthSet[];
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CardioWorkoutEntry {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'cardio';
  activity: string;
  durationMinutes: number;
  /** Stored canonically in kilometers (full precision) to prevent toggle rounding drift */
  distanceKm: number | null;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export type WorkoutEntry = StrengthWorkoutEntry | CardioWorkoutEntry;

export interface AppData {
  schemaVersion: 1;
  settings: UserSettings;
  foods: FoodEntry[];
  favorites: FavoriteFood[];
  workouts: WorkoutEntry[];
}

export interface StrengthDraftSet {
  id: string;
  reps: string;
  weight: string;
}

export interface StrengthDraft {
  exercise: string;
  sets: StrengthDraftSet[];
  note: string;
  /** Unit that the string numbers in `sets` currently represent */
  unit: WeightUnit;
}

export interface CardioDraft {
  activity: string;
  durationMinutes: string;
  distance: string;
  note: string;
  /** Unit that the string number in `distance` currently represents */
  unit: DistanceUnit;
}

export interface FoodDraft {
  name: string;
  meal: MealType;
  calories: string;
  protein: string;
  carbs: string;
  fat: string;
  servings: number;
  note: string;
  saveFavorite: boolean;
}

export interface UndoToastState {
  id: string;
  message: string;
  onUndo?: () => void;
}
