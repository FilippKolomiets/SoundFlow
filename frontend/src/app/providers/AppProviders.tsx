import {useEffect, useState, type ReactNode} from 'react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {MotionConfig} from 'motion/react';
import {registerUnauthorizedHandler} from '@/src/shared/api/client';
import {ApiError} from '@/src/shared/api/errors';
import {clearPrivateClientState} from '@/src/features/auth/useAuth';

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && [401, 403, 404, 422].includes(error.status)) {
            return false;
          }
          return failureCount < 1;
        },
      },
    },
  });
}

export function AppProviders({children}: {children: ReactNode}) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      clearPrivateClientState(queryClient);
    });
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}
