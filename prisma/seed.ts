/**
 * Seeds the database with a demo user you can sign in as:
 *
 *   email:    demo@ledgerly.test
 *   password: ledgerly-demo-123
 *
 * Run with `npm run db:seed`. Safe to re-run: it deletes the demo user (and,
 * through cascades, all of their data) and recreates it from scratch.
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_CATEGORIES } from "../src/lib/categorize/defaults";

const DEMO_EMAIL = "demo@ledgerly.test";
const DEMO_PASSWORD = "ledgerly-demo-123";

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  await db.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await db.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Demo Student",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
    },
  });

  await db.financialAccount.createMany({
    data: [
      { userId: user.id, name: "Student Chequing", type: "CHEQUING", institution: "RBC" },
      { userId: user.id, name: "Student Visa", type: "CREDIT", institution: "TD" },
    ],
  });

  await db.category.createMany({
    data: DEFAULT_CATEGORIES.map((c) => ({ ...c, userId: user.id })),
  });
  const categories = await db.category.findMany({ where: { userId: user.id } });
  const idOf = (name: string) => {
    const found = categories.find((c) => c.name === name);
    if (!found) throw new Error(`Missing category ${name}`);
    return found.id;
  };

  await db.rule.createMany({
    data: (
      [
        { pattern: "GROCER", matchType: "CONTAINS", categoryId: idOf("Groceries"), priority: 10 },
        {
          pattern: "CITY TRANSIT",
          matchType: "STARTS_WITH",
          categoryId: idOf("Transportation"),
          priority: 20,
        },
        { pattern: "CAFE", matchType: "CONTAINS", categoryId: idOf("Dining Out"), priority: 30 },
        {
          pattern: "STREAMFLIX|TUNEBOX",
          matchType: "REGEX",
          categoryId: idOf("Subscriptions"),
          priority: 40,
        },
        { pattern: "PAYROLL", matchType: "CONTAINS", categoryId: idOf("Income"), priority: 50 },
      ] as const
    ).map((r) => ({ ...r, userId: user.id })),
  });

  console.log(`Seeded demo user ${DEMO_EMAIL} with 2 accounts, 10 categories and 5 rules.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
