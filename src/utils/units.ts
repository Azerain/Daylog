import { DistanceUnit, WeightUnit } from '../types';

/** Exact international avoirdupois pound in kilograms */
export const KG_PER_LB = 0.45359237;

/** Exact international mile in kilometers */
export const KM_PER_MI = 1.609344;

/**
 * Strips trailing zeroes after rounding to `decimals`.
 */
export function formatCleanNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '0';
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  // Avoid "-0"
  const safe = Object.is(rounded, -0) ? 0 : rounded;
  return safe.toFixed(decimals).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
}

export function roundTo(value: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Converts a display weight value in `unit` to canonical full-precision kilograms.
 */
export function toCanonicalKg(value: number, unit: WeightUnit): number {
  if (!Number.isFinite(value)) return 0;
  return unit === 'lb' ? value * KG_PER_LB : value;
}

/**
 * Converts canonical kilograms to the requested display unit (full precision).
 */
export function fromCanonicalKg(weightKg: number, unit: WeightUnit): number {
  if (!Number.isFinite(weightKg)) return 0;
  return unit === 'lb' ? weightKg / KG_PER_LB : weightKg;
}

/**
 * Formats canonical kg for UI display (rounded cleanly to 1 decimal place).
 */
export function formatWeight(weightKg: number, unit: WeightUnit): string {
  const val = fromCanonicalKg(weightKg, unit);
  return `${formatCleanNumber(val, 1)} ${unit}`;
}

/**
 * Converts a weight input string between lb and kg with canonical precision,
 * so flipping lb -> kg -> lb preserves the original integer/decimal cleanly.
 */
export function convertWeightInputString(raw: string, fromUnit: WeightUnit, toUnit: WeightUnit): string {
  if (fromUnit === toUnit) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return raw;
  const canonicalKg = toCanonicalKg(num, fromUnit);
  const converted = fromCanonicalKg(canonicalKg, toUnit);
  // Keep up to 2 decimals on string drafts if needed so double-toggling returns cleanly
  return formatCleanNumber(converted, 2);
}

/**
 * Converts a display distance value in `unit` to canonical full-precision kilometers.
 */
export function toCanonicalKm(value: number, unit: DistanceUnit): number {
  if (!Number.isFinite(value)) return 0;
  return unit === 'mi' ? value * KM_PER_MI : value;
}

/**
 * Converts canonical kilometers to the requested display unit (full precision).
 */
export function fromCanonicalKm(distanceKm: number, unit: DistanceUnit): number {
  if (!Number.isFinite(distanceKm)) return 0;
  return unit === 'mi' ? distanceKm / KM_PER_MI : distanceKm;
}

/**
 * Formats canonical km for UI display (up to 2 decimal places).
 */
export function formatDistance(distanceKm: number, unit: DistanceUnit): string {
  const val = fromCanonicalKm(distanceKm, unit);
  return `${formatCleanNumber(val, 2)} ${unit}`;
}

/**
 * Converts a distance input string between mi and km cleanly.
 */
export function convertDistanceInputString(raw: string, fromUnit: DistanceUnit, toUnit: DistanceUnit): string {
  if (fromUnit === toUnit) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return raw;
  const canonicalKm = toCanonicalKm(num, fromUnit);
  const converted = fromCanonicalKm(canonicalKm, toUnit);
  return formatCleanNumber(converted, 2);
}

/**
 * Formats calorie totals with thousands separators (e.g. 1,420).
 */
export function formatCalories(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value);
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString();
}

export function formatMacros(value: number): string {
  return formatCleanNumber(value, 1);
}

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '0 min';
  const rounded = Math.round(minutes * 10) / 10;
  if (rounded >= 60) {
    const h = Math.floor(rounded / 60);
    const m = Math.round(rounded - h * 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${formatCleanNumber(rounded, 1)} min`;
}

export function getFoodEntryCalories(entry: { baseCalories: number; servings: number }): number {
  return entry.baseCalories * entry.servings;
}

export function getFoodEntryMacro(base: number | null, servings: number): number | null {
  if (base === null || !Number.isFinite(base)) return null;
  return base * servings;
}
