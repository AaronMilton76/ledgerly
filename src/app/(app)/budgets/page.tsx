import { Copy } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BudgetLimitForm } from "@/components/budgets/budget-limit-form";
import { BudgetMeter } from "@/components/budgets/budget-meter";
import { PageHeader } from "@/components/layout/page-header";
import { MonthNav } from "@/components/month-nav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { isMonthKey, monthKey } from "@/lib/budgets/month";
import { budgetStatus } from "@/lib/budgets/progress";
import { getBudgetProgress, getDefaultMonth, getSpendingByCategory } from "@/lib/budgets/queries";
import { formatCents } from "@/lib/money";
import { copyPreviousBudgetsAction } from "@/server/actions/budgets";
import { getCategories } from "@/server/queries/categorize";

export const metadata: Metadata = { title: "Budgets · Ledgerly" };

export default function BudgetsPage({ searchParams }: PageProps<"/budgets">) {
  return (
    <>
      <PageHeader
        title="Budgets"
        description="Set a monthly limit per category. Spending is net of refunds."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading budgets…</p>}>
        <BudgetsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function BudgetsContent({
  searchParams,
}: {
  searchParams: PageProps<"/budgets">["searchParams"];
}) {
  const userId = await requireUser();
  const { month: monthParam } = await searchParams;
  const month = isMonthKey(monthParam)
    ? monthParam
    : await getDefaultMonth(userId, monthKey(new Date()));

  const [categories, progress, spending] = await Promise.all([
    getCategories(userId),
    getBudgetProgress(userId, month),
    getSpendingByCategory(userId, month),
  ]);
  const byCategory = new Map(progress.map((p) => [p.categoryId, p]));
  const totalLimit = progress.reduce((n, p) => n + p.limitCents, 0);
  const totalSpent = progress.reduce((n, p) => n + p.spentCents, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <MonthNav month={month} basePath="/budgets" />
        <form action={copyPreviousBudgetsAction}>
          <input type="hidden" name="month" value={month} />
          <Button type="submit" variant="outline" size="sm">
            <Copy className="size-4" aria-hidden />
            Copy last month&apos;s budgets
          </Button>
        </form>
      </div>

      {progress.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>All budgets</CardTitle>
            <CardDescription>Across the {progress.length} categories you budgeted.</CardDescription>
          </CardHeader>
          <CardContent>
            <BudgetMeter
              spentCents={totalSpent}
              limitCents={totalLimit}
              status={budgetStatus(totalSpent, totalLimit)}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>By category</CardTitle>
          <CardDescription>
            Leave a limit empty for categories you don&apos;t budget.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col divide-y">
            {categories.map((c) => {
              const p = byCategory.get(c.id);
              const spent = spending.get(c.id) ?? 0;
              return (
                <li
                  key={c.id}
                  className="grid gap-3 py-4 sm:grid-cols-[10rem_1fr_auto] sm:items-center"
                >
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: c.color }}
                      aria-hidden
                    />
                    {c.name}
                  </span>
                  {p ? (
                    <BudgetMeter
                      spentCents={p.spentCents}
                      limitCents={p.limitCents}
                      status={p.status}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      {spent > 0 ? `${formatCents(spent)} spent · no limit set` : "No spending"}
                    </span>
                  )}
                  <BudgetLimitForm
                    key={`${c.id}-${month}-${p?.limitCents ?? 0}`}
                    categoryId={c.id}
                    categoryName={c.name}
                    month={month}
                    limitCents={p?.limitCents ?? null}
                  />
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
