import { dollarsToCents } from "@/lib/money";
import type { DateFormat } from "./types";

/**
 * Parses one bank amount cell into integer cents.
 * Handles "$1,234.56", "-12.5", "(12.50)" (accounting negative), "12.50-" and "".
 * Returns null for blank or unreadable cells.
 */
export function parseAmountToCents(text: string): number | null {
  let s = text.trim().replace(/[$\s]/g, "").replace(/^CAD/i, "");
  if (s === "") return null;
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }
  if (s.endsWith("-")) {
    negative = !negative;
    s = s.slice(0, -1);
  }
  if (s.startsWith("-")) {
    negative = !negative;
    s = s.slice(1);
  }
  if (s.startsWith(".")) s = `0${s}`;
  const cents = dollarsToCents(s);
  if (cents === null) return null;
  return negative ? -cents : cents;
}

/**
 * Parses a date cell in the given order (Y-M-D, M/D/Y or D/M/Y) into midnight UTC.
 * Returns null if the text isn't a real calendar date (e.g. 02/30/2026).
 */
export function parseDate(text: string, format: DateFormat): Date | null {
  const parts = text.trim().split(/[/.\-]/);
  if (parts.length !== 3 || parts.some((p) => !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  const [y, m, d] =
    format === "YMD"
      ? nums
      : format === "MDY"
        ? [nums[2], nums[0], nums[1]]
        : [nums[2], nums[1], nums[0]];
  if (y < 1900 || y > 2100) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  // Date.UTC "rolls over" invalid dates (Feb 30 -> Mar 2); reject those.
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return null;
  return date;
}

export function looksLikeDate(text: string): boolean {
  return /^\d{1,4}[/.\-]\d{1,2}[/.\-]\d{1,4}$/.test(text.trim());
}

export function looksLikeAmount(text: string): boolean {
  return /^\(?-?\$?-?[\d,]*\.\d{1,2}\)?-?$/.test(text.trim());
}

/** "2026-11-03" for a UTC-midnight date. */
export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
