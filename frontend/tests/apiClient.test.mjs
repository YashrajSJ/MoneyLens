import assert from "node:assert/strict";
import test from "node:test";

import { apiClient } from "../src/api/apiClient.js";
import { queryClient } from "../src/app/queryClient.js";
import { queryKeys } from "../src/constants/queryKeys.js";

const reject = (config, status) => {
  throw { config, response: { status, data: { message: "Request failed" } } };
};

const respond = (config) => ({ config, status: 200, data: {} });

const useAdapter = async (t, adapter) => {
  const originalAdapter = apiClient.defaults.adapter;
  t.after(() => {
    apiClient.defaults.adapter = originalAdapter;
    queryClient.clear();
  });
  apiClient.defaults.adapter = async (config) =>
    config.url === "/auth/login" ? respond(config) : adapter(config);
  await apiClient.post("/auth/login");
};

test("concurrent and late 401s share one refresh and retry once", async (t) => {
  let refreshes = 0;
  const attempted = new Map();
  const lateResponse = Promise.withResolvers();

  await useAdapter(t, async (config) => {
    if (config.url === "/auth/refresh-token") {
      assert.equal(config.withCredentials, true);
      refreshes += 1;
      return respond(config);
    }

    attempted.set(config.url, (attempted.get(config.url) ?? 0) + 1);
    if (!config.retriedAfterRefresh) {
      if (config.url === "/budgets") await lateResponse.promise;
      return reject(config, 401);
    }
    return respond(config);
  });

  const lateRequest = apiClient.get("/budgets");
  await Promise.all([apiClient.get("/account"), apiClient.get("/transaction")]);
  lateResponse.resolve();
  await lateRequest;

  assert.equal(refreshes, 1);
  assert.deepEqual([...attempted.values()], [2, 2, 2]);
});

test("an invalid refresh clears the session without retrying protected requests", async (t) => {
  let refreshes = 0;
  let protectedRequests = 0;
  await useAdapter(t, (config) => {
    if (config.url === "/auth/refresh-token") refreshes += 1;
    else protectedRequests += 1;
    return reject(config, 401);
  });
  queryClient.setQueryData(queryKeys.currentUser, { name: "Test user" });
  queryClient.setQueryData(queryKeys.accounts, [{ name: "Test account" }]);

  const results = await Promise.allSettled([
    apiClient.get("/account"),
    apiClient.get("/transaction"),
  ]);
  for (const result of results) {
    assert.equal(result.status, "rejected");
    assert.equal(result.reason.statusCode, 401);
  }
  assert.equal(refreshes, 1);
  assert.equal(protectedRequests, 2);
  assert.equal(queryClient.getQueryData(queryKeys.currentUser), null);
  assert.equal(queryClient.getQueryData(queryKeys.accounts), undefined);
});

test("a retried 401 does not loop, and public auth requests do not refresh", async (t) => {
  const paths = [];
  await useAdapter(t, (config) => {
    paths.push(config.url);
    if (config.url === "/auth/refresh-token") return respond(config);
    return reject(config, 401);
  });

  await assert.rejects(apiClient.post("/auth/verify-email"), { statusCode: 401 });
  await assert.rejects(apiClient.get("/account"), { statusCode: 401 });
  assert.deepEqual(paths, [
    "/auth/verify-email",
    "/account",
    "/auth/refresh-token",
    "/account",
  ]);
});

test("a temporary refresh failure does not clear the cached session", async (t) => {
  await useAdapter(t, (config) =>
    reject(config, config.url === "/auth/refresh-token" ? 503 : 401),
  );
  const user = { name: "Test user" };
  queryClient.setQueryData(queryKeys.currentUser, user);

  await assert.rejects(apiClient.get("/account"), { statusCode: 503 });
  assert.equal(queryClient.getQueryData(queryKeys.currentUser), user);
});

test("logout waits for a refresh already in progress", async (t) => {
  const refreshStarted = Promise.withResolvers();
  const finishRefresh = Promise.withResolvers();
  const paths = [];
  await useAdapter(t, async (config) => {
    paths.push(config.url);
    if (config.url === "/auth/refresh-token") {
      refreshStarted.resolve();
      await finishRefresh.promise;
    } else if (config.url === "/account" && !config.retriedAfterRefresh) {
      return reject(config, 401);
    }
    return respond(config);
  });

  const accountRequest = apiClient.get("/account");
  await refreshStarted.promise;
  const logoutRequest = apiClient.post("/auth/logout");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(paths, ["/account", "/auth/refresh-token"]);
  finishRefresh.resolve();
  await Promise.allSettled([accountRequest, logoutRequest]);
  assert.equal(paths.filter((path) => path === "/auth/logout").length, 1);
});
