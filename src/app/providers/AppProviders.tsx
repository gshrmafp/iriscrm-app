import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider, focusManager } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet, AppState, type AppStateStatus } from 'react-native';
import { store } from '@/app/store';
import { ThemeProvider } from '@/design-system';
import { ToastHost } from '@/components/feedback/Toast';
import { shouldRetry } from '@/services/api/client';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetry(2),
      staleTime: 30 * 1000,
    },
  },
});

// Everything React Query holds (permissions, leads, attendance, leave…) belongs
// to whoever was signed in. Drop it the moment that user goes away — every
// sign-out path (drawer, profile, region-inactive, expired session) ends in the
// auth user becoming null — so the next person on this device never sees the
// previous user's menus or data, even for the length of a staleTime.
let cachedForUserId = store.getState().auth.user?.id ?? null;
store.subscribe(() => {
  const userId = store.getState().auth.user?.id ?? null;
  if (userId === cachedForUserId) return;
  if (cachedForUserId !== null) queryClient.clear();
  cachedForUserId = userId;
});

function useFocusRefetch() {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      focusManager.setFocused(status === 'active');
    });
    return () => sub.remove();
  }, []);
}

function FocusRefetchProvider({ children }: { children: React.ReactNode }) {
  useFocusRefetch();
  return <>{children}</>;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <GestureHandlerRootView style={styles.root}>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <FocusRefetchProvider>
            <SafeAreaProvider>
              <ThemeProvider>
                {children}
                <ToastHost />
              </ThemeProvider>
            </SafeAreaProvider>
          </FocusRefetchProvider>
        </QueryClientProvider>
      </Provider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
