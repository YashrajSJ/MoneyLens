import { QueryClient } from "@tanstack/react-query";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) =>
        error?.statusCode !== 401 && failureCount < 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60,
    },
  },
});
