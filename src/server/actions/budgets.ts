"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { addMonths, isMonthKey, monthStart } from "@/lib/budgets/month";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { dollarsToCents } from "@/lib/money";

const monthField = z.string().refine(isMonthKey, "Invalid month.");

const setBudgetSchema = z.object({
  categoryId: z.string().min(1),
  month: monthField,
  /** Dollars as typed, e.g. "250" or "250.00". Empty or 0 removes the budget. */
  limit: z.string().trim().max(20),
});

/** Sets (or clears) the monthly limit for one category. */
export async function setBudgetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await requireUser();
  const parsed = setBudgetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Something went wrong. Reload and try again." };
  const { categoryId, month, limit } = parsed.data;

  const category = await db.category.findFirst({ where: { id: categoryId, userId } });
  if (!category) return { error: "Category not found." };

  const where = {
    userId_categoryId_month: { userId, categoryId, month: monthStart(month) },
  };
  const limitCents = limit === "" ? 0 : dollarsToCents(limit);
  if (limitCents === null || limitCents < 0)
    return { error: "Enter an amount like 250 or 250.00." };
  if (limitCents > 100_000_000) return { error: "That's more than $1,000,000." };

  if (limitCents === 0) {
    await db.budget.deleteMany({ where: { userId, categoryId, month: monthStart(month) } });
    revalidatePath("/", "layout");
    return { ok: true, message: "Budget removed." };
  }

  await db.budget.upsert({
    where,
    create: { userId, categoryId, month: monthStart(month), limitCents },
    update: { limitCents },
  });
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved." };
}

const copySchema = z.object({ month: monthField });

/** Copies last month's budgets into this month (keeping any already set this month). */
export async function copyPreviousBudgetsAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { month } = copySchema.parse(Object.fromEntries(formData));
  const previous = await db.budget.findMany({
    where: { userId, month: monthStart(addMonths(month, -1)) },
  });
  await db.budget.createMany({
    data: previous.map((b) => ({
      userId,
      categoryId: b.categoryId,
      month: monthStart(month),
      limitCents: b.limitCents,
    })),
    skipDuplicates: true,
  });
  revalidatePath("/", "layout");
}
