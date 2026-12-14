import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

/**
 * Runs before every page request. It only decrypts the session cookie (no database),
 * so it's fast. This is an *optimistic* check that saves signed-out visitors a wasted
 * render; the (app) layout and every server action still verify the session.
 */
const { auth } = NextAuth(authConfig);

const PUBLIC_PATHS = ["/sign-in", "/sign-up"];

export default auth((req) => {
  const signedIn = Boolean(req.auth?.user);
  const isPublic = PUBLIC_PATHS.includes(req.nextUrl.pathname);

  if (!signedIn && !isPublic) {
    return NextResponse.redirect(new URL("/sign-in", req.nextUrl));
  }
  if (signedIn && isPublic) {
    return NextResponse.redirect(new URL("/dashboard", req.nextUrl));
  }
  return NextResponse.next();
});

export const config = {
  // Skip Auth.js's own API routes, Next.js internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|jpg|ico)$).*)"],
};
