import { expect, type Page } from "@playwright/test";

/** Every account the e2e tests create uses this domain, so teardown can delete them. */
export const E2E_EMAIL_DOMAIN = "e2e.ledgerly.test";

/** Signs up a fresh, empty account and lands on the dashboard. */
export async function signUpFreshUser(page: Page): Promise<{ email: string; password: string }> {
  const email = `user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@${E2E_EMAIL_DOMAIN}`;
  const password = "e2e-password-123";
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("E2E Student");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return { email, password };
}
