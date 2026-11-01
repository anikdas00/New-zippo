/**
 * Precision formatting utilities for Zippo Refill Tracker.
 * Rules:
 * - Dates format like: '16 Oct 2026'
 * - Times format like: '9:30 PM' (12-hour)
 * - Safe numeric handling: never display NaN, Infinity, or negative values where inappropriate
 * - Tabular currency and percentage output
 */

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

/**
 * Safely parse any input into a valid Date object. Returns null if invalid.
 */
export function parseSafeDate(input: string | number | Date | undefined | null): Date | null {
  if (!input) return null;
  const d = new Date(input);
  if (isNaN(d.getTime())) return null;
  return d;
}

/**
 * Format a date as: "16 Oct 2026"
 */
export function formatDisplayDate(input: string | number | Date | undefined | null, fallback = '—'): string {
  const d = parseSafeDate(input);
  if (!d) return fallback;
  const day = d.getDate();
  const month = MONTHS_SHORT[d.getMonth()];
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

/**
 * Format a date as month and day: "16 Oct"
 */
export function formatShortDate(input: string | number | Date | undefined | null, fallback = '—'): string {
  const d = parseSafeDate(input);
  if (!d) return fallback;
  const day = d.getDate();
  const month = MONTHS_SHORT[d.getMonth()];
  return `${day} ${month}`;
}

/**
 * Format month and year: "October 2026"
 */
export function formatMonthYear(input: string | number | Date | undefined | null, fallback = '—'): string {
  const d = parseSafeDate(input);
  if (!d) return fallback;
  return `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format time in 12-hour format: "9:30 PM"
 */
export function formatDisplayTime(input: string | number | Date | undefined | null, fallback = '—'): string {
  const d = parseSafeDate(input);
  if (!d) return fallback;
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12;
  hours = hours ? hours : 12; // '0' should be '12'
  return `${hours}:${minutes} ${ampm}`;
}

/**
 * Format both date and time: "16 Oct 2026, 9:30 PM"
 */
export function formatDateTime(input: string | number | Date | undefined | null, fallback = '—'): string {
  const d = parseSafeDate(input);
  if (!d) return fallback;
  return `${formatDisplayDate(d)}, ${formatDisplayTime(d)}`;
}

/**
 * Ensure a numeric value is non-NaN, finite, and strictly non-negative (unless allowNegative is true).
 */
export function safeNumber(value: unknown, fallback = 0, allowNegative = false): number {
  if (typeof value !== 'number' || isNaN(value) || !isFinite(value)) {
    return fallback;
  }
  if (!allowNegative && value < 0) {
    return 0;
  }
  return value;
}

/**
 * Format a number cleanly with decimal truncation without showing NaN or Infinity
 */
export function formatSafeNumber(value: unknown, decimals = 1, fallback = 0): string {
  const num = safeNumber(value, fallback);
  if (decimals === 0 || Math.floor(num) === num) {
    return num.toFixed(0);
  }
  return num.toFixed(decimals);
}

/**
 * Format currency with default symbol '৳' (Bengali Taka) or configured symbol
 */
export function formatCurrency(amount: unknown, symbol = '৳', decimals = 2): string {
  const num = safeNumber(amount, 0);
  return `${symbol}${num.toFixed(decimals)}`;
}
