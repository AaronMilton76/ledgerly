import "server-only";
import { db } from "@/lib/db";
import { type AISuggestion, categorizeWithAI } from "./ai";
import { matchRules } from "./match-rules";

/** At or above this, an AI answer is trusted without review. */
export const AI_REVIEW_THRESHOLD = 0.8;
/** Below this, the AI answer is discarded and the transaction stays uncategorized. */
export const AI_MIN_CONFIDENCE = 0.5;

export type CategorizeSummary = { byRule: number; byAI: number; uncategorized: number };

/**
 * Categorizes the given transactions: rules first, then AI for whatever's left
 * (if enabled). Never touches transactions the user categorized by hand (MANUAL).
 * Safe to re-run: rule results are recomputed with the current rules, and
 * transactions the AI already categorized keep that answer (no repeat API calls).
 */
export async function categorizeBatch(
  userId: string,
  transactionIds: string[],
  options: { useAI?: boolean } = {},
): Promise<CategorizeSummary> {
  const useAI = options.useAI ?? true;
  if (transactionIds.length === 0) return { byRule: 0, byAI: 0, uncategorized: 0 };

  const [txs, rules, categories] = await Promise.all([
    db.transaction.findMany({
      where: { userId, id: { in: transactionIds }, categorySource: { not: "MANUAL" } },
      select: {
        id: true,
        description: true,
        merchant: true,
        amountCents: true,
        categorySource: true,
      },
    }),
    db.rule.findMany({ where: { userId }, orderBy: { priority: "asc" } }),
    db.category.findMany({ where: { userId }, select: { id: true, name: true } }),
  ]);

  // 1. Rules. Group matches by category so each category is a single UPDATE.
  const idsByCategory = new Map<string, string[]>();
  const unmatched: typeof txs = [];
  for (const tx of txs) {
    const rule = matchRules(tx, rules);
    if (rule) {
      const ids = idsByCategory.get(rule.categoryId) ?? [];
      ids.push(tx.id);
      idsByCategory.set(rule.categoryId, ids);
    } else {
      unmatched.push(tx);
    }
  }

  // 2. AI for the rest that haven't been AI-categorized before.
  // categorizeWithAI returns [] when OPENAI_API_KEY isn't set.
  const toAsk = unmatched.filter((tx) => tx.categorySource !== "AI");
  let suggestions: AISuggestion[] = [];
  try {
    if (useAI) suggestions = await categorizeWithAI(toAsk, categories);
  } catch (error) {
    // AI is a nice-to-have: if the API fails, keep the rule results and carry on.
    console.error("AI categorization failed:", error);
  }
  const confident = suggestions.filter((s) => s.confidence >= AI_MIN_CONFIDENCE);
  const aiHandled = new Set(confident.map((s) => s.transactionId));

  // 3. Everything else becomes (or stays) uncategorized and flagged for review.
  const uncategorizedIds = toAsk.filter((tx) => !aiHandled.has(tx.id)).map((tx) => tx.id);

  await db.$transaction([
    ...[...idsByCategory].map(([categoryId, ids]) =>
      db.transaction.updateMany({
        where: { id: { in: ids }, userId },
        data: { categoryId, categorySource: "RULE", aiConfidence: null, needsReview: false },
      }),
    ),
    ...confident.map((s) =>
      db.transaction.updateMany({
        where: { id: s.transactionId, userId },
        data: {
          categoryId: s.categoryId,
          categorySource: "AI",
          aiConfidence: s.confidence,
          needsReview: s.confidence < AI_REVIEW_THRESHOLD,
        },
      }),
    ),
    db.transaction.updateMany({
      where: { id: { in: uncategorizedIds }, userId },
      data: { categoryId: null, categorySource: "NONE", aiConfidence: null, needsReview: true },
    }),
  ]);

  const byRule = [...idsByCategory.values()].reduce((n, ids) => n + ids.length, 0);
  return { byRule, byAI: confident.length, uncategorized: uncategorizedIds.length };
}

/**
 * Re-applies the current rules to all of the user's non-manual transactions.
 * Used after rules change. Doesn't call the AI (that would re-send the same
 * uncategorized transactions on every rule edit).
 */
export async function recategorizeAll(userId: string): Promise<CategorizeSummary> {
  const rows = await db.transaction.findMany({
    where: { userId, categorySource: { not: "MANUAL" } },
    select: { id: true },
  });
  return categorizeBatch(
    userId,
    rows.map((r) => r.id),
    { useAI: false },
  );
}
