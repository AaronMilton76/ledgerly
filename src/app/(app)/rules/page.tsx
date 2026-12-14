import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { DeleteCategoryButton, NewCategoryForm, NewRuleForm } from "@/components/rules/rule-forms";
import { CategoryBadge } from "@/components/category-badge";
import { Button } from "@/components/ui/button";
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
import { isAIEnabled } from "@/lib/categorize/ai";
import { deleteRuleAction, moveRuleAction } from "@/server/actions/rules";
import { getCategories, getRules } from "@/server/queries/categorize";

export const metadata: Metadata = { title: "Rules · Ledgerly" };

const MATCH_LABEL = {
  CONTAINS: "contains",
  STARTS_WITH: "starts with",
  REGEX: "matches regex",
} as const;

export default function RulesPage() {
  return (
    <>
      <PageHeader
        title="Rules"
        description="Rules categorize transactions automatically. They're checked top to bottom, and the first match wins."
      />
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading rules…</p>}>
        <RulesContent />
      </Suspense>
    </>
  );
}

async function RulesContent() {
  const userId = await requireUser();
  const [rules, categories] = await Promise.all([getRules(userId), getCategories(userId)]);
  const categoryOptions = categories.map((c) => ({ value: c.id, label: c.name }));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <Card>
        <CardHeader>
          <CardTitle>Your rules</CardTitle>
          <CardDescription>
            {isAIEnabled()
              ? "Anything no rule matches is sent to AI for a suggested category."
              : "Anything no rule matches is left uncategorized. Set OPENAI_API_KEY to enable AI suggestions."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <NewRuleForm categories={categoryOptions} />
          {rules.length === 0 ? (
            <p className="text-sm text-muted-foreground">No rules yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>When description…</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="w-28">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rules.map((rule, i) => (
                  <TableRow key={rule.id}>
                    <TableCell className="text-muted-foreground tabular-nums">{i + 1}</TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">{MATCH_LABEL[rule.matchType]} </span>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{rule.pattern}</code>
                    </TableCell>
                    <TableCell>
                      <CategoryBadge name={rule.category.name} color={rule.category.color} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <RuleButton
                          action={moveRuleAction}
                          id={rule.id}
                          direction="up"
                          label="Move up"
                          disabled={i === 0}
                        >
                          <ArrowUp className="size-4" aria-hidden />
                        </RuleButton>
                        <RuleButton
                          action={moveRuleAction}
                          id={rule.id}
                          direction="down"
                          label="Move down"
                          disabled={i === rules.length - 1}
                        >
                          <ArrowDown className="size-4" aria-hidden />
                        </RuleButton>
                        <RuleButton action={deleteRuleAction} id={rule.id} label="Delete rule">
                          <Trash2 className="size-4" aria-hidden />
                        </RuleButton>
                      </div>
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
          <CardTitle>Categories</CardTitle>
          <CardDescription>Used by rules, budgets and the dashboard.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ul className="flex flex-col gap-1">
            {categories.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                <CategoryBadge name={c.name} color={c.color} />
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">
                  {c._count.transactions}
                </span>
                <DeleteCategoryButton
                  id={c.id}
                  name={c.name}
                  transactions={c._count.transactions}
                  rules={c._count.rules}
                />
              </li>
            ))}
          </ul>
          <NewCategoryForm />
        </CardContent>
      </Card>
    </div>
  );
}

/** Small icon button that submits a server action for one rule. Works without JavaScript. */
function RuleButton({
  action,
  id,
  direction,
  label,
  disabled,
  children,
}: {
  action: (formData: FormData) => Promise<void>;
  id: string;
  direction?: "up" | "down";
  label: string;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      {direction && <input type="hidden" name="direction" value={direction} />}
      <Button type="submit" variant="ghost" size="icon-sm" aria-label={label} disabled={disabled}>
        {children}
      </Button>
    </form>
  );
}
