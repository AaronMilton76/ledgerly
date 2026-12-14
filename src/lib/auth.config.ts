import type { NextAuthConfig } from "next-auth";

/**
 * Auth.js settings that don't need the database. Shared by:
 *  - src/lib/auth.ts  (full config: adds the email/password check against the DB)
 *  - src/proxy.ts     (runs before every request; only decrypts the session cookie)
 */
export const authConfig = {
  // Credentials sign-in requires JWT sessions (stored in an encrypted cookie).
  session: { strategy: "jwt" },
  pages: { signIn: "/sign-in" },
  trustHost: true,
  providers: [],
  callbacks: {
    // Copy the user id from the token into the session so server code can read it.
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
} satisfies NextAuthConfig;
