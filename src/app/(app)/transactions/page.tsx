import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Transactions · Ledgerly" };

export default function TransactionsPage() {
  return (
    <>
      <PageHeader title="Transactions" description="Everything you've imported." />
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Coming soon: a searchable list of your transactions.
        </CardContent>
      </Card>
    </>
  );
}
