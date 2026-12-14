import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BudgetMeter } from "@/components/budgets/budget-meter";
import { MonthlyTrendChart, SpendingByCategoryChart } from "@/components/dashboard/charts";
import { PageHeader } from "@/components/layout/page-header";
import { MonthNav } from "@/components/month-nav";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireUser } from "@/lib/auth";
import { isMonthKey, monthKey, monthLabel, monthRange } from "@/lib/budgets/month";
import {
  getBudgetProgress,
  getDefaultMonth,
  getMonthlyTotals,
  getSpendingByCategory,
} from "@/lib/budgets/queries";
import { db } from "@/lib/db";
import { formatCents } from "@/lib/money";
import { getCategories } from "@/server/queries/categorize";

export const metadata: Metadata = { title: "Dashboard · Ledgerly" };

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <>
      <PageHeader title="Dashboard" description="Your spending at a glance." />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading your dashboard…</p>}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: PageProps<"/dashboard">["searchParams"];
}) {
  const userId = await requireUser();
  const { month: monthParam } = await searchParams;
  const month = isMonthKey(monthParam)
    ? monthParam
    : await getDefaultMonth(userId, monthKey(new Date()));

  const [totals, spending, categories, budgets, reviewCount, recent, transactionCount] =
    await Promise.all([
      getMonthlyTotals(userId, month, 6),
      getSpendingByCategory(userId, month),
      getCategories(userId),
      getBudgetProgress(userId, month),
      db.transaction.count({ where: { userId, needsReview: true } }),
      db.transaction.findMany({
        where: { userId, date: monthRange(month) },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        take: 5,
        include: { category: { select: { name: true, color: true } } },
      }),
      db.transaction.count({ where: { userId } }),
    ]);

  if (transactionCount === 0) return <EmptyState />;

  const current = totals.at(-1)!;
  const previous = totals.at(-2);
  const netCents = current.inCents - current.outCents;

  const byCategory = categories
    .map((c) => ({ name: c.name, color: c.color, spentCents: spending.get(c.id) ?? 0 }))
    .concat([
      { name: "Uncategorized", color: "var(--viz-muted)", spentCents: spending.get(null) ?? 0 },
    ])
    .filter((c) => c.spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents);

  return (
    <div className="flex flex-col gap-6">
      <MonthNav month={month} basePath="/dashboard" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Spent"
          value={formatCents(current.outCents)}
          delta={previous && <SpendDelta current={current.outCents} previous={previous.outCents} />}
        />
        <StatTile label="Money in" value={formatCents(current.inCents)} />
        <StatTile label="Net" value={formatCents(netCents)} />
        <StatTile
          label="Needs review"
          value={String(reviewCount)}
          delta={
            reviewCount > 0 && (
              <Link href="/transactions?review=1" className="underline">
                Review now
              </Link>
            )
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Spending by category</CardTitle>
            <CardDescription>{monthLabel(month)}, net of refunds</CardDescription>
          </CardHeader>
          <CardContent>
            <SpendingByCategoryChart data={byCategory} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly spending</CardTitle>
            <CardDescription>
              Last 6 months, {monthLabel(month, "short")} highlighted
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MonthlyTrendChart
              selected={month}
              data={totals.map((t) => ({
                month: t.month,
                label: monthLabel(t.month, "short"),
                outCents: t.outCents,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Budgets</CardTitle>
              <CardDescription>Most used first</CardDescription>
            </div>
            <Link
              href={`/budgets?month=${month}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Manage
            </Link>
          </CardHeader>
          <CardContent>
            {budgets.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No budgets for {monthLabel(month)}.{" "}
                <Link href={`/budgets?month=${month}`} className="underline">
                  Set one
                </Link>
                .
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {budgets.slice(0, 5).map((b) => (
                  <li key={b.budgetId} className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: b.color }}
                        aria-hidden
                      />
                      {b.name}
                    </span>
                    <BudgetMeter
                      spentCents={b.spentCents}
                      limitCents={b.limitCents}
                      status={b.status}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <CardTitle>Recent transactions</CardTitle>
              <CardDescription>{monthLabel(month)}</CardDescription>
            </div>
            <Link
              href={`/transactions?month=${month}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              See all
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col divide-y">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-4 py-2 text-sm">
                  <div className="min-w-0">
                    <div className="truncate font-medium">{t.merchant}</div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {t.category && (
                        <span
                          className="size-2 rounded-full"
                          style={{ backgroundColor: t.category.color }}
                          aria-hidden
                        />
                      )}
                      {t.category?.name ?? "Uncategorized"} · {t.date.toISOString().slice(0, 10)}
                    </div>
                  </div>
                  <span
                    className={`whitespace-nowrap tabular-nums ${t.amountCents > 0 ? "text-green-700" : ""}`}
                  >
                    {formatCents(t.amountCents)}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/** Stat tile: label, big value, optional delta line. */
function StatTile({
  label,
  value,
  delta,
}: {
  label: string;
  value: string;
  delta?: React.ReactNode;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-1">
        <span className="text-sm text-muted-foreground">{label}</span>
        <span className="text-2xl font-semibold tracking-tight">{value}</span>
        {delta && <span className="text-xs text-muted-foreground">{delta}</span>}
      </CardContent>
    </Card>
  );
}

/** "↑ 12% vs last month". For spending, up is bad, so the arrow is red when it rises. */
function SpendDelta({ current, previous }: { current: number; previous: number }) {
  if (previous === 0) return <>No spending the month before</>;
  const change = (current - previous) / previous;
  const up = change > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex items-center gap-0.5">
      <Icon
        className="size-3.5"
        style={{ color: up ? "var(--viz-critical)" : "var(--viz-good)" }}
        aria-hidden
      />
      {up ? "Up" : "Down"} {Math.abs(Math.round(change * 100))}% vs last month
    </span>
  );
}

function EmptyState() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
        <p className="font-medium">No transactions yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Download a CSV from your bank&apos;s website and import it. Ledgerly reads RBC, TD,
          Scotiabank and CIBC formats automatically.
        </p>
        <Link href="/import" className={buttonVariants()}>
          Import transactions
        </Link>
      </CardContent>
    </Card>
  );
}
