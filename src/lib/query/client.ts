import { QueryClient } from '@tanstack/react-query';

/**
 * Create a QueryClient with configured defaults
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60_000, // 60 seconds
        gcTime: 300_000, // 5 minutes (formerly cacheTime)
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}
