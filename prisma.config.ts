// Prisma CLI configuration (migrations, seeding, which database to talk to).
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Migrations should use Neon's *direct* (non-pooled) connection when available.
    // Falls back to DATABASE_URL (e.g. local or CI Postgres).
    // `prisma generate` doesn't connect, so an empty value is fine there.
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
