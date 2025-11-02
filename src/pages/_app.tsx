import "@/styles/globals.css";
import type { AppProps } from "next/app";
import { useState } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { createQueryClient } from '../lib/query/client';

export default function App({ Component, pageProps }: AppProps) {
  // Create a stable QueryClient instance
  const [queryClient] = useState(() => createQueryClient());

  // Check if devtools should be enabled
  const showDevtools = process.env.NEXT_PUBLIC_DEVTOOLS === '1';

  return (
    <QueryClientProvider client={queryClient}>
      <Component {...pageProps} />
      {showDevtools && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
}
