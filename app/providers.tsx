'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { ThemeProvider } from 'next-themes';
import { useState } from 'react';
import { Toaster } from '@/components/ui/toaster';
import { SessionProvider } from '@/components/providers/session-provider';
import type { SessionPayload } from '@/lib/types/session';

export function Providers({
  children,
  initialSession = null,
  nonce,
}: {
  children: React.ReactNode;
  initialSession?: SessionPayload | null;
  nonce?: string;
}) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          <SessionProvider initialSession={initialSession}>{children}</SessionProvider>
          <Toaster />
        </ThemeProvider>
      </MotionConfig>
    </QueryClientProvider>
  );
}
