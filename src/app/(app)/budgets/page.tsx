import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Budgets · Ledgerly" };

export default function BudgetsPage() {
  return (
    <>
      <PageHeader title="Budgets" description="Monthly limits per category." />
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Coming soon: monthly budgets with progress bars.
        </CardContent>
      </Card>
    </>
  );
}
