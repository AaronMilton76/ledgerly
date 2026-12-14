import { afterEach, describe, expect, it, vi } from "vitest";
import { categorizeWithAI, isAIEnabled } from "@/lib/categorize/ai";
import { compileRegex, matchRules, type RuleLike } from "@/lib/categorize/match-rules";

const rule = (overrides: Partial<RuleLike>): RuleLike => ({
  id: overrides.id ?? "r",
  matchType: "CONTAINS",
  pattern: "",
  categoryId: "cat",
  priority: 10,
  ...overrides,
});

const tx = (description: string, merchant = description) => ({ description, merchant });

describe("matchRules", () => {
  it("matches CONTAINS case-insensitively", () => {
    const r = rule({ pattern: "grocer" });
    expect(matchRules(tx("POS PURCHASE MAPLE LEAF GROCER #0423"), [r])).toBe(r);
  });

  it("matches STARTS_WITH against the description or the cleaned merchant", () => {
    const r = rule({ matchType: "STARTS_WITH", pattern: "CITY TRANSIT" });
    expect(matchRules(tx("PRE-AUTHORIZED DEBIT CITY TRANSIT PASS", "City Transit Pass"), [r])).toBe(
      r,
    );
    expect(matchRules(tx("PAID CITY TRANSIT", "Paid City Transit"), [r])).toBeNull();
  });

  it("matches REGEX and ignores invalid patterns", () => {
    const good = rule({
      id: "good",
      matchType: "REGEX",
      pattern: "streamflix|tunebox",
      priority: 20,
    });
    const broken = rule({ id: "broken", matchType: "REGEX", pattern: "([", priority: 10 });
    expect(matchRules(tx("TUNEBOX MUSIC"), [broken, good])).toBe(good);
  });

  it("returns the lowest-priority-number match when several rules match", () => {
    const later = rule({ id: "later", pattern: "CAFE", categoryId: "dining", priority: 30 });
    const first = rule({ id: "first", pattern: "BEAN", categoryId: "coffee", priority: 5 });
    expect(matchRules(tx("BEAN THERE CAFE"), [later, first])?.id).toBe("first");
  });

  it("returns null when nothing matches or a pattern is blank", () => {
    expect(
      matchRules(tx("SOMETHING ELSE"), [rule({ pattern: "GROCER" }), rule({ pattern: "  " })]),
    ).toBeNull();
  });
});

describe("compileRegex", () => {
  it("compiles valid patterns and rejects invalid ones", () => {
    expect(compileRegex("^abc")?.test("ABCD")).toBe(true);
    expect(compileRegex("([")).toBeNull();
  });
});

describe("AI categorization switch", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is off without OPENAI_API_KEY and does nothing", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(isAIEnabled()).toBe(false);
    const result = await categorizeWithAI(
      [{ id: "t1", description: "CAFE", merchant: "Cafe", amountCents: -500 }],
      [{ id: "c1", name: "Dining Out" }],
    );
    expect(result).toEqual([]);
  });

  it("is on when a key is set", () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-placeholder");
    expect(isAIEnabled()).toBe(true);
  });
});
