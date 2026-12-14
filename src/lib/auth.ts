import "server-only";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import { connection } from "next/server";
import { cache } from "react";
import Credentials from "next-auth/providers/credentials";
import { authConfig } from "@/lib/auth.config";
import { signInSchema } from "@/lib/auth-schemas";
import { db } from "@/lib/db";

// A real bcrypt hash of a random string. When an email isn't found we still run
// bcrypt.compare against this, so "unknown email" and "wrong password" take the
// same time and an attacker can't use timing to learn which emails have accounts.
const DUMMY_HASH = "$2b$12$0DDmnFLbNZBTkNv.mmkxwOasdi5pFrKEOJToCJkRjlbVvSOFfhDrW";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(rawCredentials) {
        const parsed = signInSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const user = await db.user.findUnique({ where: { email } });
        const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
        if (!user || !user.passwordHash || !passwordOk) return null;

        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});

/**
 * Reads the current session. `await connection()` tells Next.js this depends on the
 * incoming request, so it never tries to prerender it (Auth.js uses random values
 * internally, which Cache Components forbids during prerendering).
 */
export async function getSession() {
  await connection();
  return auth();
}

/**
 * The signed-in user, or null. Unlike the bare session, this confirms the user
 * still exists: a session cookie stays valid after its user is deleted, so we
 * must not trust it alone. `cache` makes this run at most once per request.
 */
export const getCurrentUser = cache(async () => {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return null;
  return db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
});

/** Thrown by requireUser() when nobody is signed in. */
export class UnauthorizedError extends Error {
  constructor() {
    super("You must be signed in.");
    this.name = "UnauthorizedError";
  }
}

/**
 * Returns the signed-in user's id, or throws UnauthorizedError.
 * Call this at the top of every server action and data loader.
 */
export async function requireUser(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user.id;
}
