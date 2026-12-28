import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { useAppSelector, useAppDispatch } from '@/app/store/hooks';
import { bootstrapAuth } from '@/app/store/slices/authSlice';
import { useTheme } from '@/design-system';
import { SplashScreen } from '@/features/auth/screens/SplashScreen';
import { RegionInactiveScreen } from '@/features/auth/screens/RegionInactiveScreen';
import { AuthNavigator } from './AuthNavigator';
import { AppDrawerNavigator } from './AppDrawerNavigator';

export function RootNavigator() {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const { status } = useAppSelector(s => s.auth);

  useEffect(() => {
    dispatch(bootstrapAuth());
  }, [dispatch]);

  const navTheme = theme.mode === 'dark'
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: theme.colors.background, card: theme.colors.surface, border: theme.colors.border } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: theme.colors.background, card: theme.colors.surface, border: theme.colors.border } };

  // The animated splash stays on top until its intro has played and auth is
  // known; the app renders underneath so the fade-out reveals it directly.
  const [splashDone, setSplashDone] = useState(false);
  const onSplashFinish = useCallback(() => setSplashDone(true), []);
  const ready = status !== 'checking';

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      {ready ? (
        <NavigationContainer theme={navTheme}>
          {status === 'authenticated' ? (
            <AppDrawerNavigator />
          ) : status === 'region-inactive' ? (
            <RegionInactiveScreen />
          ) : (
            <AuthNavigator />
          )}
        </NavigationContainer>
      ) : null}
      {splashDone ? null : <SplashScreen ready={ready} onFinish={onSplashFinish} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
