import "dotenv/config";
import { Client } from "pg";
import { E2E_EMAIL_DOMAIN } from "./helpers";

/**
 * Deletes every account the e2e tests created; the database cascades the delete to
 * their accounts, transactions, rules and budgets. Uses plain `pg` because Playwright
 * can't load the generated Prisma client (an ES module).
 */
export default async function globalTeardown() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rowCount } = await client.query(`DELETE FROM "User" WHERE email LIKE $1`, [
      `%@${E2E_EMAIL_DOMAIN}`,
    ]);
    console.log(`Removed ${rowCount} e2e test user(s).`);
  } finally {
    await client.end();
  }
}
