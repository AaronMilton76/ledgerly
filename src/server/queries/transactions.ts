import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

export const PAGE_SIZE = 50;

/** Filters come from the URL (?q=...&account=...), so validate them like any other input. */
export const transactionFiltersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  account: z.string().max(50).optional().catch(undefined),
  /** A category id, or "none" for uncategorized. */
  category: z.string().max(50).optional().catch(undefined),
  review: z.literal("1").optional().catch(undefined),
  /** "2026-11" */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});
export type TransactionFilters = z.infer<typeof transactionFiltersSchema>;

/** Converts "2026-11" to [Nov 1, Dec 1) in UTC. */
export function monthRange(month: string): { gte: Date; lt: Date } {
  const [y, m] = month.split("-").map(Number);
  return { gte: new Date(Date.UTC(y, m - 1, 1)), lt: new Date(Date.UTC(y, m, 1)) };
}

function whereFor(userId: string, f: TransactionFilters): Prisma.TransactionWhereInput {
  return {
    userId,
    ...(f.account && { financialAccountId: f.account }),
    ...(f.category && { categoryId: f.category === "none" ? null : f.category }),
    ...(f.review && { needsReview: true }),
    ...(f.month && { date: monthRange(f.month) }),
    ...(f.q && {
      OR: [
        { description: { contains: f.q, mode: "insensitive" } },
        { merchant: { contains: f.q, mode: "insensitive" } },
      ],
    }),
  };
}

/** One page of transactions matching the filters, plus totals for the whole filtered set. */
export async function getTransactions(userId: string, filters: TransactionFilters) {
  const where = whereFor(userId, filters);
  const [rows, total, moneyOut, moneyIn, reviewCount] = await Promise.all([
    db.transaction.findMany({
      where,
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        category: { select: { id: true, name: true, color: true } },
        financialAccount: { select: { name: true } },
      },
    }),
    db.transaction.count({ where }),
    db.transaction.aggregate({
      where: { ...where, amountCents: { lt: 0 } },
      _sum: { amountCents: true },
    }),
    db.transaction.aggregate({
      where: { ...where, amountCents: { gt: 0 } },
      _sum: { amountCents: true },
    }),
    db.transaction.count({ where: { userId, needsReview: true } }),
  ]);
  return {
    rows,
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    moneyOutCents: moneyOut._sum.amountCents ?? 0,
    moneyInCents: moneyIn._sum.amountCents ?? 0,
    reviewCount,
  };
}
