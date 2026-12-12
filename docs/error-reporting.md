# Backend error reporting

Pino remains the local logger. To enable Sentry on a deployed backend, set `SENTRY_DSN` in that environment. Leave it unset for local staging and benchmarks. Tests do not initialize the SDK.

MoneyLens forwards unexpected API errors, API 5xx errors, and BullMQ jobs that exhaust their retries. Routine 4xx responses are not sent. The event keeps a generic error message, the source (API or worker), and application file/line locations. It omits the original error message, request data, user information, breadcrumbs, and stack variables. Automatic integrations and performance tracing are disabled.

After setting the DSN in a non-production environment, verify delivery with a synthetic error and inspect the event before enabling it for real users. Do not add a public test-error endpoint or commit the environment file.
