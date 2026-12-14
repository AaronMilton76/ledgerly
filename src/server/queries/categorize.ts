import "server-only";
import { db } from "@/lib/db";

/** The user's categories, alphabetically. */
export function getCategories(userId: string) {
  return db.category.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    include: { _count: { select: { transactions: true, rules: true } } },
  });
}

/** The user's rules in the order they're checked (lowest priority first). */
export function getRules(userId: string) {
  return db.rule.findMany({
    where: { userId },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
    include: { category: { select: { name: true, color: true } } },
  });
}
