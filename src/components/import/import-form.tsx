"use client";

import { CheckCircle2, FileWarning, Upload } from "lucide-react";
import { useActionState, useRef, useState, useTransition } from "react";
import { FormSelect, type SelectOption } from "@/components/form-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ColumnMapping, DateFormat } from "@/lib/import/types";
import { importCsvAction, type ImportState } from "@/server/actions/import";

const BANK_OPTIONS: SelectOption[] = [
  { value: "AUTO", label: "Detect automatically" },
  { value: "RBC", label: "RBC Royal Bank" },
  { value: "TD", label: "TD Canada Trust" },
  { value: "SCOTIABANK", label: "Scotiabank" },
  { value: "CIBC", label: "CIBC" },
];

const DATE_FORMAT_OPTIONS: SelectOption[] = [
  { value: "YMD", label: "Year-Month-Day (2026-11-03)" },
  { value: "MDY", label: "Month/Day/Year (11/03/2026)" },
  { value: "DMY", label: "Day/Month/Year (03/11/2026)" },
];

type Props = { accounts: { id: string; name: string }[] };

/**
 * Upload form. Holds the chosen File in state so that, if the bank format isn't
 * recognised, the user can map the columns and resubmit without picking the file again.
 */
export function ImportForm({ accounts }: Props) {
  const [state, formAction] = useActionState(importCsvAction, { status: "idle" } as ImportState);
  const [pending, startTransition] = useTransition();
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [bank, setBank] = useState("AUTO");
  const [file, setFile] = useState<File | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  // The remembered choice can go stale (first account just added, or the chosen one deleted):
  // fall back to the first account instead of showing an empty picker.
  const selectedAccountId = accounts.some((a) => a.id === accountId)
    ? accountId
    : (accounts[0]?.id ?? "");

  function submit(extra?: { mapping: ColumnMapping }) {
    if (!file) return;
    const formData = new FormData();
    formData.set("accountId", selectedAccountId);
    formData.set("file", file);
    formData.set("bank", extra ? "CUSTOM" : bank);
    if (extra) formData.set("mapping", JSON.stringify(extra.mapping));
    startTransition(() => formAction(formData));
  }

  if (accounts.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Add an account first, then upload its CSV here.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form
        className="grid gap-4 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="import-account">Account</Label>
          <FormSelect
            id="import-account"
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
            value={selectedAccountId}
            onValueChange={setAccountId}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="import-bank">Bank format</Label>
          <FormSelect
            id="import-bank"
            options={BANK_OPTIONS}
            value={bank}
            onValueChange={setBank}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="import-file">CSV file</Label>
          <Input
            id="import-file"
            ref={fileInput}
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={!file || !selectedAccountId || pending}>
            <Upload className="size-4" aria-hidden />
            {pending ? "Importing…" : "Import transactions"}
          </Button>
        </div>
      </form>

      {state.status === "error" && (
        <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
          <FileWarning className="size-4" aria-hidden />
          {state.error}
        </p>
      )}

      {state.status === "done" && (
        <div role="status" className="rounded-lg border bg-muted/40 p-4 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="size-4 text-green-600" aria-hidden />
            Imported {state.fileName}
          </p>
          <p className="mt-1 text-muted-foreground">
            {state.inserted} new transaction{state.inserted === 1 ? "" : "s"} added, {state.skipped}{" "}
            duplicate
            {state.skipped === 1 ? "" : "s"} skipped. Format: {state.formatLabel}.
          </p>
          {state.inserted > 0 && (
            <p className="mt-1 text-muted-foreground">
              Categorized {state.categorized.byRule} by your rules
              {state.categorized.byAI > 0 && `, ${state.categorized.byAI} by AI`}
              {state.categorized.uncategorized > 0 &&
                `; ${state.categorized.uncategorized} need a category (see Transactions)`}
              .
            </p>
          )}
          {state.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-destructive">
              {state.errors.map((e) => (
                <li key={e.rowNumber}>
                  Line {e.rowNumber}: {e.error}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {state.status === "needsMapping" && (
        <MappingEditor
          // A new file means a fresh editor.
          key={`${state.fileName}-${state.headers.join("|")}`}
          headers={state.headers}
          sampleRows={state.sampleRows}
          pending={pending}
          onSubmit={(mapping) => submit({ mapping })}
        />
      )}
    </div>
  );
}

/** Lets the user say which column is the date, description and amount for an unknown bank. */
function MappingEditor({
  headers,
  sampleRows,
  pending,
  onSubmit,
}: {
  headers: string[];
  sampleRows: string[][];
  pending: boolean;
  onSubmit: (mapping: ColumnMapping) => void;
}) {
  const columns = headers.map((h) => ({ value: h, label: h }));
  const [date, setDate] = useState("");
  const [dateFormat, setDateFormat] = useState<DateFormat>("YMD");
  const [description, setDescription] = useState("");
  const [amountKind, setAmountKind] = useState<"signed" | "debitCredit">("signed");
  const [amount, setAmount] = useState("");
  const [invert, setInvert] = useState(false);
  const [debit, setDebit] = useState("");
  const [credit, setCredit] = useState("");

  const complete =
    date && description && (amountKind === "signed" ? amount : debit && credit && debit !== credit);

  return (
    <div className="flex flex-col gap-4 rounded-lg border p-4">
      <div>
        <h3 className="font-medium">We didn&apos;t recognise this file&apos;s layout</h3>
        <p className="text-sm text-muted-foreground">
          Tell us which column is which. We&apos;ll remember it for this account.
        </p>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              {headers.map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sampleRows.map((row, i) => (
              <TableRow key={i}>
                {row.map((cell, j) => (
                  <TableCell key={j} className="whitespace-nowrap">
                    {cell}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date column" id="map-date">
          <FormSelect id="map-date" options={columns} value={date} onValueChange={setDate} />
        </Field>
        <Field label="Date format" id="map-date-format">
          <FormSelect
            id="map-date-format"
            options={DATE_FORMAT_OPTIONS}
            value={dateFormat}
            onValueChange={(v) => setDateFormat(v as DateFormat)}
          />
        </Field>
        <Field label="Description column" id="map-description">
          <FormSelect
            id="map-description"
            options={columns}
            value={description}
            onValueChange={setDescription}
          />
        </Field>
        <Field label="Amounts are in…" id="map-amount-kind">
          <FormSelect
            id="map-amount-kind"
            options={[
              { value: "signed", label: "One column (negative = spending)" },
              { value: "debitCredit", label: "Separate debit and credit columns" },
            ]}
            value={amountKind}
            onValueChange={(v) => setAmountKind(v as "signed" | "debitCredit")}
          />
        </Field>
        {amountKind === "signed" ? (
          <>
            <Field label="Amount column" id="map-amount">
              <FormSelect
                id="map-amount"
                options={columns}
                value={amount}
                onValueChange={setAmount}
              />
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={invert}
                onChange={(e) => setInvert(e.target.checked)}
              />
              Purchases are shown as positive numbers
            </label>
          </>
        ) : (
          <>
            <Field label="Debit (money out) column" id="map-debit">
              <FormSelect id="map-debit" options={columns} value={debit} onValueChange={setDebit} />
            </Field>
            <Field label="Credit (money in) column" id="map-credit">
              <FormSelect
                id="map-credit"
                options={columns}
                value={credit}
                onValueChange={setCredit}
              />
            </Field>
          </>
        )}
      </div>

      <div>
        <Button
          type="button"
          disabled={!complete || pending}
          onClick={() =>
            onSubmit({
              date,
              dateFormat,
              description: [description],
              amount:
                amountKind === "signed"
                  ? { kind: "signed", column: amount, invert }
                  : { kind: "debitCredit", debit, credit },
            })
          }
        >
          {pending ? "Importing…" : "Import with this mapping"}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
