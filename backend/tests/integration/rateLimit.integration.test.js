import express from "express";
import request from "supertest";

import { redisConnection } from "../../src/db/redis.js";
import { errorHandler } from "../../src/middlewares/error.middleware.js";
import { redisRateLimiter } from "../../src/middlewares/rateLimit.middleware.js";

const app = express();
app.get(
  "/",
  redisRateLimiter({
    keyPrefix: "integration",
    windowSeconds: 60,
    maxRequests: 2,
    identity: (req) => req.get("X-Test-Identity"),
  }),
  (_req, res) => res.sendStatus(204),
);
app.use(errorHandler);

const hit = (identity) => request(app).get("/").set("X-Test-Identity", identity);
const key = (identity) => `rate-limit:sliding:integration:${identity}`;

test("admits at most the limit across concurrent requests and isolates identities", async () => {
  const results = await Promise.all(Array.from({ length: 8 }, () => hit("a")));
  const blocked = results.filter(({ status }) => status === 429);
  expect(results.filter(({ status }) => status === 204)).toHaveLength(2);
  expect(blocked).toHaveLength(6);
  expect(Number(blocked[0].headers["retry-after"])).toBeGreaterThan(0);
  expect(blocked[0].headers["x-ratelimit-remaining"]).toBe("0");
  expect(await redisConnection.zcard(key("a"))).toBe(2);
  expect(await redisConnection.pttl(key("a"))).toBeGreaterThan(0);
  const other = await hit("b");
  expect(other.status).toBe(204);
  expect(other.headers["x-ratelimit-remaining"]).toBe("1");
});

test("expires old entries without resetting the entire window", async () => {
  const [seconds, microseconds] = await redisConnection.time();
  const now = Number(seconds) * 1000 + Math.floor(Number(microseconds) / 1000);
  await redisConnection.zadd(key("a"), now - 61000, "expired", now - 10000, "recent");

  const result = await hit("a");
  expect(result.status).toBe(204);
  expect(Number(result.headers["x-ratelimit-reset"])).toBeLessThanOrEqual(50);
  expect(await redisConnection.zscore(key("a"), "expired")).toBeNull();
  expect(await redisConnection.zscore(key("a"), "recent")).not.toBeNull();
  expect((await hit("a")).status).toBe(429);
});
