import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";

export const metadata: Metadata = { title: "Import · Ledgerly" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import" description="Upload a CSV export from your bank." />
      <Card>
        <CardContent className="text-sm text-muted-foreground">
          Coming soon: CSV upload for RBC, TD, Scotiabank and CIBC.
        </CardContent>
      </Card>
    </>
  );
}
