import "server-only";
import { db } from "@/lib/db";
import { fingerprintAll } from "./fingerprint";
import type { ImportResult, NormalizedTransaction } from "./types";

/**
 * Saves normalized transactions to one of the user's accounts, skipping any that
 * were already imported (same account + fingerprint). Records an ImportBatch with
 * the counts. Everything happens in one database transaction: all or nothing.
 *
 * @throws if the account doesn't exist or doesn't belong to this user.
 */
export async function importTransactions(
  userId: string,
  accountId: string,
  transactions: NormalizedTransaction[],
  options: { fileName: string; rowCount?: number },
): Promise<ImportResult> {
  const fingerprints = fingerprintAll(transactions);

  return db.$transaction(async (tx) => {
    const account = await tx.financialAccount.findFirst({
      where: { id: accountId, userId },
      select: { id: true },
    });
    if (!account) throw new Error("Account not found.");

    const batch = await tx.importBatch.create({
      data: {
        userId,
        financialAccountId: accountId,
        fileName: options.fileName,
        rowCount: options.rowCount ?? transactions.length,
        insertedCount: 0,
        skippedCount: 0,
      },
    });

    // skipDuplicates: Postgres silently ignores rows that break the
    // (financialAccountId, fingerprint) unique rule, i.e. ones we already have.
    const created = await tx.transaction.createManyAndReturn({
      data: transactions.map((t, i) => ({
        userId,
        financialAccountId: accountId,
        importBatchId: batch.id,
        date: t.date,
        description: t.description,
        merchant: t.merchant,
        amountCents: t.amountCents,
        fingerprint: fingerprints[i],
      })),
      skipDuplicates: true,
      select: { id: true },
    });

    const inserted = created.length;
    const skipped = transactions.length - inserted;
    await tx.importBatch.update({
      where: { id: batch.id },
      data: { insertedCount: inserted, skippedCount: skipped },
    });

    return { batchId: batch.id, inserted, skipped, insertedIds: created.map((c) => c.id) };
  });
}
