# Ledgerly

Budgeting for students. Import CSV exports from Canadian banks, let rules (and optionally AI) categorize your spending, and track monthly budgets on a dashboard.

## Live demo

**https://ledgerly-wine-six.vercel.app**

Sign in with the demo account (`demo@ledgerly.test` / `ledgerly-demo-123`), or create your own. Sample bank CSVs to import are in [`sample-data/`](sample-data/).

## Screenshots

![Dashboard: spending KPIs, spending by category, 6-month trend, budget progress and recent transactions](docs/screenshots/dashboard.png)

| Transactions | Budgets |
| --- | --- |
| ![Transactions page with search, filters and inline categories](docs/screenshots/transactions.png) | ![Monthly budgets with on-track, close and over status](docs/screenshots/budgets.png) |

_Screenshots use the made-up data in `sample-data/`._

## Features

- **Email + password accounts.** Passwords are hashed with bcrypt; sessions are encrypted cookies that are re-checked against the database on every request.
- **CSV import for RBC, TD, Scotiabank and CIBC.** The bank is detected automatically, including headerless exports. Unknown formats get a one-time column-mapping step that each account remembers.
- **Duplicate-safe.** Re-importing an overlapping statement skips transactions you already have, while two identical purchases on the same day are both kept.
- **Rules engine.** "Description contains / starts with / matches regex → category", checked in priority order. Editing rules re-categorizes existing transactions.
- **Optional AI fallback.** When `OPENAI_API_KEY` is set, transactions no rule matches are sent (description and amount only) to OpenAI with structured outputs. Low-confidence answers are flagged for review. Manual choices are never overwritten.
- **Transactions page.** Search, filter by account, category, month or "needs review", and recategorize inline.
- **Monthly budgets.** Per-category limits with on-track / close / over status, plus "copy last month".
- **Dashboard.** Spending KPIs, spending by category, a 6-month trend, budget progress and recent transactions.

## Tech stack

| Area          | Choice                                                                                   |
| ------------- | ---------------------------------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript (strict) |
| UI            | Tailwind CSS v4, shadcn/ui (Base UI), lucide icons, Recharts                             |
| Database      | PostgreSQL on Neon, Prisma 7 with the `pg` driver adapter                                |
| Auth          | Auth.js v5 Credentials provider, bcrypt (`bcryptjs`)                                     |
| Validation    | Zod 4                                                                                    |
| CSV parsing   | Papa Parse                                                                               |
| AI (optional) | OpenAI Node SDK (Responses API, structured outputs)                                      |
| Testing       | Vitest (unit), Playwright (end-to-end)                                                   |
| Tooling       | ESLint, Prettier, GitHub Actions                                                         |

## Architecture

```
src/
  app/
    (auth)/            sign-in, sign-up (public)
    (app)/             dashboard, transactions, import, rules, budgets (signed-in only)
    api/auth/          Auth.js endpoints
    session-expired/   clears a stale session cookie
  proxy.ts             fast cookie-only check that redirects signed-out visitors
  lib/
    auth.ts            Auth.js config, getCurrentUser(), requireUser()
    db.ts              Prisma client singleton
    import/            parseCsv -> applyColumnMapping -> normalizeTransaction
                       -> fingerprintTransaction -> importTransactions
    categorize/        matchRules, categorizeWithAI, categorizeBatch
    budgets/           month helpers, budget progress, dashboard queries
  server/
    actions/           Server Actions, one file per area, each validates input with Zod
    queries/           read-only data loaders
  components/          UI (shadcn components in components/ui)
prisma/                schema, migrations, seed
sample-data/           made-up RBC / TD / Scotiabank CSVs
tests/unit, tests/e2e
```

A request flows like this: `proxy.ts` turns away visitors with no session cookie. The `(app)` layout renders the page frame immediately and checks the session (against the database) inside `<Suspense>`. Pages load their data in async Server Components, and forms call Server Actions, which re-check the user, validate with Zod, write through Prisma and revalidate.

## Key decisions

- **Money is integer cents.** `0.1 + 0.2 !== 0.3` in JavaScript, so amounts are stored and summed as integers, and formatted only for display.
- **Fingerprints with an occurrence counter.** A hash of date + amount + normalized description identifies a transaction, so overlapping statements de-duplicate. Numbering repeats within a file keeps two genuine $4.50 coffees on the same day.
- **The import pipeline is pure functions.** Everything except the final database write is plain input → output, so it is unit-tested against the sample files without a database.
- **Rules before AI, and the user always wins.** Rules are free and predictable; AI only sees what rules miss, and only when a key is configured. Manual categories are never touched by either, and editing rules never re-calls the AI.
- **Sessions are verified against the database.** A signed JWT cookie stays valid after its user is deleted, so `getCurrentUser()` confirms the user still exists (cached once per request).
- **The standard `pg` driver adapter instead of Neon's serverless driver.** It works with Neon _and_ with the plain Postgres container used in CI.
- **Cache Components.** Each page's frame is prerendered and per-user data streams in through `<Suspense>`, so pages paint instantly.
- **Charts use one accent hue.** Spending by category is ranked bars in one colour (with each category's colour as a dot by its name) rather than a 10-colour pie, which keeps it readable for colour-blind users. Budget status is always icon + word, never colour alone.

## Running locally

**Prerequisites:** Node.js 26 (see `.nvmrc`; `nvm use` picks it up) and a Postgres database. A free [Neon](https://neon.tech) project works well.

1. Install dependencies (this also generates the Prisma client):

   ```bash
   npm install
   ```

2. Create your environment file and fill it in:

   ```bash
   cp .env.example .env
   ```

   - `DATABASE_URL`: Neon's **pooled** connection string.
   - `DIRECT_URL`: Neon's **direct** connection string (same, without `-pooler`), used for migrations.
   - `AUTH_SECRET`: generate one with `openssl rand -base64 33`.
   - `OPENAI_API_KEY` (optional): enables AI categorization.

3. Create the tables and load the demo data:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start the app and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

   Sign in as the demo user (`demo@ledgerly.test` / `ledgerly-demo-123`), go to **Import**, and upload the files in `sample-data/`.

## Testing

```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm test            # Vitest unit tests (no database needed)
npm run test:e2e    # Playwright: starts the app and drives a real browser
```

The end-to-end tests need the database from `.env` and a one-time `npx playwright install chromium`. They sign up throwaway users on the `e2e.ledgerly.test` domain and delete them afterwards. CI (`.github/workflows/ci.yml`) runs everything on every push against a Postgres 16 service container.

## Roadmap

- Detect transfers between your own accounts (e.g. a credit-card payment) so they don't count as both spending and income.
- "Create a rule from this transaction" shortcut on the Transactions page.
- Rate limiting on sign-in, plus password reset by email.
- Google / GitHub sign-in (the Auth.js tables are already in the schema).
- Recurring-bill detection and budget rollover.
- Dark mode toggle (the chart colours already have validated dark values).
