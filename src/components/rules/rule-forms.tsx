"use client";

import { Plus, Trash2 } from "lucide-react";
import { useActionState, useRef } from "react";
import { FormSelect, type SelectOption } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/form";
import {
  createCategoryAction,
  createRuleAction,
  deleteCategoryAction,
} from "@/server/actions/rules";

const MATCH_TYPES: SelectOption[] = [
  { value: "CONTAINS", label: "contains" },
  { value: "STARTS_WITH", label: "starts with" },
  { value: "REGEX", label: "matches regex" },
];

/** "When description [contains] [text] → [category]" form. */
export function NewRuleForm({ categories }: { categories: SelectOption[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await createRuleAction(prev, formData);
      if (result?.ok) formRef.current?.reset();
      return result;
    },
    undefined,
  );
  const errors = state?.fieldErrors ?? {};

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_1fr_auto] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-match">When description</Label>
          <FormSelect
            id="rule-match"
            name="matchType"
            options={MATCH_TYPES}
            defaultValue="CONTAINS"
            className="w-full sm:w-40"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-pattern">Text</Label>
          <Input
            id="rule-pattern"
            name="pattern"
            placeholder="e.g. GROCER"
            aria-invalid={!!errors.pattern}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rule-category">Category</Label>
          <FormSelect
            id="rule-category"
            name="categoryId"
            options={categories}
            aria-invalid={!!errors.categoryId}
          />
        </div>
        <Button type="submit" disabled={pending}>
          <Plus className="size-4" aria-hidden />
          {pending ? "Adding…" : "Add rule"}
        </Button>
      </div>
      {(errors.pattern || errors.categoryId || errors.matchType) && (
        <p className="text-sm text-destructive">
          {errors.pattern?.[0] ?? errors.categoryId?.[0] ?? errors.matchType?.[0]}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="text-sm text-muted-foreground">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** Name + colour form for a new category. */
export function NewCategoryForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await createCategoryAction(prev, formData);
      if (result?.ok) formRef.current?.reset();
      return result;
    },
    undefined,
  );
  const errors = state?.fieldErrors ?? {};

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="category-name">New category</Label>
          <Input
            id="category-name"
            name="name"
            placeholder="e.g. Coffee"
            aria-invalid={!!errors.name}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="category-color" className="sr-only">
            Colour
          </Label>
          <input
            id="category-color"
            name="color"
            type="color"
            defaultValue="#64748b"
            className="h-8 w-10 cursor-pointer rounded-md border bg-transparent p-0.5"
          />
        </div>
        <Button type="submit" variant="outline" disabled={pending}>
          Add
        </Button>
      </div>
      {(errors.name || errors.color) && (
        <p className="text-sm text-destructive">{errors.name?.[0] ?? errors.color?.[0]}</p>
      )}
    </form>
  );
}

/** Trash button with a confirmation explaining what deleting a category does. */
export function DeleteCategoryButton({
  id,
  name,
  transactions,
  rules,
}: {
  id: string;
  name: string;
  transactions: number;
  rules: number;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="ghost" size="icon-xs" aria-label={`Delete ${name}`} />}
      >
        <Trash2 className="size-3" aria-hidden />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            {transactions} transaction{transactions === 1 ? "" : "s"} will become uncategorized, and{" "}
            {rules} rule{rules === 1 ? "" : "s"} and any budget for this category will be deleted.
          </DialogDescription>
        </DialogHeader>
        <form action={deleteCategoryAction}>
          <input type="hidden" name="id" value={id} />
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" variant="destructive">
              Delete category
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
