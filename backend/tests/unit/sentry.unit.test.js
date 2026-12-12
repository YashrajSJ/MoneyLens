import { scrubErrorEvent } from "../../src/config/sentry.js";

test("error reporting sends only safe metadata and application frame locations", () => {
  const event = scrubErrorEvent({
    event_id: "event-id",
    request: { data: { amount: 1500 }, headers: { Authorization: "secret-token" } },
    user: { email: "private@example.test" },
    breadcrumbs: [{ message: "private breadcrumb" }],
    extra: { password: "secret-password" },
    tags: { source: "api", accountId: "private-account" },
    exception: {
      values: [{
        value: "private error with financial details",
        stacktrace: {
          frames: [{
            filename: "C:\\Users\\private\\backend\\src\\app.js",
            lineno: 12,
            vars: { balance: 9000 },
          }],
        },
      }],
    },
  });

  expect(event.tags).toEqual({ source: "api" });
  expect(event.exception.values[0].stacktrace.frames).toEqual([
    { filename: "src/app.js", lineno: 12 },
  ]);
  expect(JSON.stringify(event)).not.toMatch(/private|secret|balance|amount/);
});
