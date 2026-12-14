import { expect, test } from "@playwright/test";
import { signUpFreshUser } from "./helpers";

test("the sign-in page loads", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.getByText("Sign in", { exact: true }).first()).toBeVisible();
  await expect(page.getByLabel("Email")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
});

test("signed-out visitors are sent to sign-in", async ({ page }) => {
  await page.goto("/transactions");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("wrong password shows an error and keeps the email", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("nobody@e2e.ledgerly.test");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Incorrect email or password.")).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("nobody@e2e.ledgerly.test");
});

test("sign up, sign out, and sign back in", async ({ page }) => {
  const { email, password } = await signUpFreshUser(page);
  await expect(page.getByText("No transactions yet")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
