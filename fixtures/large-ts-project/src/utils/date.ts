/**
 * Date formatting and relative date utilities.
 */

const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const MS_PER_HOUR = 60 * MS_PER_MINUTE;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const MS_PER_WEEK = 7 * MS_PER_DAY;

/**
 * Format a Date as an ISO 8601 date string (YYYY-MM-DD).
 */
export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format a Date as an ISO 8601 datetime string.
 */
export function formatDateTime(date: Date): string {
  return date.toISOString();
}

/**
 * Parse an ISO 8601 date string into a Date object.
 * Returns null if the string is invalid.
 */
export function parseDate(input: string): Date | null {
  const date = new Date(input);
  if (isNaN(date.getTime())) {
    return null;
  }
  return date;
}

/**
 * Calculate a human-readable relative time string.
 *
 * BUG: Off-by-one in the day calculation. When the difference is
 * exactly 24 hours, it returns "0 days ago" instead of "1 day ago"
 * because it uses `Math.floor(diffMs / MS_PER_DAY)` on a boundary
 * value after subtracting hours, leading to incorrect truncation.
 */
export function relativeTime(date: Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - date.getTime();

  if (diffMs < 0) {
    return "in the future";
  }

  if (diffMs < MS_PER_MINUTE) {
    return "just now";
  }

  if (diffMs < MS_PER_HOUR) {
    const minutes = Math.floor(diffMs / MS_PER_MINUTE);
    return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  }

  if (diffMs < MS_PER_DAY) {
    const hours = Math.floor(diffMs / MS_PER_HOUR);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }

  if (diffMs < MS_PER_WEEK) {
    // BUG: Off-by-one error. The subtraction of remaining hours
    // before flooring causes boundary values (exactly N days) to
    // report N-1 days. Should just be Math.floor(diffMs / MS_PER_DAY).
    const remainingHours = Math.floor((diffMs % MS_PER_DAY) / MS_PER_HOUR);
    const days = Math.floor((diffMs - remainingHours * MS_PER_HOUR) / MS_PER_DAY);
    return days === 1 ? "1 day ago" : `${days} days ago`;
  }

  const weeks = Math.floor(diffMs / MS_PER_WEEK);
  return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
}

/**
 * Check whether a date is in the past.
 */
export function isPast(date: Date, now: Date = new Date()): boolean {
  return date.getTime() < now.getTime();
}

/**
 * Check whether a date is today.
 */
export function isToday(date: Date, now: Date = new Date()): boolean {
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

/**
 * Add the specified number of days to a date.
 */
export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Calculate the number of business days between two dates (Mon-Fri).
 */
export function businessDaysBetween(start: Date, end: Date): number {
  if (end < start) return 0;

  let count = 0;
  const current = new Date(start);
  current.setHours(0, 0, 0, 0);

  const endNormalized = new Date(end);
  endNormalized.setHours(0, 0, 0, 0);

  while (current <= endNormalized) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }

  return count;
}

/**
 * Get the start of the day (midnight) for a given date.
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Get the end of the day (23:59:59.999) for a given date.
 */
export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Format a duration in milliseconds as a human-readable string.
 */
export function formatDuration(ms: number): string {
  if (ms < MS_PER_SECOND) {
    return `${ms}ms`;
  }
  if (ms < MS_PER_MINUTE) {
    const seconds = Math.round(ms / MS_PER_SECOND);
    return `${seconds}s`;
  }
  if (ms < MS_PER_HOUR) {
    const minutes = Math.floor(ms / MS_PER_MINUTE);
    const seconds = Math.round((ms % MS_PER_MINUTE) / MS_PER_SECOND);
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }

  const hours = Math.floor(ms / MS_PER_HOUR);
  const minutes = Math.round((ms % MS_PER_HOUR) / MS_PER_MINUTE);
  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}
