import * as Sentry from "@sentry/node";

const allowedSources = new Set(["api", "worker"]);

export const scrubErrorEvent = (event) => ({
  event_id: event.event_id,
  timestamp: event.timestamp,
  platform: event.platform,
  environment: event.environment,
  release: event.release,
  level: "error",
  tags: { source: allowedSources.has(event.tags?.source) ? event.tags.source : "backend" },
  exception: {
    values: (event.exception?.values ?? []).map(({ stacktrace }) => ({
      type: "Error",
      value: "Unhandled MoneyLens backend error",
      stacktrace: {
        frames: (stacktrace?.frames ?? [])
          .filter(({ filename }) => typeof filename === "string" && /[\\/]src[\\/]/.test(filename))
          .map(({ filename, lineno, colno }) => ({
            filename: `src/${filename.split(/[\\/]src[\\/]/).at(-1)}`,
            lineno,
            colno,
          })),
      },
    })),
  },
});

let enabled = false;

export const initErrorReporting = () => {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn || process.env.NODE_ENV === "test") return;

  Sentry.init({
    dsn,
    defaultIntegrations: false,
    skipOpenTelemetrySetup: true,
    sendDefaultPii: false,
    beforeSend: scrubErrorEvent,
  });
  enabled = true;
};

export const reportBackendError = (error, source) => {
  if (enabled) Sentry.captureException(error, { tags: { source } });
};

export const flushErrorReporting = async () => {
  if (enabled) await Sentry.flush(2000);
};
