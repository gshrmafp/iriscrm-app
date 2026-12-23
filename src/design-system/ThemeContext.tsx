import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useAppSelector, useAppDispatch } from '@/app/store/hooks';
import { setThemeMode } from '@/app/store/slices/themeSlice';
import { useBranding } from '@/features/branding/useBranding';
import type { Branding } from '@/services/api/branding.api';
import { buildTheme, Theme, ThemeMode } from './theme';

interface ThemeContextValue {
  theme: Theme;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  branding: Branding | null;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector(s => s.theme.mode);
  const branding = useBranding();

  const resolvedMode = themeMode === 'system'
    ? (systemScheme === 'dark' ? 'dark' : 'light')
    : themeMode;

  const theme = useMemo(() => buildTheme(resolvedMode, branding), [resolvedMode, branding]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeMode,
      setThemeMode: (mode: ThemeMode) => dispatch(setThemeMode(mode)),
      branding,
    }),
    [theme, themeMode, dispatch, branding],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx.theme;
}

export function useThemeMode() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useThemeMode must be used inside ThemeProvider');
  return { themeMode: ctx.themeMode, setThemeMode: ctx.setThemeMode };
}

/** Company branding (logo, colours) as last loaded — null until the first response or cache read. */
export function useBrandingInfo(): Branding | null {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useBrandingInfo must be used inside ThemeProvider');
  return ctx.branding;
}
