"use client";

import { Sparkles } from "lucide-react";
import Form from "next/form";
import { useState, useTransition } from "react";
import { FormSelect, type SelectOption } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  categorizeUncategorizedAction,
  setTransactionCategoryAction,
} from "@/server/actions/transactions";

/**
 * Filter bar. Next's <Form> turns a GET form into client-side navigation:
 * submitting just changes the URL (?q=...&account=...), and the page re-renders.
 */
export function TransactionFilters({
  accounts,
  categories,
  current,
}: {
  accounts: SelectOption[];
  categories: SelectOption[];
  current: { q?: string; account?: string; category?: string; review?: string; month?: string };
}) {
  return (
    <Form action="/transactions" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
      <Input
        name="q"
        placeholder="Search description or merchant"
        defaultValue={current.q}
        aria-label="Search"
        className="lg:col-span-2"
      />
      <FormSelect
        name="account"
        options={[{ value: "", label: "All accounts" }, ...accounts]}
        defaultValue={current.account ?? ""}
        placeholder="All accounts"
        aria-label="Account"
      />
      <FormSelect
        name="category"
        options={[
          { value: "", label: "All categories" },
          { value: "none", label: "Uncategorized" },
          ...categories,
        ]}
        defaultValue={current.category ?? ""}
        placeholder="All categories"
        aria-label="Category"
      />
      <Input name="month" type="month" defaultValue={current.month} aria-label="Month" />
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1.5 text-sm whitespace-nowrap">
          <input type="checkbox" name="review" value="1" defaultChecked={current.review === "1"} />
          Needs review
        </label>
        <Button type="submit" variant="outline" size="sm">
          Filter
        </Button>
      </div>
    </Form>
  );
}

/** Inline category picker for one transaction. Picking saves immediately (as MANUAL). */
export function CategoryCell({
  transactionId,
  categoryId,
  categories,
}: {
  transactionId: string;
  categoryId: string | null;
  categories: SelectOption[];
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <div className="flex flex-col gap-1">
      <FormSelect
        options={[{ value: "", label: "Uncategorized" }, ...categories]}
        value={categoryId ?? ""}
        placeholder="Uncategorized"
        aria-label="Category"
        className="h-7 w-40 text-xs"
        onValueChange={(value) =>
          startTransition(async () => {
            const result = await setTransactionCategoryAction({ transactionId, categoryId: value });
            setError(result.error);
          })
        }
      />
      {pending && <span className="text-xs text-muted-foreground">Saving…</span>}
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}

/** Button that asks the AI to categorize everything still uncategorized. */
export function CategorizeWithAIButton() {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string>();

  return (
    <div className="flex items-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await categorizeUncategorizedAction();
            setMessage(
              "error" in result
                ? result.error
                : `AI categorized ${result.summary.byAI}; ${result.summary.uncategorized} still need you.`,
            );
          })
        }
      >
        <Sparkles className="size-4" aria-hidden />
        {pending ? "Asking AI…" : "Categorize with AI"}
      </Button>
      {message && <span className="text-sm text-muted-foreground">{message}</span>}
    </div>
  );
}
