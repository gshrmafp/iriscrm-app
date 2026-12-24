import { useQuery } from '@tanstack/react-query';
import { hrmsApi } from '@/services/api/hrms.api';

// The signed-in user's effective permission keys. Shares the
// ['auth', 'my-permissions'] cache entry with the navigators and home screens,
// so calling it from any screen costs no extra request.
export function useMyPermissions() {
  const query = useQuery({
    queryKey: ['auth', 'my-permissions'],
    queryFn: () => hrmsApi.myPermissions().then(r => r.data),
    staleTime: 300000,
  });
  const keys = query.data;
  return {
    // false while loading: action buttons appear once we know they're allowed,
    // rather than flashing for someone who can't use them.
    has: (key: string) => !!keys?.includes(key),
    isLoading: query.isLoading,
  };
}
