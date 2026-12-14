/**
 * Month helpers. A "month key" is the text "2026-11". Months are always handled
 * in UTC so that a transaction dated Nov 30 never slides into December.
 */

export function isMonthKey(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** Midnight UTC on the first day of the month, e.g. "2026-11" -> 2026-11-01T00:00Z. */
export function monthStart(key: string): Date {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

/** "2026-11" for any date in November 2026 (UTC). */
export function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Shifts a month key by n months (negative = earlier). */
export function addMonths(key: string, n: number): string {
  const d = monthStart(key);
  return monthKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

/** [first day of month, first day of next month) for database range queries. */
export function monthRange(key: string): { gte: Date; lt: Date } {
  return { gte: monthStart(key), lt: monthStart(addMonths(key, 1)) };
}

/** "November 2026" (or "Nov" with style "short"). */
export function monthLabel(key: string, style: "long" | "short" = "long"): string {
  return monthStart(key).toLocaleDateString("en-CA", {
    month: style,
    ...(style === "long" && { year: "numeric" }),
    timeZone: "UTC",
  });
}

/** The last `count` month keys ending at `end`, oldest first. */
export function monthsEndingAt(end: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(end, i - (count - 1)));
}
