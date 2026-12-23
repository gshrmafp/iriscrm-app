import { palette, typography, radii, spacing, shadows, chartColors, baseColors, withAliases } from './tokens';

export type ThemeColors = (typeof palette)['light'];

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Theme {
  mode: 'light' | 'dark';
  colors: ThemeColors;
  typography: typeof typography;
  radii: typeof radii;
  spacing: typeof spacing;
  shadows: typeof shadows;
  chart: readonly string[];
}

/**
 * Company brand overrides from `GET /branding` (set by an admin on the web).
 * `tokens[mode]` is a partial map of semantic colour keys; status colours are never included.
 */
export interface BrandOverrides {
  tokens: { light: Record<string, string>; dark: Record<string, string> };
  chart: { light: string[]; dark: string[] } | null;
}

const HEX = /^#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?$/;

/** Keeps only known colour keys with hex values, so a bad payload can never break rendering. */
function safeOverrides(mode: 'light' | 'dark', overrides: Record<string, string> | undefined) {
  const base = baseColors[mode] as unknown as Record<string, string>;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(overrides ?? {})) {
    if (key in base && typeof value === 'string' && HEX.test(value)) out[key] = value;
  }
  return out;
}

export function buildTheme(mode: 'light' | 'dark', brand?: BrandOverrides | null): Theme {
  const overrides = safeOverrides(mode, brand?.tokens?.[mode]);
  const hasOverrides = Object.keys(overrides).length > 0;
  const brandChart = (brand?.chart?.[mode] ?? []).filter(c => HEX.test(c));

  return {
    mode,
    colors: hasOverrides ? withAliases({ ...baseColors[mode], ...overrides }) : palette[mode],
    typography,
    radii,
    spacing,
    shadows,
    chart: brandChart.length ? [...brandChart, ...chartColors[mode].slice(brandChart.length)] : chartColors[mode],
  };
}

export const lightTheme = buildTheme('light');
export const darkTheme = buildTheme('dark');
