import { describe, expect, it } from "vitest";
import { dollarsToCents, formatCents } from "@/lib/money";

describe("formatCents", () => {
  it("formats positive and negative amounts as CAD", () => {
    expect(formatCents(1234)).toBe("$12.34");
    expect(formatCents(-500)).toBe("-$5.00");
    expect(formatCents(0)).toBe("$0.00");
  });
});

describe("dollarsToCents", () => {
  it("parses common inputs without floating-point error", () => {
    expect(dollarsToCents("12.5")).toBe(1250);
    expect(dollarsToCents("$1,234.56")).toBe(123456);
    expect(dollarsToCents("-0.10")).toBe(-10);
    expect(dollarsToCents("0.29")).toBe(29); // 0.29 * 100 would be 28.999… with floats
  });

  it("rejects invalid input", () => {
    expect(dollarsToCents("abc")).toBeNull();
    expect(dollarsToCents("1.234")).toBeNull();
    expect(dollarsToCents("")).toBeNull();
  });
});
