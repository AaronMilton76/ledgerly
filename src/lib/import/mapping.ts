import { parseAmountToCents } from "./values";
import type { ColumnMapping, MappedRow, RawRow } from "./types";

/** Lists the columns a mapping needs that the file doesn't have (empty = OK). */
export function missingColumns(headers: string[], mapping: ColumnMapping): string[] {
  const needed = [
    mapping.date,
    ...mapping.description,
    ...(mapping.amount.kind === "signed"
      ? [mapping.amount.column]
      : [mapping.amount.debit, mapping.amount.credit]),
  ];
  return [...new Set(needed)].filter((c) => !headers.includes(c));
}

/**
 * Converts bank-specific rows into Ledgerly's shape (still text). Debit/credit
 * columns become one signed amount: debit 12.50 -> "-12.50", credit 5 -> "5.00".
 * `firstDataLine` is the file line of rows[0] (2 when there's a header row).
 */
export function applyColumnMapping(
  rows: RawRow[],
  mapping: ColumnMapping,
  firstDataLine = 1,
): MappedRow[] {
  return rows.map((row, i) => ({
    rowNumber: firstDataLine + i,
    date: row[mapping.date] ?? "",
    description: mapping.description
      .map((c) => row[c] ?? "")
      .filter(Boolean)
      .join(" "),
    amount: mappedAmount(row, mapping.amount),
  }));
}

function mappedAmount(row: RawRow, amount: ColumnMapping["amount"]): string {
  let cents: number | null;
  if (amount.kind === "signed") {
    cents = parseAmountToCents(row[amount.column] ?? "");
    if (cents !== null && amount.invert) cents = -cents;
  } else {
    const debit = parseAmountToCents(row[amount.debit] ?? "");
    const credit = parseAmountToCents(row[amount.credit] ?? "");
    cents = debit === null && credit === null ? null : (credit ?? 0) - Math.abs(debit ?? 0);
  }
  if (cents === null) return "";
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
