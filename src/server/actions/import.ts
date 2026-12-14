"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  BANK_PRESETS,
  type ColumnMapping,
  columnMappingSchema,
  detectBankPreset,
  missingColumns,
  parseCsv,
  prepareImport,
} from "@/lib/import";
import { importTransactions } from "@/lib/import/import-transactions";
import { type CategorizeSummary, categorizeBatch } from "@/lib/categorize/categorize-batch";

const MAX_FILE_BYTES = 4 * 1024 * 1024;

export type ImportState =
  | { status: "idle" }
  | { status: "error"; error: string }
  | { status: "needsMapping"; fileName: string; headers: string[]; sampleRows: string[][] }
  | {
      status: "done";
      fileName: string;
      formatLabel: string;
      inserted: number;
      skipped: number;
      errors: { rowNumber: number; error: string }[];
      categorized: CategorizeSummary;
    };

const importSchema = z.object({
  accountId: z.string().min(1, "Choose an account."),
  bank: z.enum(["AUTO", "CUSTOM", ...BANK_PRESETS.map((p) => p.id)]).default("AUTO"),
  /** JSON-encoded ColumnMapping, only sent when bank = CUSTOM. */
  mapping: z.string().optional(),
  file: z
    .instanceof(File, { message: "Choose a CSV file." })
    .refine((f) => f.size > 0, "That file is empty.")
    .refine((f) => f.size <= MAX_FILE_BYTES, "Files must be 4 MB or smaller.")
    .refine((f) => /\.csv$/i.test(f.name) || f.type === "text/csv", "Upload a .csv file."),
});

/**
 * Imports one bank CSV into one of the user's accounts.
 * Flow: validate -> parse -> pick a column mapping -> normalize -> save (skipping duplicates).
 */
export async function importCsvAction(
  _prev: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const userId = await requireUser();

  const parsed = importSchema.safeParse({
    accountId: formData.get("accountId") ?? "",
    bank: formData.get("bank") || undefined,
    mapping: formData.get("mapping") || undefined,
    file: formData.get("file"),
  });
  if (!parsed.success) return { status: "error", error: parsed.error.issues[0].message };
  const { accountId, bank, file } = parsed.data;

  const account = await db.financialAccount.findFirst({ where: { id: accountId, userId } });
  if (!account) return { status: "error", error: "Account not found." };

  const csv = parseCsv(await file.text());
  if (csv.rows.length === 0) return { status: "error", error: "No rows found in that file." };

  // ── Pick the column mapping ────────────────────────────────────────────────
  let mapping: ColumnMapping | undefined;
  let formatLabel = "";

  if (bank === "CUSTOM") {
    const custom = columnMappingSchema.safeParse(safeJson(parsed.data.mapping));
    if (!custom.success)
      return { status: "error", error: "Finish choosing which column is which." };
    mapping = custom.data;
    formatLabel = "Custom mapping";
  } else if (bank !== "AUTO") {
    const preset = BANK_PRESETS.find((p) => p.id === bank)!;
    mapping = preset.mapping;
    formatLabel = preset.label;
  } else {
    const saved = columnMappingSchema.safeParse(account.columnMapping);
    if (saved.success && missingColumns(csv.headers, saved.data).length === 0) {
      mapping = saved.data;
      formatLabel = "Saved format for this account";
    } else {
      const preset = detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0]);
      if (preset) {
        mapping = preset.mapping;
        formatLabel = `${preset.label} (detected)`;
      }
    }
  }

  if (!mapping || missingColumns(csv.headers, mapping).length > 0) {
    // We don't recognise this layout: ask the user to map the columns once.
    return {
      status: "needsMapping",
      fileName: file.name,
      headers: csv.headers,
      sampleRows: csv.rows.slice(0, 5).map((r) => csv.headers.map((h) => r[h] ?? "")),
    };
  }

  // ── Normalize and save ─────────────────────────────────────────────────────
  const prepared = prepareImport(csv, mapping);
  if (prepared.transactions.length === 0) {
    const first = prepared.errors[0];
    return {
      status: "error",
      error: `None of the rows could be read${first ? ` (line ${first.rowNumber}: ${first.error})` : ""}. Is the right bank selected?`,
    };
  }

  const result = await importTransactions(userId, accountId, prepared.transactions, {
    fileName: file.name,
    rowCount: prepared.rowCount,
  });

  // Categorize the new rows: rules first, then AI (if OPENAI_API_KEY is set).
  const categorized = await categorizeBatch(userId, result.insertedIds);

  // Remember this layout so the next upload for this account just works.
  await db.financialAccount.update({ where: { id: accountId }, data: { columnMapping: mapping } });

  revalidatePath("/", "layout");
  return {
    status: "done",
    fileName: file.name,
    formatLabel,
    inserted: result.inserted,
    skipped: result.skipped,
    errors: prepared.errors.slice(0, 20),
    categorized,
  };
}

function safeJson(text: string | undefined): unknown {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
}
