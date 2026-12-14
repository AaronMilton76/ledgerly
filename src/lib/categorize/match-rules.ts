import type { RuleMatchType } from "@/generated/prisma/enums";

export type RuleLike = {
  id: string;
  matchType: RuleMatchType;
  pattern: string;
  categoryId: string;
  priority: number;
};

export type MatchableTransaction = { description: string; merchant: string };

/**
 * Returns the first rule (lowest priority number) that matches the transaction,
 * or null. Matching is case-insensitive and checks both the raw description and
 * the cleaned-up merchant name. Invalid regex patterns never match.
 */
export function matchRules<R extends RuleLike>(tx: MatchableTransaction, rules: R[]): R | null {
  const sorted = [...rules].sort((a, b) => a.priority - b.priority);
  const haystacks = [tx.description, tx.merchant].map((s) => s.toUpperCase());

  for (const rule of sorted) {
    const pattern = rule.pattern.trim();
    if (!pattern) continue;
    if (haystacks.some((text) => ruleMatches(rule.matchType, pattern, text))) return rule;
  }
  return null;
}

function ruleMatches(matchType: RuleMatchType, pattern: string, text: string): boolean {
  switch (matchType) {
    case "CONTAINS":
      return text.includes(pattern.toUpperCase());
    case "STARTS_WITH":
      return text.startsWith(pattern.toUpperCase());
    case "REGEX": {
      const regex = compileRegex(pattern);
      return regex !== null && regex.test(text);
    }
  }
}

/** Compiles a user's regex case-insensitively, or returns null if it's invalid. */
export function compileRegex(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern, "i");
  } catch {
    return null;
  }
}
