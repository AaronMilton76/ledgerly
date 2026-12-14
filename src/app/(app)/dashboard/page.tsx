import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Dashboard · Ledgerly" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Your spending at a glance." />
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Coming soon: monthly spending by category and budget progress.
        </CardContent>
      </Card>
    </>
  );
}
