import { z } from "zod";

/** One CSV row: column name -> cell text. Headerless files get "Column 1", "Column 2", ... */
export type RawRow = Record<string, string>;

export type ParsedCsv = {
  headers: string[];
  rows: RawRow[];
  /** False when the file had no header row and we generated column names. */
  hasHeaderRow: boolean;
};

/** How dates are written in the file. Separators (/, -, .) don't matter. */
export const DATE_FORMATS = ["YMD", "MDY", "DMY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/**
 * Describes how one bank's CSV columns map onto Ledgerly's fields.
 * Saved on the FinancialAccount (columnMapping) so each account remembers its format.
 */
export const columnMappingSchema = z.object({
  date: z.string().min(1),
  dateFormat: z.enum(DATE_FORMATS),
  /** One or more columns joined with a space (RBC splits descriptions over two). */
  description: z.array(z.string().min(1)).min(1),
  amount: z.discriminatedUnion("kind", [
    /** One column where negative = money out. `invert` flips it (some credit cards). */
    z.object({ kind: z.literal("signed"), column: z.string().min(1), invert: z.boolean() }),
    /** Separate "money out" and "money in" columns, both written as positive numbers. */
    z.object({
      kind: z.literal("debitCredit"),
      debit: z.string().min(1),
      credit: z.string().min(1),
    }),
  ]),
});
export type ColumnMapping = z.infer<typeof columnMappingSchema>;

/** A row after mapping: still text, but in Ledgerly's shape. */
export type MappedRow = {
  /** 1-based line number in the original file, for error messages. */
  rowNumber: number;
  date: string;
  description: string;
  /** Signed amount text, negative = spending (e.g. "-12.50"). */
  amount: string;
};

/** A clean transaction ready to save. */
export type NormalizedTransaction = {
  /** Midnight UTC on the transaction's calendar day. */
  date: Date;
  description: string;
  merchant: string;
  /** Integer cents, negative = spending. */
  amountCents: number;
};

export type NormalizeResult =
  | { ok: true; transaction: NormalizedTransaction }
  | { ok: false; rowNumber: number; error: string };

export type ImportResult = {
  batchId: string;
  inserted: number;
  skipped: number;
  insertedIds: string[];
};
