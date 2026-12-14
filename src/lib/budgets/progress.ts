/** Under this share of the limit a budget is "on track"; at or above it, "close to limit". */
export const WARNING_RATIO = 0.8;

export type BudgetStatus = "ok" | "warning" | "over";

export type BudgetProgress = {
  budgetId: string;
  categoryId: string;
  name: string;
  color: string;
  limitCents: number;
  /** Net spending this month (purchases minus refunds), never negative. */
  spentCents: number;
  /** limit - spent; negative when over budget. */
  remainingCents: number;
  /** spent / limit, e.g. 0.42. Can exceed 1. */
  ratio: number;
  status: BudgetStatus;
};

/**
 * Net spending per category from a list of (categoryId, sum of amountCents) rows.
 * Spending is negative in the database, so a category whose amounts sum to -4,000
 * spent $40. Categories that net positive (income, or refunds bigger than purchases)
 * count as zero spending.
 */
export function netSpendingByCategory(
  sums: { categoryId: string | null; amountCents: number }[],
): Map<string | null, number> {
  const result = new Map<string | null, number>();
  for (const { categoryId, amountCents } of sums) {
    result.set(categoryId, Math.max(0, -amountCents));
  }
  return result;
}

export function budgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  if (spentCents > limitCents) return "over";
  if (limitCents > 0 && spentCents / limitCents >= WARNING_RATIO) return "warning";
  return "ok";
}

/** Combines budgets with the month's spending. Sorted by how much of each budget is used. */
export function computeBudgetProgress(
  budgets: {
    id: string;
    categoryId: string;
    limitCents: number;
    category: { name: string; color: string };
  }[],
  spending: Map<string | null, number>,
): BudgetProgress[] {
  return budgets
    .map((b) => {
      const spentCents = spending.get(b.categoryId) ?? 0;
      return {
        budgetId: b.id,
        categoryId: b.categoryId,
        name: b.category.name,
        color: b.category.color,
        limitCents: b.limitCents,
        spentCents,
        remainingCents: b.limitCents - spentCents,
        ratio: b.limitCents > 0 ? spentCents / b.limitCents : 0,
        status: budgetStatus(spentCents, b.limitCents),
      };
    })
    .sort((a, b) => b.ratio - a.ratio);
}
