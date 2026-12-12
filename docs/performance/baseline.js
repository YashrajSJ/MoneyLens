import { check, fail } from "k6";
import exec from "k6/execution";
import http from "k6/http";

const base = "http://api:8000/api/v1";
const mode = __ENV.MODE || "transactions";
if (!["transactions", "dashboard-cold", "dashboard-warm"].includes(mode)) {
  throw new Error("MODE must be transactions, dashboard-cold, or dashboard-warm");
}

export const options = {
  summaryTrendStats: ["min", "med", "p(95)", "max"],
  scenarios: {
    baseline: {
      executor: "constant-arrival-rate",
      rate: 1,
      timeUnit: "1s",
      duration: "30s",
      preAllocatedVUs: 3,
    },
  },
  thresholds: {
    "http_req_duration{phase:measured}": ["p(95)<5000"],
    "http_req_failed{phase:measured}": ["rate==0"],
    "http_reqs{phase:measured}": ["count>=30", "count<=31"],
    checks: ["rate==1"],
    dropped_iterations: ["count==0"],
  },
};

export function setup() {
  const response = http.post(
    `${base}/auth/login`,
    JSON.stringify({ email: "baseline@example.test", password: "MoneyLens-local-only!" }),
    { headers: { "Content-Type": "application/json" }, timeout: "5s" },
  );
  const token = response.cookies.accessToken?.[0]?.value;
  if (response.status !== 200 || !token) fail(`Staging login failed: HTTP ${response.status}. Seed the staging fixture first.`);

  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const run = Date.now();
  const dashboard = `${base}/analytics/dashboard?baseline=${run}`;
  const headers = { Authorization: `Bearer ${token}` };
  if (mode === "dashboard-warm") {
    const warmup = http.get(dashboard, { headers, timeout: "5s" });
    if (warmup.status !== 200) fail(`Dashboard warm-up failed: HTTP ${warmup.status}`);
  }
  return { headers, dashboard, from };
}

export default function ({ headers, dashboard, from }) {
  const url = mode === "transactions"
    ? `${base}/transaction?from=${from}&status=COMPLETED&page=1&limit=20`
    : mode === "dashboard-cold"
      ? `${dashboard}&sample=${exec.scenario.iterationInTest}`
      : dashboard;
  const response = http.get(url, {
    headers,
    timeout: "5s",
    tags: { phase: "measured", name: mode, url: mode },
  });

  check(response, {
    "returns the expected seeded data and cache state": (result) => {
      if (result.status !== 200) return false;
      const body = result.json();
      if (mode === "transactions") {
        return body.data?.transactions?.length === 20 && body.data?.totals?.transactionCount === 250;
      }
      return body.data?.summary?.transactionCount === 250 &&
        body.message === (mode === "dashboard-warm"
          ? "Dashboard analytics fetched from cache"
          : "Dashboard analytics fetched successfully");
    },
  });
}
