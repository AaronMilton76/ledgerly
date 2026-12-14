import { LogOut, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { signOutAction } from "@/server/actions/auth";

/**
 * Layout for every signed-in page. The sidebar renders instantly; the session
 * check reads cookies, so it lives inside <Suspense> (required by Cache Components).
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-1 flex-col md:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 border-b bg-muted/40 p-4 md:w-56 md:border-r md:border-b-0">
        <Link href="/dashboard" className="flex items-center gap-2 px-2 text-lg font-semibold">
          <Wallet className="size-5" aria-hidden />
          Ledgerly
        </Link>
        <SidebarNav />
        <div className="md:mt-auto">
          <Suspense fallback={null}>
            <UserMenu />
          </Suspense>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <RequireSession>{children}</RequireSession>
        </Suspense>
      </main>
    </div>
  );
}

/** Renders the page only for signed-in users; everyone else goes to /sign-in. */
async function RequireSession({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  // No user: either signed out, or the cookie belongs to a deleted account.
  // /session-expired clears any stale cookie, then sends them to sign-in.
  if (!user) redirect("/session-expired");
  return children;
}

async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) return null;
  return (
    <div className="flex items-center justify-between gap-2 px-2 md:flex-col md:items-start">
      <span className="truncate text-sm text-muted-foreground">{user.email}</span>
      <form action={signOutAction}>
        <Button type="submit" variant="ghost" size="sm">
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      </form>
    </div>
  );
}
