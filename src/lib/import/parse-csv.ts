import Papa from "papaparse";
import { looksLikeAmount, looksLikeDate } from "./values";
import type { ParsedCsv, RawRow } from "./types";

/**
 * Parses CSV text into rows keyed by column name.
 *
 * Some banks (TD, CIBC) export *without* a header row. We detect that by checking
 * whether the first row already contains a date or an amount; if so, we name the
 * columns "Column 1", "Column 2", ... and treat the first row as data.
 */
export function parseCsv(text: string): ParsedCsv {
  const result = Papa.parse<string[]>(text.replace(/^﻿/, ""), {
    skipEmptyLines: "greedy",
  });
  const grid = result.data.map((row) => row.map((cell) => cell.trim()));
  if (grid.length === 0) return { headers: [], rows: [], hasHeaderRow: false };

  const width = Math.max(...grid.map((r) => r.length));
  const first = grid[0];
  const hasHeaderRow = !first.some((cell) => looksLikeDate(cell) || looksLikeAmount(cell));

  const headers = hasHeaderRow
    ? uniqueHeaders(first, width)
    : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);

  const dataRows = hasHeaderRow ? grid.slice(1) : grid;
  const rows: RawRow[] = dataRows.map((cells) =>
    Object.fromEntries(headers.map((h, i) => [h, cells[i] ?? ""])),
  );
  return { headers, rows, hasHeaderRow };
}

/** Fills blank header cells and de-duplicates repeated names ("Amount", "Amount 2"). */
function uniqueHeaders(raw: string[], width: number): string[] {
  const seen = new Map<string, number>();
  return Array.from({ length: width }, (_, i) => {
    const base = raw[i] || `Column ${i + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base} ${count}`;
  });
}
