import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import type { BudgetStatus } from "@/lib/budgets/progress";
import { formatCents } from "@/lib/money";

const STATUS = {
  ok: {
    label: "On track",
    icon: CheckCircle2,
    fill: "var(--viz-accent)",
    iconColor: "var(--viz-good)",
  },
  warning: {
    label: "Close to limit",
    icon: AlertTriangle,
    fill: "var(--viz-warning)",
    iconColor: "var(--viz-warning)",
  },
  over: {
    label: "Over budget",
    icon: XCircle,
    fill: "var(--viz-critical)",
    iconColor: "var(--viz-critical)",
  },
} as const;

/**
 * A meter: how much of a monthly limit is spent. The fill colour carries severity,
 * but the status is ALSO shown as an icon + words, so it never relies on colour alone.
 */
export function BudgetMeter({
  spentCents,
  limitCents,
  status,
}: {
  spentCents: number;
  limitCents: number;
  status: BudgetStatus;
}) {
  const { label, icon: Icon, fill, iconColor } = STATUS[status];
  const percent = limitCents > 0 ? Math.min(100, (spentCents / limitCents) * 100) : 0;
  const remaining = limitCents - spentCents;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={limitCents / 100}
        aria-valuenow={spentCents / 100}
        aria-valuetext={`${formatCents(spentCents)} of ${formatCents(limitCents)} spent, ${label}`}
        className="h-2 w-full overflow-hidden rounded-full"
        style={{ backgroundColor: "var(--viz-track)" }}
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${percent}%`, backgroundColor: fill }}
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Icon className="size-3.5" style={{ color: iconColor }} aria-hidden />
          {label}
        </span>
        <span className="tabular-nums">
          {formatCents(spentCents)} of {formatCents(limitCents)} ·{" "}
          {remaining >= 0 ? `${formatCents(remaining)} left` : `${formatCents(-remaining)} over`}
        </span>
      </div>
    </div>
  );
}
