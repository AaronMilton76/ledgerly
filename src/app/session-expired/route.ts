import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Visited when a session cookie points at a user that no longer exists.
 * Deletes Auth.js's session cookies and sends the visitor to sign in.
 */
export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  for (const { name } of cookieStore.getAll()) {
    if (!name.includes("authjs.session-token")) continue;
    // "__Secure-" cookies (used over HTTPS) can only be overwritten by a secure cookie.
    cookieStore.set(name, "", { maxAge: 0, path: "/", secure: name.startsWith("__Secure-") });
  }
  return NextResponse.redirect(new URL("/sign-in", request.url));
}
