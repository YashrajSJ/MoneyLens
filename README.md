# MoneyLens

MoneyLens is a personal finance workspace for tracking balances, budgets, and recurring expenses. It turns receipt images into editable transaction drafts: nothing is recorded until the user reviews and confirms the details.

**Stack:** React, Vite, TanStack Query, Tailwind CSS, Express, MongoDB, Redis, BullMQ, Gemini, Cloudinary, Jest, and Supertest.

## Try the local demo

From the repository root, with Docker Desktop running:

```powershell
docker compose -f compose.staging.yml up -d --build --wait
docker compose -f compose.staging.yml exec -T api node scripts/seed-staging.mjs
```

Open [MoneyLens on localhost](http://localhost:5178). Sign in with `baseline@example.test` / `MoneyLens-local-only!`. These credentials are only for the disposable local fixture, not a public deployment.

1. Open **Dashboard** to see live balances, monthly cashflow, budget progress, and recent activity.
2. Open **Transactions**, choose a date range, and change pages. The totals cover every matching completed transaction, not just the current page.
3. For writes, use a separate local account so the benchmark fixture stays unchanged. A receipt must be parsed before it can be edited and confirmed. Live scans require staging Gemini and Cloudinary credentials; see the [staging guide](docs/performance/README.md).

## How it works

- React calls the Express REST API with HttpOnly JWT cookies. Concurrent unauthorized requests in one tab share one refresh request.
- MongoDB transactions keep balance updates and financial records consistent. Receipt confirmation also links the receipt and rejects repeat confirmation.
- Redis backs dashboard caching and sliding-window rate limits. BullMQ workers process receipt parsing, insights, recurring entries, and email.

## Tests and benchmarks

- Backend: from `backend/`, run `npm ci` and `npm test` against an isolated MongoDB replica set and Redis instance. See the [environment guide](docs/deployment.md#local-development-and-tests).
- Frontend: from `frontend/`, run `npm ci`, `npm run build`, and `node --test tests/apiClient.test.mjs`.
- [Backend CI](https://github.com/YashrajSJ/MoneyLens/actions) runs Jest and Supertest with disposable services on pushes and pull requests.
- [k6 baseline](docs/performance/local-baseline-2026-12-12.md) and [hardening recheck](docs/performance/module-6-recheck.md): the recheck recorded dashboard p95 of **12.77 ms warm** versus **43.87 ms cold**, with **0 HTTP errors in 31 reads per scenario** at about one request per second. These are local results, not production uptime or maximum throughput.

For configuration and release checks, see the [deployment guide](docs/deployment.md) and [optional Sentry setup](docs/error-reporting.md).
