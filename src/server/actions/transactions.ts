"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { isAIEnabled } from "@/lib/categorize/ai";
import { type CategorizeSummary, categorizeBatch } from "@/lib/categorize/categorize-batch";
import { db } from "@/lib/db";

const setCategorySchema = z.object({
  transactionId: z.string().min(1),
  /** "" means "remove the category". */
  categoryId: z.string(),
});

/** Sets a transaction's category by hand. Manual choices are never overwritten by rules or AI. */
export async function setTransactionCategoryAction(input: {
  transactionId: string;
  categoryId: string;
}): Promise<{ error?: string }> {
  const userId = await requireUser();
  const parsed = setCategorySchema.safeParse(input);
  if (!parsed.success) return { error: "Invalid request." };
  const { transactionId, categoryId } = parsed.data;

  if (categoryId) {
    const category = await db.category.findFirst({ where: { id: categoryId, userId } });
    if (!category) return { error: "Category not found." };
  }

  const { count } = await db.transaction.updateMany({
    where: { id: transactionId, userId },
    data: categoryId
      ? { categoryId, categorySource: "MANUAL", aiConfidence: null, needsReview: false }
      : { categoryId: null, categorySource: "NONE", aiConfidence: null, needsReview: true },
  });
  if (count === 0) return { error: "Transaction not found." };

  revalidatePath("/", "layout");
  return {};
}

const reviewSchema = z.object({ transactionId: z.string().min(1) });

/** Accepts an AI-suggested category as correct (clears the "needs review" flag). */
export async function markReviewedAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { transactionId } = reviewSchema.parse(Object.fromEntries(formData));
  await db.transaction.updateMany({
    where: { id: transactionId, userId, categoryId: { not: null } },
    data: { needsReview: false },
  });
  revalidatePath("/", "layout");
}

/** Sends every uncategorized transaction through rules + AI. Only works when AI is enabled. */
export async function categorizeUncategorizedAction(): Promise<
  { summary: CategorizeSummary } | { error: string }
> {
  const userId = await requireUser();
  if (!isAIEnabled()) return { error: "AI categorization is off (no OPENAI_API_KEY)." };

  const rows = await db.transaction.findMany({
    where: { userId, categorySource: "NONE" },
    select: { id: true },
    take: 500,
  });
  const summary = await categorizeBatch(
    userId,
    rows.map((r) => r.id),
  );
  revalidatePath("/", "layout");
  return { summary };
}
