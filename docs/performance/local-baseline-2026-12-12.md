# Local baseline: 12 December 2026

MoneyLens working tree based on `a98b6ed`, with the completion Modules 1–5 changes present. Measured inside the local Docker network on an Intel Core Ultra 5 125H host. Docker Engine 29.5.3, Docker VM 18 logical CPUs and about 7.5 GiB RAM, Node 22.24.0, MongoDB 8.0.40, Redis 7.4.9, k6 1.5.0. Fixture: one user, one account, one budget, and 1,000 completed transactions (250 in the current UTC month).

| Scenario | Samples | Throughput | p50 | p95 | HTTP errors |
|---|---:|---:|---:|---:|---:|
| Filtered transactions, first page with totals | 31 | 1.03 req/s | 15.92 ms | 21.51 ms | 0/31 |
| Dashboard, Redis cache misses | 31 | 1.03 req/s | 25.70 ms | 36.02 ms | 0/31 |
| Dashboard, Redis cache hits | 31 | 1.03 req/s | 7.67 ms | 13.38 ms | 0/31 |

All checks passed and no iterations were dropped. Median and p95 are for measured requests only, excluding login and warm-up. In this run, warm-cache dashboard p95 was about 63% lower than cold-cache p95. This compares cache hits with misses at a light fixed load; it is not an uptime or capacity claim.

Reproduce using the commands in the [baseline guide](README.md). Raw summaries are retained locally under `results/` and ignored by Git.
