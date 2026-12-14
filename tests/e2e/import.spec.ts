import path from "node:path";
import { expect, test } from "@playwright/test";
import { signUpFreshUser } from "./helpers";

const sample = (name: string) => path.join(__dirname, "../../sample-data", name);

test("import a bank CSV, skip duplicates, and see it on the dashboard", async ({ page }) => {
  await signUpFreshUser(page);

  // A new user has no accounts yet: add one.
  await page.goto("/import");
  await page.getByRole("button", { name: "Add account" }).click();
  await page.getByLabel("Name").fill("Chequing");
  await page.getByLabel("Type").click();
  await page.getByRole("option", { name: "Chequing" }).click();
  await page.getByLabel("Bank").click();
  await page.getByRole("option", { name: "RBC" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add account" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  // The import result box (Next.js's dev "Rendering…" badge is also a status element).
  const result = page.getByRole("status").filter({ hasText: "Imported rbc-chequing.csv" });

  // First import: all 15 rows are new.
  await page.getByLabel("CSV file").setInputFiles(sample("rbc-chequing.csv"));
  await page.getByRole("button", { name: "Import transactions" }).click();
  await expect(result).toContainText("15 new transactions added, 0 duplicates");
  await expect(result).toContainText("RBC Royal Bank (detected)");

  // Same file again: everything is a duplicate.
  await page.getByRole("button", { name: "Import transactions" }).click();
  await expect(result).toContainText("0 new transactions added, 15 duplicates");

  // The dashboard now has data for November 2026.
  await page.goto("/dashboard");
  await expect(page.getByText("November 2026").first()).toBeVisible();
  // Nothing is categorized yet for a new user, so it all shows as "Uncategorized".
  await page.getByText("View as table").first().click();
  const table = page.getByRole("table", { name: "Spending by category" });
  await expect(table.getByRole("cell", { name: "Uncategorized" })).toBeVisible();
});
