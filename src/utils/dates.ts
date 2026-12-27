const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Formats a Date object as a local YYYY-MM-DD string (never UTC ISO slice).
 */
export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Returns today's local YYYY-MM-DD key.
 */
export function getTodayKey(): string {
  return formatLocalDateKey(new Date());
}

/**
 * Strictly validates that a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidDateKey(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(year, month - 1, day, 12, 0, 0, 0);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

/**
 * Parses a YYYY-MM-DD key anchored at local noon (12:00) to avoid DST / timezone shifts.
 */
export function parseLocalDate(dateKey: string): Date {
  const match = DATE_RE.exec(dateKey);
  if (!match) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

/**
 * Shifts a YYYY-MM-DD key by `deltaDays` safely in local time via noon anchoring.
 */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseLocalDate(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDateKey(dt);
}

/**
 * Returns an ascending array of `count` local YYYY-MM-DD keys ending on `endDateKey`.
 */
export function getDateRangeKeys(endDateKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(shiftDateKey(endDateKey, -i));
  }
  return keys;
}

export function formatReadableDate(dateKey: string, includeYear = false): string {
  const dt = parseLocalDate(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function formatHeaderDate(dateKey: string): { primary: string; secondary: string } {
  const today = getTodayKey();
  const yesterday = shiftDateKey(today, -1);
  const tomorrow = shiftDateKey(today, 1);
  const full = formatReadableDate(dateKey, dateKey.slice(0, 4) !== today.slice(0, 4));
  if (dateKey === today) {
    return { primary: 'Today', secondary: full };
  }
  if (dateKey === yesterday) {
    return { primary: 'Yesterday', secondary: full };
  }
  if (dateKey === tomorrow) {
    return { primary: 'Tomorrow', secondary: full };
  }
  const dt = parseLocalDate(dateKey);
  const weekday = dt.toLocaleDateString(undefined, { weekday: 'long' });
  const rest = dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(dateKey.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}),
  });
  return { primary: weekday, secondary: rest };
}

export function formatShortAxisDate(dateKey: string): string {
  const dt = parseLocalDate(dateKey);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function formatWeekdayInitial(dateKey: string): string {
  const dt = parseLocalDate(dateKey);
  return dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2);
}

export function formatDayNumber(dateKey: string): string {
  return String(parseLocalDate(dateKey).getDate());
}
