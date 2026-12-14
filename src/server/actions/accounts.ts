"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { type FormState, toFieldErrors } from "@/lib/form";

const createAccountSchema = z.object({
  name: z.string().trim().min(1, "Give the account a name.").max(60),
  type: z.enum(["CHEQUING", "SAVINGS", "CREDIT"], { error: "Choose an account type." }),
  institution: z.string().trim().min(1, "Choose your bank.").max(60),
});

/** Adds a bank account / credit card for the signed-in user. */
export async function createAccountAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const userId = await requireUser();
  const parsed = createAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  await db.financialAccount.create({ data: { ...parsed.data, userId } });
  revalidatePath("/", "layout");
  return { ok: true, message: `Added ${parsed.data.name}.` };
}

const deleteAccountSchema = z.object({ accountId: z.string().min(1) });

/** Deletes an account and (through cascades) all of its imported transactions. */
export async function deleteAccountAction(formData: FormData): Promise<void> {
  const userId = await requireUser();
  const { accountId } = deleteAccountSchema.parse(Object.fromEntries(formData));
  // deleteMany with userId in the filter means you can only ever delete your own account.
  await db.financialAccount.deleteMany({ where: { id: accountId, userId } });
  revalidatePath("/", "layout");
}
