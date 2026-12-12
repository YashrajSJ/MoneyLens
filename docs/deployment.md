# MoneyLens environment and deployment guide

The repository includes a verified local Docker staging setup. It is not a publicly deployed service. Do not expose `compose.staging.yml` to the internet: it contains throwaway credentials and uses an unauthenticated internal database.

## Local development and tests

1. In `backend/`, use `.env.example` as the template for your local `.env`. Supply a MongoDB replica-set URI, Redis URL, and distinct JWT secrets. For email and AI features, configure SMTP, Gemini, and Cloudinary. Never commit the real file.
2. In `frontend/`, set `VITE_API_BASE_URL=http://localhost:8000/api/v1` in `.env`. Set the backend's `CORS_ORIGIN` and `FRONTEND_URL` to the actual frontend origin, usually `http://localhost:5173`.
3. Run `npm ci` and `npm run dev` in each directory. In the backend, `ENABLE_WORKERS=true` starts BullMQ consumers alongside the API.
4. For `npm test`, set a separate backend `.env.test` with a MongoDB database ending in `_test`, dedicated Redis, and test-only JWT and mocked-provider settings. The test setup deletes database records and clears test rate-limit keys. Never point it at an app environment. GitHub Actions provisions its own test services instead.

## Public deployment checklist

1. **Database and queue storage:** Provision a MongoDB replica set and a private Redis service. Keep both off the public internet; use scoped credentials and enable Redis persistence appropriate for the worker queues.
2. **API and workers:** Build with `backend/dockerfile`, or install with `npm ci --omit=dev` and start with `npm start` under Node 22. Set `NODE_ENV=production`, `PORT`, `MONGO_URI`, `REDIS_URL`, distinct JWT secrets and expiries, and `ENABLE_WORKERS=true` on the instance responsible for processing jobs. Inject secrets through the hosting provider.
3. **Frontend and HTTPS:** Serve the Vite `dist/` build with SPA fallback. Prefer a single HTTPS origin and proxy `/api/v1` to Express; set `VITE_API_BASE_URL=/api/v1` at build time. Set backend `CORS_ORIGIN` and `FRONTEND_URL` to the public frontend URL. Express currently trusts one proxy hop: keep the backend private behind that proxy and make the proxy overwrite incoming forwarded IP headers. Review the trust setting if the topology differs.
4. **Providers:** Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `MAIL_FROM` for a verified sender; configure `AI_API_KEY`, `AI_MODEL`, and the three `CLOUDINARY_*` values. Enable `SENTRY_DSN` only after checking sanitized event delivery in a non-production environment.
5. **Verify on the deployed URL:** Confirm the health endpoint reports MongoDB and Redis ready. Sign in, refresh an expired session, send a verification/reset email, and upload and confirm a synthetic receipt. Check the worker logs for success and verify the final balance. Rerun the production dependency audit before exposing the app.
6. **Monitor:** Start periodic HTTPS checks on `/api/v1/healthcheck`; report uptime only over a measured interval. A healthy endpoint does not prove all user workflows are available. Keep local k6 results separate from any public measurements.
