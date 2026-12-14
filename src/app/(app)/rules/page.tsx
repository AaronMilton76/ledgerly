import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Rules · Ledgerly" };

export default function RulesPage() {
  return (
    <>
      <PageHeader title="Rules" description="Automatically categorize transactions." />
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Coming soon: rules like “description contains GROCER → Groceries”.
        </CardContent>
      </Card>
    </>
  );
}
