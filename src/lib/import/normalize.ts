import { parseAmountToCents, parseDate } from "./values";
import type { DateFormat, MappedRow, NormalizeResult } from "./types";

/**
 * Validates a mapped row and converts it to a clean transaction:
 * a real Date, integer cents, a tidy description and a readable merchant name.
 */
export function normalizeTransaction(row: MappedRow, dateFormat: DateFormat): NormalizeResult {
  const date = parseDate(row.date, dateFormat);
  if (!date) return { ok: false, rowNumber: row.rowNumber, error: `Unreadable date "${row.date}"` };

  const amountCents = parseAmountToCents(row.amount);
  if (amountCents === null)
    return { ok: false, rowNumber: row.rowNumber, error: "Missing or unreadable amount" };
  if (amountCents === 0) return { ok: false, rowNumber: row.rowNumber, error: "Amount is zero" };

  const description = row.description.replace(/\s+/g, " ").trim();
  if (!description) return { ok: false, rowNumber: row.rowNumber, error: "Missing description" };

  return {
    ok: true,
    transaction: { date, description, amountCents, merchant: extractMerchant(description) },
  };
}

// Banks prefix descriptions with how you paid; that isn't part of the merchant's name.
const PAYMENT_PREFIXES =
  /^(POS PURCHASE|POS|PURCHASE|DEBIT CARD PURCHASE|VISA DEBIT( PURCHASE)?|INTERAC( PURCHASE)?|PRE-AUTHORIZED( DEBIT)?|PREAUTHORIZED|BILL PAYMENT|ONLINE BANKING|MISC PAYMENT|E-TRANSFER( SENT| RECEIVED)?|CONTACTLESS)\b[\s:-]*/i;

/**
 * Turns "POS PURCHASE MAPLE LEAF GROCER #0423 TORONTO ON" into "Maple Leaf Grocer Toronto".
 * Strips payment-method prefixes, store/reference numbers and province codes, then title-cases.
 */
export function extractMerchant(description: string): string {
  let s = description.toUpperCase();
  for (let i = 0; i < 2; i++) s = s.replace(PAYMENT_PREFIXES, "");
  s = s
    .replace(/#\s*\d+/g, " ") // store numbers like "#0423"
    .replace(/\b\d{4,}\b/g, " ") // long reference numbers
    .replace(/\b(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)\s*$/, " ") // trailing province code
    .replace(/[*_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!s) return description.trim();
  return s
    .toLowerCase()
    .replace(/(^|\s)([a-z])/g, (_, space: string, c: string) => space + c.toUpperCase())
    .slice(0, 80);
}
