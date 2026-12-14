import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import {
  CategorizeWithAIButton,
  CategoryCell,
  TransactionFilters,
} from "@/components/transactions/transaction-controls";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { isAIEnabled } from "@/lib/categorize/ai";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import { markReviewedAction } from "@/server/actions/transactions";
import { getAccounts } from "@/server/queries/accounts";
import { getCategories } from "@/server/queries/categorize";
import {
  getTransactions,
  type TransactionFilters as Filters,
  transactionFiltersSchema,
} from "@/server/queries/transactions";

export const metadata: Metadata = { title: "Transactions · Ledgerly" };

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <>
      <PageHeader title="Transactions" description="Everything you've imported, newest first." />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading transactions…</p>}>
        <TransactionsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TransactionsContent({
  searchParams,
}: {
  searchParams: PageProps<"/transactions">["searchParams"];
}) {
  const userId = await requireUser();
  const raw = await searchParams;
  const filters = transactionFiltersSchema.parse(
    Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
  );

  const [data, accounts, categories] = await Promise.all([
    getTransactions(userId, filters),
    getAccounts(userId),
    getCategories(userId),
  ]);
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));
  const uncategorizedExists = data.rows.some((t) => t.categorySource === "NONE");

  return (
    <div className="flex flex-col gap-4">
      <TransactionFilters
        accounts={accounts.map((a) => ({ value: a.id, label: a.name }))}
        categories={categoryOptions}
        current={filters}
      />

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span>
          <strong className="tabular-nums">{data.total}</strong> transactions
        </span>
        <span>
          Out:{" "}
          <strong className="text-red-600 tabular-nums">{formatCents(data.moneyOutCents)}</strong>
        </span>
        <span>
          In:{" "}
          <strong className="text-green-700 tabular-nums">{formatCents(data.moneyInCents)}</strong>
        </span>
        {data.reviewCount > 0 && !filters.review && (
          <Link href="/transactions?review=1" className="text-amber-700 underline">
            {data.reviewCount} need review
          </Link>
        )}
        {isAIEnabled() && uncategorizedExists && (
          <div className="ml-auto">
            <CategorizeWithAIButton />
          </div>
        )}
      </div>

      <Card>
        <CardContent>
          {data.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No transactions match.{" "}
              <Link href="/import" className="underline">
                Import a CSV
              </Link>{" "}
              or clear the filters.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Merchant</TableHead>
                  <TableHead className="hidden md:table-cell">Account</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {t.date.toISOString().slice(0, 10)}
                    </TableCell>
                    <TableCell className="max-w-72">
                      <div className="truncate font-medium">{t.merchant}</div>
                      <div className="truncate text-xs text-muted-foreground">{t.description}</div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {t.financialAccount.name}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <CategoryCell
                          transactionId={t.id}
                          categoryId={t.category?.id ?? null}
                          categories={categoryOptions}
                        />
                        <SourceBadge source={t.categorySource} confidence={t.aiConfidence} />
                        {t.needsReview && t.category && (
                          <form action={markReviewedAction}>
                            <input type="hidden" name="transactionId" value={t.id} />
                            <Button
                              type="submit"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Looks right"
                              title="Looks right"
                            >
                              <Check className="size-3" aria-hidden />
                            </Button>
                          </form>
                        )}
                      </div>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right whitespace-nowrap tabular-nums",
                        t.amountCents > 0 && "text-green-700",
                      )}
                    >
                      {formatCents(t.amountCents)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {data.pageCount > 1 && <Pagination filters={filters} pageCount={data.pageCount} />}
    </div>
  );
}

function SourceBadge({ source, confidence }: { source: string; confidence: number | null }) {
  if (source === "RULE") return <Badge variant="secondary">Rule</Badge>;
  if (source === "MANUAL") return <Badge variant="secondary">You</Badge>;
  if (source === "AI")
    return (
      <Badge variant="outline" title="AI's confidence in this category">
        AI {Math.round((confidence ?? 0) * 100)}%
      </Badge>
    );
  return (
    <Badge variant="outline" className="border-amber-300 text-amber-700">
      Needs category
    </Badge>
  );
}

function Pagination({ filters, pageCount }: { filters: Filters; pageCount: number }) {
  const hrefFor = (page: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, page })) {
      if (v !== undefined && v !== "" && !(k === "page" && v === 1)) params.set(k, String(v));
    }
    const qs = params.toString();
    return qs ? `/transactions?${qs}` : "/transactions";
  };
  const linkClass = buttonVariants({ variant: "outline", size: "sm" });

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-3 text-sm">
      {filters.page > 1 ? (
        <Link href={hrefFor(filters.page - 1)} className={linkClass}>
          Previous
        </Link>
      ) : null}
      <span className="text-muted-foreground">
        Page {filters.page} of {pageCount}
      </span>
      {filters.page < pageCount ? (
        <Link href={hrefFor(filters.page + 1)} className={linkClass}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
