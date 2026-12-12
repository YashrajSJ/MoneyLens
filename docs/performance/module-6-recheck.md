# Backend hardening: local k6 recheck

Rechecked the Module 5 baseline after switching to the Redis sliding-window
limiter and adding optional Sentry reporting. The working tree was based on
`6ed93f2`. Sentry was disabled during measurement because no DSN was set.

Same local Docker setup, seeded account, 1,000 transactions, and three
30-second scenarios as the [original baseline](local-baseline-2026-12-12.md).
Each run had 31 measured reads, about 1.03 requests/sec, zero HTTP errors, no
dropped iterations, and all response checks passed.

| Scenario | Baseline p50 | Recheck p50 | Baseline p95 | Recheck p95 |
|---|---:|---:|---:|---:|
| Filtered transactions | 15.92 ms | 21.48 ms | 21.51 ms | 34.99 ms |
| Dashboard, cold cache | 25.70 ms | 33.32 ms | 36.02 ms | 43.87 ms |
| Dashboard, warm cache | 7.67 ms | 9.18 ms | 13.38 ms | 12.77 ms |

Warm-cache reads still had a lower p95 than cold-cache reads. Transaction and
cold-cache p95 were higher in the recheck. One short run per scenario does not
isolate the cause or establish a performance improvement. The limiter change
is verified by concurrency and expiry tests, not by latency. These are local
read measurements, not production uptime or capacity results.
