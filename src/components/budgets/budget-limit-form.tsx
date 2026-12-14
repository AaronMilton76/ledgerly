"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/lib/form";
import { setBudgetAction } from "@/server/actions/budgets";

/** "$ [250.00] Save" for one category's monthly limit. Empty or 0 removes the budget. */
export function BudgetLimitForm({
  categoryId,
  categoryName,
  month,
  limitCents,
}: {
  categoryId: string;
  categoryName: string;
  month: string;
  limitCents: number | null;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    setBudgetAction,
    undefined,
  );

  return (
    <form action={formAction} className="flex flex-col items-end gap-1">
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="month" value={month} />
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-muted-foreground">$</span>
        <Input
          name="limit"
          inputMode="decimal"
          defaultValue={limitCents ? (limitCents / 100).toFixed(2) : ""}
          placeholder="No limit"
          aria-label={`Monthly limit for ${categoryName}`}
          className="h-8 w-28 text-right tabular-nums"
        />
        <Button type="submit" size="sm" variant="outline" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </div>
      {state?.error && <p className="text-xs text-destructive">{state.error}</p>}
    </form>
  );
}
