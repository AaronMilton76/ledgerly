/**
 * Money helpers. Ledgerly stores every amount as an integer number of cents
 * (e.g. 1234 = $12.34) so arithmetic is always exact. Negative = spending.
 */

const cadFormatter = new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" });

/** Formats integer cents as Canadian dollars, e.g. -1234 -> "-$12.34". */
export function formatCents(cents: number): string {
  return cadFormatter.format(cents / 100);
}

/** Converts a dollar amount typed by a user (e.g. "12.5") to cents (1250). Returns null if invalid. */
export function dollarsToCents(input: string): number | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "");
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const negative = cleaned.startsWith("-");
  const [whole, fraction = ""] = cleaned.replace("-", "").split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return negative ? -cents : cents;
}
