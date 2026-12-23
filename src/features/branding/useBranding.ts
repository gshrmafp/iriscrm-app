import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { brandingApi, type Branding } from '@/services/api/branding.api';
import { getPreference, setPreference } from '@/services/storage/preferences';

const CACHE_KEY = 'iris.branding';

export const brandingQueryKey = ['branding'] as const;

/**
 * The company brand theme. The last response is cached on the device so the
 * brand applies instantly on the next launch (and offline); the server copy
 * refreshes it in the background.
 */
export function useBranding(): Branding | null {
  const [cached, setCached] = useState<Branding | null>(null);

  useEffect(() => {
    let alive = true;
    getPreference<Branding>(CACHE_KEY)
      .then(value => {
        if (alive && value) setCached(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const { data } = useQuery({
    queryKey: brandingQueryKey,
    queryFn: async () => (await brandingApi.get()).data,
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  useEffect(() => {
    if (data) setPreference(CACHE_KEY, data).catch(() => {});
  }, [data]);

  return data ?? cached;
}
