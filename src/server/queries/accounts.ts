import "server-only";
import { db } from "@/lib/db";

/** The user's bank accounts, with how many transactions each has. */
export function getAccounts(userId: string) {
  return db.financialAccount.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    include: { _count: { select: { transactions: true } } },
  });
}

/** The user's most recent CSV uploads. */
export function getRecentImports(userId: string, take = 10) {
  return db.importBatch.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take,
    include: { financialAccount: { select: { name: true } } },
  });
}
