"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/lib/auth";
import { signInSchema, signUpSchema } from "@/lib/auth-schemas";
import { DEFAULT_CATEGORIES } from "@/lib/categorize/defaults";
import { db } from "@/lib/db";
import { type FormState, toFieldErrors } from "@/lib/form";

/** Signs in with email + password. On success Auth.js redirects to the dashboard. */
export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { values, fieldErrors: toFieldErrors(parsed.error) };

  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/dashboard" });
  } catch (error) {
    // A wrong email or password surfaces as an AuthError. Anything else (including
    // the internal "redirect" signal Next.js uses on success) must be re-thrown.
    if (error instanceof AuthError) return { values, error: "Incorrect email or password." };
    throw error;
  }
}

/** Creates an account (with the default categories) and signs the new user in. */
export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { values, fieldErrors: toFieldErrors(parsed.error) };
  const { name, email, password } = parsed.data;

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing)
    return { values, fieldErrors: { email: ["An account with this email already exists."] } };

  await db.user.create({
    data: {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      categories: { create: DEFAULT_CATEGORIES.map((c) => ({ ...c })) },
    },
  });

  try {
    await signIn("credentials", { email, password, redirectTo: "/dashboard" });
  } catch (error) {
    if (error instanceof AuthError)
      return { error: "Account created, but sign-in failed. Try signing in." };
    throw error;
  }
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/sign-in" });
}
