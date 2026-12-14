import type { ColumnMapping } from "./types";

/**
 * Known Canadian bank CSV layouts. `matches` looks at the headers to recognise a file.
 * Headerless files (TD, CIBC) are recognised by their column count + shape instead.
 */
export type BankPreset = {
  id: "RBC" | "TD" | "SCOTIABANK" | "CIBC";
  label: string;
  mapping: ColumnMapping;
  matches: (headers: string[], hasHeaderRow: boolean, firstRow?: Record<string, string>) => boolean;
};

const has = (headers: string[], ...names: string[]) =>
  names.every((n) => headers.some((h) => h.toLowerCase() === n.toLowerCase()));

export const BANK_PRESETS: BankPreset[] = [
  {
    id: "RBC",
    label: "RBC Royal Bank",
    // Account Type, Account Number, Transaction Date, Cheque Number, Description 1, Description 2, CAD$, USD$
    mapping: {
      date: "Transaction Date",
      dateFormat: "MDY",
      description: ["Description 1", "Description 2"],
      amount: { kind: "signed", column: "CAD$", invert: false },
    },
    matches: (headers) => has(headers, "Transaction Date", "Description 1", "CAD$"),
  },
  {
    id: "SCOTIABANK",
    label: "Scotiabank",
    // Date, Description, Sub-description, Type of Transaction, Amount
    mapping: {
      date: "Date",
      dateFormat: "YMD",
      description: ["Description", "Sub-description"],
      amount: { kind: "signed", column: "Amount", invert: false },
    },
    matches: (headers) => has(headers, "Date", "Description", "Sub-description", "Amount"),
  },
  {
    id: "TD",
    label: "TD Canada Trust",
    // No header row: Date (MM/DD/YYYY), Description, Debit, Credit, Balance
    mapping: {
      date: "Column 1",
      dateFormat: "MDY",
      description: ["Column 2"],
      amount: { kind: "debitCredit", debit: "Column 3", credit: "Column 4" },
    },
    matches: (headers, hasHeaderRow, firstRow) =>
      !hasHeaderRow &&
      headers.length === 5 &&
      /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(firstRow?.["Column 1"] ?? ""),
  },
  {
    id: "CIBC",
    label: "CIBC",
    // No header row: Date (YYYY-MM-DD), Description, Debit, Credit, [Card number]
    mapping: {
      date: "Column 1",
      dateFormat: "YMD",
      description: ["Column 2"],
      amount: { kind: "debitCredit", debit: "Column 3", credit: "Column 4" },
    },
    matches: (headers, hasHeaderRow, firstRow) =>
      !hasHeaderRow &&
      (headers.length === 4 || headers.length === 5) &&
      /^\d{4}-\d{2}-\d{2}$/.test(firstRow?.["Column 1"] ?? ""),
  },
];

/** Returns the preset whose layout matches this file, or undefined if unknown. */
export function detectBankPreset(
  headers: string[],
  hasHeaderRow: boolean,
  firstRow?: Record<string, string>,
): BankPreset | undefined {
  return BANK_PRESETS.find((p) => p.matches(headers, hasHeaderRow, firstRow));
}
