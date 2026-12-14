import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { addMonths, monthLabel } from "@/lib/budgets/month";

/** "‹ November 2026 ›" switcher. Each month is its own URL (?month=2026-11). */
export function MonthNav({ month, basePath }: { month: string; basePath: string }) {
  const linkClass = buttonVariants({ variant: "outline", size: "icon-sm" });
  return (
    <div className="flex items-center gap-2">
      <Link
        href={`${basePath}?month=${addMonths(month, -1)}`}
        className={linkClass}
        aria-label="Previous month"
      >
        <ChevronLeft className="size-4" aria-hidden />
      </Link>
      <span className="min-w-36 text-center text-sm font-medium">{monthLabel(month)}</span>
      <Link
        href={`${basePath}?month=${addMonths(month, 1)}`}
        className={linkClass}
        aria-label="Next month"
      >
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
