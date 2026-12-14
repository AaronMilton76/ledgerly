import { Wallet } from "lucide-react";

/** Centered, card-style layout for the sign-in and sign-up pages. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen flex-1 flex-col items-center justify-center bg-muted/40 px-4">
      <div className="mb-6 flex items-center gap-2 text-xl font-semibold">
        <Wallet className="size-6" aria-hidden />
        Ledgerly
      </div>
      {children}
    </main>
  );
}
