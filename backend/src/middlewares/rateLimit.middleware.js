import { randomUUID } from "node:crypto";

import { redisConnection } from "../db/redis.js";
import { ApiError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

import { RATE_LIMITS } from "../modules/security/security.constants.js";

const slidingWindowScript = `
  local key = KEYS[1]
  local windowMs = tonumber(ARGV[1])
  local limit = tonumber(ARGV[2])
  local time = redis.call("TIME")
  local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)

  redis.call("ZREMRANGEBYSCORE", key, "-inf", now - windowMs)
  local count = redis.call("ZCARD", key)
  local allowed = 0

  if count < limit then
    redis.call("ZADD", key, now, ARGV[3])
    redis.call("PEXPIRE", key, windowMs)
    count = count + 1
    allowed = 1
  end

  local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
  local resetSeconds = math.ceil((tonumber(oldest[2]) + windowMs - now) / 1000)
  return {allowed, limit - count, resetSeconds}
`;

const getClientIp = (req) => {
  return req.ip || req.socket?.remoteAddress || "unknown";
};

const redisRateLimiter = ({
  keyPrefix,
  windowSeconds,
  maxRequests,
  identity,
  failClosed = false,
}) => {
  return async (req, res, next) => {
    try {
      const identifier = identity ? identity(req) : getClientIp(req);
      // Use a new namespace so legacy counter keys can expire on their own.
      const key = `rate-limit:sliding:${keyPrefix}:${identifier}`;
      const [allowed, remaining, resetSeconds] = await redisConnection.eval(
        slidingWindowScript,
        1,
        key,
        windowSeconds * 1000,
        maxRequests,
        randomUUID(),
      );

      res.setHeader("X-RateLimit-Limit", maxRequests);
      res.setHeader("X-RateLimit-Remaining", remaining);
      res.setHeader("X-RateLimit-Reset", resetSeconds);

      if (!allowed) {
        res.setHeader("Retry-After", resetSeconds);
        throw new ApiError(429, "Too many requests. Please try again later.");
      }

      next();
    } catch (error) {
      if (error instanceof ApiError) {
        return next(error);
      }

      logger.error({ err: error, keyPrefix }, "Rate limiter failed");

      if (failClosed) {
        return next(new ApiError(503, "Rate limiter unavailable"));
      }

      next();
    }
  };
};

const globalRateLimiter = redisRateLimiter({
  keyPrefix: "global",
  ...RATE_LIMITS.GLOBAL,
});

const authRateLimiter = redisRateLimiter({
  keyPrefix: "auth",
  ...RATE_LIMITS.AUTH,
});

const aiRateLimiter = redisRateLimiter({
  keyPrefix: "ai",
  ...RATE_LIMITS.AI,
  identity: (req) => req.user?._id || getClientIp(req),
});

const emailRateLimiter = redisRateLimiter({
  keyPrefix: "email",
  ...RATE_LIMITS.EMAIL,
  identity: (req) => req.user?._id || getClientIp(req),
});

const jobsRateLimiter = redisRateLimiter({
  keyPrefix: "jobs",
  ...RATE_LIMITS.JOBS,
  identity: (req) => req.user?._id || getClientIp(req),
});

export {
  redisRateLimiter,
  globalRateLimiter,
  authRateLimiter,
  aiRateLimiter,
  emailRateLimiter,
  jobsRateLimiter,
};
