"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { recategorizeAll } from "@/lib/categorize/categorize-batch";
import { compileRegex } from "@/lib/categorize/match-rules";
import { db } from "@/lib/db";
import { type FormState, toFieldErrors } from "@/lib/form";

const ruleSchema = z
  .object({
    matchType: z.enum(["CONTAINS", "STARTS_WITH", "REGEX"], { error: "Choose how to match." }),
    pattern: z.string().trim().min(1, "Enter text to match.").max(200),
    categoryId: z.string().min(1, "Choose a category."),
  })
  .refine((r) => r.matchType !== "REGEX" || compileRegex(r.pattern) !== null, {
    path: ["pattern"],
    message: "That isn't a valid regular expression.",
  });

/** Adds a rule at the end of the list, then re-applies all rules to existing transactions. */
export async function createRuleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await requireUser();
  const parsed = ruleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const category = await db.category.findFirst({
    where: { id: parsed.data.categoryId, userId },
  });
  if (!category) return { fieldErrors: { categoryId: ["Choose a category."] } };

  const last = await db.rule.findFirst({ where: { userId }, orderBy: { priority: "desc" } });
  await db.rule.create({
    data: { ...parsed.data, userId, priority: (last?.priority ?? 0) + 10 },
  });

  const summary = await recategorizeAll(userId);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Rule added. ${summary.byRule} transaction${summary.byRule === 1 ? "" : "s"} now match your rules.`,
  };
}

const idSchema = z.object({ id: z.string().min(1) });

/** Deletes a rule; transactions it categorized are re-checked against the remaining rules. */
export async function deleteRuleAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { id } = idSchema.parse(Object.fromEntries(formData));
  await db.rule.deleteMany({ where: { id, userId } });
  await recategorizeAll(userId);
  revalidatePath("/", "layout");
}

const moveSchema = z.object({ id: z.string().min(1), direction: z.enum(["up", "down"]) });

/** Swaps a rule with its neighbour, changing which one wins when both match. */
export async function moveRuleAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { id, direction } = moveSchema.parse(Object.fromEntries(formData));

  const rules = await db.rule.findMany({
    where: { userId },
    orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
  });
  const index = rules.findIndex((r) => r.id === id);
  const otherIndex = direction === "up" ? index - 1 : index + 1;
  if (index === -1 || otherIndex < 0 || otherIndex >= rules.length) return;

  // Renumber everything 10, 20, 30... with the two rules swapped. Keeps priorities tidy.
  [rules[index], rules[otherIndex]] = [rules[otherIndex], rules[index]];
  await db.$transaction(
    rules.map((r, i) => db.rule.update({ where: { id: r.id }, data: { priority: (i + 1) * 10 } })),
  );
  await recategorizeAll(userId);
  revalidatePath("/", "layout");
}

const categorySchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(40),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a colour."),
});

/** Adds a category. Names must be unique per user. */
export async function createCategoryAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const exists = await db.category.findFirst({
    where: { userId, name: { equals: parsed.data.name, mode: "insensitive" } },
  });
  if (exists) return { fieldErrors: { name: ["You already have a category with that name."] } };

  await db.category.create({ data: { ...parsed.data, userId } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Added ${parsed.data.name}.` };
}

/**
 * Deletes a category. Its rules and budgets go with it (cascade); its transactions
 * become uncategorized and are flagged for review.
 */
export async function deleteCategoryAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { id } = idSchema.parse(Object.fromEntries(formData));
  await db.$transaction([
    db.transaction.updateMany({
      where: { userId, categoryId: id },
      data: { categoryId: null, categorySource: "NONE", aiConfidence: null, needsReview: true },
    }),
    db.category.deleteMany({ where: { id, userId } }),
  ]);
  await recategorizeAll(userId);
  revalidatePath("/", "layout");
}
