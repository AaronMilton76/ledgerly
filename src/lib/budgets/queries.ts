import "server-only";
import { db } from "@/lib/db";
import { monthKey, monthRange, monthsEndingAt, monthStart } from "./month";
import { type BudgetProgress, computeBudgetProgress, netSpendingByCategory } from "./progress";

/** Net spending per category (null = uncategorized) for one month. */
export async function getSpendingByCategory(userId: string, month: string) {
  const sums = await db.transaction.groupBy({
    by: ["categoryId"],
    where: { userId, date: monthRange(month) },
    _sum: { amountCents: true },
  });
  return netSpendingByCategory(
    sums.map((s) => ({ categoryId: s.categoryId, amountCents: s._sum.amountCents ?? 0 })),
  );
}

/** Every budget the user set for the month, with spending, status and what's left. */
export async function getBudgetProgress(userId: string, month: string): Promise<BudgetProgress[]> {
  const [budgets, spending] = await Promise.all([
    db.budget.findMany({
      where: { userId, month: monthStart(month) },
      include: { category: { select: { name: true, color: true } } },
    }),
    getSpendingByCategory(userId, month),
  ]);
  return computeBudgetProgress(budgets, spending);
}

/** Money in and money out for each of the `count` months ending at `month`. */
export async function getMonthlyTotals(userId: string, month: string, count = 6) {
  const months = monthsEndingAt(month, count);
  const rows = await db.transaction.findMany({
    where: {
      userId,
      date: { gte: monthStart(months[0]), lt: monthRange(month).lt },
    },
    select: { date: true, amountCents: true },
  });
  const totals = new Map(months.map((m) => [m, { month: m, outCents: 0, inCents: 0 }]));
  for (const r of rows) {
    const t = totals.get(monthKey(r.date));
    if (!t) continue;
    if (r.amountCents < 0) t.outCents += -r.amountCents;
    else t.inCents += r.amountCents;
  }
  return [...totals.values()];
}

/**
 * The month pages should open on: the month of the newest transaction, so people
 * who import last month's statement see it straight away. Falls back to `fallback`.
 */
export async function getDefaultMonth(userId: string, fallback: string): Promise<string> {
  const latest = await db.transaction.findFirst({
    where: { userId },
    orderBy: { date: "desc" },
    select: { date: true },
  });
  return latest ? monthKey(latest.date) : fallback;
}
