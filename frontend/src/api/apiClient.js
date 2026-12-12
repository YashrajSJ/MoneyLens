import axios from "axios";

import { queryClient } from "../app/queryClient.js";
import { queryKeys } from "../constants/queryKeys.js";
import { endpoints } from "./endpoints.js";

const skipRefresh = new Set([
  endpoints.auth.login,
  endpoints.auth.register,
  endpoints.auth.forgotPassword,
  endpoints.auth.resetPassword,
  endpoints.auth.verifyEmail,
  endpoints.auth.refreshToken,
]);

const sessionChanges = new Set([
  endpoints.auth.login,
  endpoints.auth.logout,
  endpoints.auth.resetPassword,
]);

let session = { id: 0, accessVersion: 0, refreshPromise: null };

export const apiClient = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

const normalizeError = (error) => ({
  ...error,
  message:
    error.response?.data?.message ||
    error.response?.data?.errors?.[0]?.message ||
    "Something went wrong",
  statusCode: error.response?.status,
});

const expireSession = (currentSession) => {
  if (session !== currentSession || currentSession.expired) return;

  currentSession.expired = true;
  queryClient.setQueryData(queryKeys.currentUser, null);
  queryClient.removeQueries({
    predicate: ({ queryKey }) => queryKey[0] !== queryKeys.currentUser[0],
  });
  queryClient.getMutationCache().clear();
};

const refreshSession = (currentSession) => {
  if (!currentSession.refreshPromise) {
    currentSession.refreshPromise = apiClient
      .post(endpoints.auth.refreshToken, undefined, { timeout: 10000 })
      .then(() => {
        currentSession.accessVersion += 1;
      })
      .finally(() => {
        currentSession.refreshPromise = null;
      });
  }

  return currentSession.refreshPromise;
};

apiClient.interceptors.request.use(async (config) => {
  if (sessionChanges.has(config.url) && session.refreshPromise) {
    // Let the refresh finish setting cookies before login, logout, or reset.
    await session.refreshPromise.catch(() => {});
  }

  config.sessionId = session.id;
  config.accessVersion = session.accessVersion;
  return config;
});

apiClient.interceptors.response.use(
  (response) => {
    if (sessionChanges.has(response.config.url)) {
      session = { id: session.id + 1, accessVersion: 0, refreshPromise: null };
    }

    return response;
  },
  async (error) => {
    const request = error.config;
    const currentSession = session;
    const requestError = normalizeError(error);

    if (
      requestError.statusCode !== 401 ||
      !request ||
      skipRefresh.has(request.url) ||
      request.sessionId !== currentSession.id ||
      currentSession.expired
    ) {
      throw requestError;
    }

    if (request.retriedAfterRefresh) {
      if (request.accessVersion === currentSession.accessVersion) {
        expireSession(currentSession);
      }
      throw requestError;
    }

    try {
      // An earlier request may have refreshed the cookie before this 401 arrived.
      if (request.accessVersion === currentSession.accessVersion) {
        await refreshSession(currentSession);
      }
    } catch (refreshError) {
      if (refreshError.statusCode === 401) expireSession(currentSession);
      throw refreshError;
    }

    if (session !== currentSession || currentSession.expired) throw requestError;

    request.retriedAfterRefresh = true;
    return apiClient.request(request);
  },
);
