"use client";

import { Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { FormSelect } from "@/components/form-select";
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
import { createAccountAction, deleteAccountAction } from "@/server/actions/accounts";

const ACCOUNT_TYPES = [
  { value: "CHEQUING", label: "Chequing" },
  { value: "SAVINGS", label: "Savings" },
  { value: "CREDIT", label: "Credit card" },
];

const INSTITUTIONS = [
  "RBC",
  "TD",
  "Scotiabank",
  "CIBC",
  "BMO",
  "Desjardins",
  "Tangerine",
  "Simplii",
  "Other",
].map((name) => ({ value: name, label: name }));

/** "Add account" button + dialog. Closes itself when the account is created. */
export function AddAccountDialog() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    async (prev: FormState, formData: FormData) => {
      const result = await createAccountAction(prev, formData);
      if (result?.ok) setOpen(false);
      return result;
    },
    undefined,
  );
  const errors = state?.fieldErrors ?? {};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button size="sm" />}>
        <Plus className="size-4" aria-hidden />
        Add account
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add an account</DialogTitle>
          <DialogDescription>
            A bank account or credit card you&apos;ll upload statements for.
          </DialogDescription>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="account-name">Name</Label>
            <Input
              id="account-name"
              name="name"
              placeholder="e.g. Student Chequing"
              aria-invalid={!!errors.name}
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name[0]}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="account-type">Type</Label>
            <FormSelect
              id="account-type"
              name="type"
              options={ACCOUNT_TYPES}
              aria-invalid={!!errors.type}
            />
            {errors.type && <p className="text-sm text-destructive">{errors.type[0]}</p>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="account-institution">Bank</Label>
            <FormSelect
              id="account-institution"
              name="institution"
              options={INSTITUTIONS}
              aria-invalid={!!errors.institution}
            />
            {errors.institution && (
              <p className="text-sm text-destructive">{errors.institution[0]}</p>
            )}
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding…" : "Add account"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Trash button that asks for confirmation before deleting an account and its transactions. */
export function DeleteAccountButton({
  accountId,
  name,
  count,
}: {
  accountId: string;
  name: string;
  count: number;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} />}
      >
        <Trash2 className="size-4" aria-hidden />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            This permanently deletes the account and its {count} transaction{count === 1 ? "" : "s"}
            . This can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>
        <form action={deleteAccountAction}>
          <input type="hidden" name="accountId" value={accountId} />
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
            <Button type="submit" variant="destructive">
              Delete account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
