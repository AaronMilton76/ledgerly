import { describe, expect, it } from "vitest";
import { DEFAULT_CATEGORIES } from "@/lib/categorize/defaults";

describe("DEFAULT_CATEGORIES", () => {
  it("has 10 categories with unique names", () => {
    expect(DEFAULT_CATEGORIES).toHaveLength(10);
    expect(new Set(DEFAULT_CATEGORIES.map((c) => c.name)).size).toBe(10);
  });

  it("uses valid hex colours", () => {
    for (const c of DEFAULT_CATEGORIES) expect(c.color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
