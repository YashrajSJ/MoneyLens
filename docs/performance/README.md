# MoneyLens local staging baseline

Run from the Fintrack repository root with Docker Desktop active. This is an isolated, loopback-only environment: its own MongoDB replica set, Redis, API and BullMQ workers, static frontend, and Mailpit inbox. Do not deploy this Compose file publicly; it uses throwaway credentials and an unauthenticated internal database. Compose waits for dependencies to become ready before exposing the app ([Docker startup order](https://docs.docker.com/compose/how-tos/startup-order/)).

```powershell
docker compose -f compose.staging.yml up -d --build --wait
docker compose -f compose.staging.yml exec -T api node scripts/seed-staging.mjs
```

Open [MoneyLens](http://localhost:5178) and sign in as `baseline@example.test` with `MoneyLens-local-only!`. The fixture has an account, a budget, and 1,000 completed transactions, 250 in the month it was seeded. Do not make edits to this account before benchmarking. Use another staging account for manual workflows.

- Health: [API health](http://localhost:5178/api/v1/healthcheck) should show MongoDB and Redis ready. Check `docker compose -f compose.staging.yml logs api` for worker startup.
- Email: register a disposable staging user and look for its verification mail in [Mailpit](http://localhost:8025). The stack does not use your real SMTP credentials.
- Receipts: provider credentials are intentionally unset by default. For a manual receipt smoke test only, set the `STAGING_AI_API_KEY` and three `STAGING_CLOUDINARY_*` environment variables referenced in Compose using dedicated sandbox credentials, recreate the API, and use a synthetic receipt. No upload, AI, email, or write calls run in the benchmark.

## Run the baseline

Run during the month the fixture was seeded. If the month or data changed, start with a fresh disposable staging volume. Stop other traffic to this stack during measurement; use the same fixture and environment for comparisons.

```powershell
docker compose -f compose.staging.yml run --rm -e MODE=transactions k6 run --summary-export /results/transactions.json /bench/baseline.js
docker compose -f compose.staging.yml run --rm -e MODE=dashboard-cold k6 run --summary-export /results/dashboard-cold.json /bench/baseline.js
docker compose -f compose.staging.yml run --rm -e MODE=dashboard-warm k6 run --summary-export /results/dashboard-warm.json /bench/baseline.js
```

Each scenario targets one read per second for 30 seconds ([k6 arrival-rate executor](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/)). The checks allow 30 or 31 requests to account for a sample at the scenario boundary. This is below the existing 120/minute limit for a quiet run. Authentication and warm-up are outside the measured samples. For cold cache, each request has a new query string, which yields a new Redis key without clearing Redis. The warm test primes one key and verifies every response is a cache hit. Both cases still run auth and rate limiting. The measured path is k6 to the API directly on the Docker network, not browser-to-Nginx latency.

Use the tagged `http_req_duration{phase:measured}` median (p50) and p95, `http_reqs{phase:measured}` count/rate, and `http_req_failed{phase:measured}` rate. Check the response assertions and dropped iterations before using the numbers. The untagged HTTP metrics include setup and should not be used for the comparison.

Record the source revision or working-tree snapshot, date, dependency versions, Docker resource limits, host and fixture size. Local results are a small baseline, not max throughput, production latency, or an uptime claim. Start external uptime monitoring only after remote staging is deployed and report an actual observation window.

Stop staging with `docker compose -f compose.staging.yml down`. This preserves the fixture. Add `-v` only to intentionally delete this disposable staging database and reseed it from scratch.
