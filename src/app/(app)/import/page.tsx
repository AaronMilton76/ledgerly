import type { Metadata } from "next";
import { Suspense } from "react";
import { AddAccountDialog, DeleteAccountButton } from "@/components/import/account-dialogs";
import { ImportForm } from "@/components/import/import-form";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { getAccounts, getRecentImports } from "@/server/queries/accounts";

export const metadata: Metadata = { title: "Import · Ledgerly" };

const TYPE_LABEL = { CHEQUING: "Chequing", SAVINGS: "Savings", CREDIT: "Credit card" } as const;

export default function ImportPage() {
  return (
    <>
      <PageHeader
        title="Import"
        description="Upload a CSV export from RBC, TD, Scotiabank or CIBC. Duplicates are skipped automatically."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading your accounts…</p>}>
        <ImportContent />
      </Suspense>
    </>
  );
}

async function ImportContent() {
  const userId = await requireUser();
  const [accounts, imports] = await Promise.all([getAccounts(userId), getRecentImports(userId)]);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Upload a statement</CardTitle>
          <CardDescription>
            In online banking, download your transactions as CSV, then choose the file here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm accounts={accounts.map((a) => ({ id: a.id, name: a.name }))} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Your accounts</CardTitle>
            <CardDescription>Each account remembers its bank&apos;s CSV format.</CardDescription>
          </div>
          <AddAccountDialog />
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No accounts yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Bank</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Transactions</TableHead>
                  <TableHead className="w-10">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell className="font-medium">{a.name}</TableCell>
                    <TableCell>{a.institution}</TableCell>
                    <TableCell>
                      <Badge variant="secondary">{TYPE_LABEL[a.type]}</Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a._count.transactions}
                    </TableCell>
                    <TableCell>
                      <DeleteAccountButton
                        accountId={a.id}
                        name={a.name}
                        count={a._count.transactions}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent imports</CardTitle>
        </CardHeader>
        <CardContent>
          {imports.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing imported yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>File</TableHead>
                  <TableHead>Account</TableHead>
                  <TableHead>When</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead className="text-right">Added</TableHead>
                  <TableHead className="text-right">Skipped</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {imports.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="max-w-48 truncate font-medium">{b.fileName}</TableCell>
                    <TableCell>{b.financialAccount.name}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {b.createdAt.toLocaleString("en-CA", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{b.rowCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{b.insertedCount}</TableCell>
                    <TableCell className="text-right tabular-nums">{b.skippedCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
