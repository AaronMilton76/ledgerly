import { createHash } from "node:crypto";
import { toIsoDate } from "./values";
import type { NormalizedTransaction } from "./types";

/**
 * A stable ID for "this transaction" used to skip duplicates when overlapping
 * statements are imported. Built from date + amount + description, plus an
 * `occurrence` counter so two identical purchases on the same day (two $4.50
 * coffees) are both kept, while re-importing the same file still skips both.
 */
export function fingerprintTransaction(tx: NormalizedTransaction, occurrence = 0): string {
  const key = [
    toIsoDate(tx.date),
    tx.amountCents,
    tx.description.toUpperCase().replace(/\s+/g, " ").trim(),
    occurrence,
  ].join("|");
  return createHash("sha256").update(key).digest("hex");
}

/** Fingerprints a whole file, numbering repeats of identical transactions 0, 1, 2, ... */
export function fingerprintAll(txs: NormalizedTransaction[]): string[] {
  const seen = new Map<string, number>();
  return txs.map((tx) => {
    const base = fingerprintTransaction(tx, 0);
    const occurrence = seen.get(base) ?? 0;
    seen.set(base, occurrence + 1);
    return occurrence === 0 ? base : fingerprintTransaction(tx, occurrence);
  });
}
