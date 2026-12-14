import { applyColumnMapping, missingColumns } from "./mapping";
import { normalizeTransaction } from "./normalize";
import type { ColumnMapping, NormalizedTransaction, ParsedCsv } from "./types";

export type PreparedImport = {
  transactions: NormalizedTransaction[];
  /** Rows we couldn't read, with the file line number and why. */
  errors: { rowNumber: number; error: string }[];
  rowCount: number;
};

/** Runs the pure pipeline (map -> normalize) over a parsed file. No database access. */
export function prepareImport(csv: ParsedCsv, mapping: ColumnMapping): PreparedImport {
  const missing = missingColumns(csv.headers, mapping);
  if (missing.length > 0) {
    throw new Error(`This file is missing column(s): ${missing.join(", ")}`);
  }
  const mapped = applyColumnMapping(csv.rows, mapping, csv.hasHeaderRow ? 2 : 1);
  const transactions: NormalizedTransaction[] = [];
  const errors: PreparedImport["errors"] = [];
  for (const row of mapped) {
    const result = normalizeTransaction(row, mapping.dateFormat);
    if (result.ok) transactions.push(result.transaction);
    else errors.push({ rowNumber: result.rowNumber, error: result.error });
  }
  return { transactions, errors, rowCount: csv.rows.length };
}
