import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyColumnMapping,
  detectBankPreset,
  extractMerchant,
  fingerprintAll,
  fingerprintTransaction,
  normalizeTransaction,
  parseCsv,
  prepareImport,
  type NormalizedTransaction,
} from "@/lib/import";
import { parseAmountToCents, parseDate } from "@/lib/import/values";

const sample = (name: string) => readFileSync(join(__dirname, "../../sample-data", name), "utf8");

describe("parseAmountToCents", () => {
  it.each([
    ["12.50", 1250],
    ["-12.50", -1250],
    ["$1,234.56", 123456],
    ["(45.00)", -4500],
    ["45.00-", -4500],
    [".99", 99],
    ["7", 700],
  ])("parses %s", (input, expected) => {
    expect(parseAmountToCents(input)).toBe(expected);
  });

  it("returns null for blank or junk", () => {
    expect(parseAmountToCents("")).toBeNull();
    expect(parseAmountToCents("n/a")).toBeNull();
  });
});

describe("parseDate", () => {
  it("reads each supported order as midnight UTC", () => {
    const expected = Date.UTC(2026, 10, 3);
    expect(parseDate("2026-11-03", "YMD")?.getTime()).toBe(expected);
    expect(parseDate("11/3/2026", "MDY")?.getTime()).toBe(expected);
    expect(parseDate("03/11/2026", "DMY")?.getTime()).toBe(expected);
  });

  it("rejects impossible dates instead of rolling them over", () => {
    expect(parseDate("02/30/2026", "MDY")).toBeNull();
    expect(parseDate("2026-13-01", "YMD")).toBeNull();
    expect(parseDate("not a date", "YMD")).toBeNull();
  });
});

describe("parseCsv", () => {
  it("uses the header row when there is one", () => {
    const csv = parseCsv(sample("rbc-chequing.csv"));
    expect(csv.hasHeaderRow).toBe(true);
    expect(csv.headers).toContain("Description 1");
    expect(csv.rows).toHaveLength(15);
  });

  it("detects headerless files and names the columns", () => {
    const csv = parseCsv(sample("td-visa.csv"));
    expect(csv.hasHeaderRow).toBe(false);
    expect(csv.headers).toEqual(["Column 1", "Column 2", "Column 3", "Column 4", "Column 5"]);
    expect(csv.rows).toHaveLength(15);
  });

  it("strips a byte-order mark and blank lines", () => {
    const csv = parseCsv("﻿Date,Amount\n2026-01-01,5.00\n\n");
    expect(csv.headers).toEqual(["Date", "Amount"]);
    expect(csv.rows).toHaveLength(1);
  });
});

describe("bank presets", () => {
  it.each([
    ["rbc-chequing.csv", "RBC"],
    ["td-visa.csv", "TD"],
    ["scotiabank-savings.csv", "SCOTIABANK"],
  ])("recognises %s as %s", (file, bank) => {
    const csv = parseCsv(sample(file));
    expect(detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])?.id).toBe(bank);
  });

  it("recognises a headerless CIBC layout", () => {
    const csv = parseCsv(
      "2026-11-01,CAFE,4.50,,4500********1234\n2026-11-02,REFUND,,4.50,4500********1234",
    );
    expect(detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])?.id).toBe("CIBC");
  });

  it("returns undefined for an unknown layout", () => {
    const csv = parseCsv("When,What,How much\n2026-11-01,Thing,5.00");
    expect(detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])).toBeUndefined();
  });
});

describe("full pipeline on the sample files", () => {
  it.each(["rbc-chequing.csv", "td-visa.csv", "scotiabank-savings.csv"])(
    "imports every row of %s without errors",
    (file) => {
      const csv = parseCsv(sample(file));
      const preset = detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])!;
      const result = prepareImport(csv, preset.mapping);
      expect(result.errors).toEqual([]);
      expect(result.transactions).toHaveLength(15);
    },
  );

  it("turns TD debit/credit columns into signed cents", () => {
    const csv = parseCsv(sample("td-visa.csv"));
    const preset = detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])!;
    const { transactions } = prepareImport(csv, preset.mapping);
    expect(transactions[0].amountCents).toBe(-450); // purchase
    expect(transactions[7].amountCents).toBe(50000); // payment received
  });

  it("joins RBC's two description columns", () => {
    const csv = parseCsv(sample("rbc-chequing.csv"));
    const preset = detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])!;
    const { transactions } = prepareImport(csv, preset.mapping);
    expect(transactions[2].description).toBe("POS PURCHASE MAPLE LEAF GROCER #0423 TORONTO ON");
    expect(transactions[2].merchant).toBe("Maple Leaf Grocer Toronto");
  });

  it("throws a clear error when the mapping's columns are missing", () => {
    const csv = parseCsv("When,What,How much\n2026-11-01,Thing,5.00");
    const rbc = detectBankPreset(
      ...(() => {
        const r = parseCsv(sample("rbc-chequing.csv"));
        return [r.headers, r.hasHeaderRow, r.rows[0]] as const;
      })(),
    )!;
    expect(() => prepareImport(csv, rbc.mapping)).toThrow(/missing column/);
  });
});

describe("normalizeTransaction", () => {
  const base = { rowNumber: 4, date: "2026-11-01", description: "CAFE", amount: "-4.50" };

  it("reports the row number and reason for bad rows", () => {
    expect(normalizeTransaction({ ...base, date: "soon" }, "YMD")).toEqual({
      ok: false,
      rowNumber: 4,
      error: 'Unreadable date "soon"',
    });
    expect(normalizeTransaction({ ...base, amount: "" }, "YMD").ok).toBe(false);
    expect(normalizeTransaction({ ...base, amount: "0.00" }, "YMD").ok).toBe(false);
    expect(normalizeTransaction({ ...base, description: "  " }, "YMD").ok).toBe(false);
  });
});

describe("applyColumnMapping", () => {
  it("can invert a signed column (cards that export purchases as positive)", () => {
    const [row] = applyColumnMapping([{ D: "2026-11-01", T: "SHOP", A: "10.00" }], {
      date: "D",
      dateFormat: "YMD",
      description: ["T"],
      amount: { kind: "signed", column: "A", invert: true },
    });
    expect(row.amount).toBe("-10.00");
  });
});

describe("extractMerchant", () => {
  it.each([
    ["POS PURCHASE MAPLE LEAF GROCER #0423 TORONTO ON", "Maple Leaf Grocer Toronto"],
    ["PRE-AUTHORIZED DEBIT STREAMFLIX.COM", "Streamflix.com"],
    ["VISA DEBIT PURCHASE 123456 CORNER STORE", "Corner Store"],
  ])("%s -> %s", (input, expected) => {
    expect(extractMerchant(input)).toBe(expected);
  });
});

describe("fingerprints", () => {
  const coffee: NormalizedTransaction = {
    date: new Date(Date.UTC(2026, 10, 2)),
    description: "BEAN THERE CAFE",
    merchant: "Bean There Cafe",
    amountCents: -450,
  };

  it("is stable and ignores case/spacing differences in the description", () => {
    const a = fingerprintTransaction(coffee);
    const b = fingerprintTransaction({ ...coffee, description: "bean  there cafe" });
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });

  it("keeps two identical same-day purchases distinct", () => {
    const [first, second] = fingerprintAll([coffee, { ...coffee }]);
    expect(first).not.toBe(second);
  });

  it("gives the same fingerprints when the same file is imported again", () => {
    const csv = parseCsv(sample("td-visa.csv"));
    const preset = detectBankPreset(csv.headers, csv.hasHeaderRow, csv.rows[0])!;
    const once = fingerprintAll(prepareImport(csv, preset.mapping).transactions);
    const again = fingerprintAll(prepareImport(csv, preset.mapping).transactions);
    expect(again).toEqual(once);
    expect(new Set(once).size).toBe(15); // the two 11/02 coffees are both kept
  });
});
