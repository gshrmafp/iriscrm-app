/**
 * Colours, radius and spacing come from the shared IRIS token source
 * (IrisFrontend/design-tokens/tokens.json → tokens.generated.ts). Edit the JSON
 * and run `npm run tokens` in IrisFrontend — never hardcode hex in screens.
 */
import { lightColors, darkColors, chartColors, radius, space, type SemanticColors } from './tokens.generated';

export const baseColors = { light: lightColors, dark: darkColors };

export type { SemanticColors };
export { chartColors };

/** Legacy names kept as aliases while screens migrate to the semantic names. */
export function withAliases(c: SemanticColors) {
  return {
    ...c,
    background: c.bg,
    surfaceAlt: c.surfaceMuted,
    primaryLight: c.primarySubtle,
    successLight: c.successBg,
    warningLight: c.warningBg,
    errorLight: c.errorBg,
  };
}

export const palette = {
  light: withAliases(lightColors),
  dark: withAliases(darkColors),
};

export const typography = {
  fontFamily: 'Inter-Regular',
  displayLg: { fontSize: 32, lineHeight: 40, fontWeight: '700' as const },
  displayMd: { fontSize: 28, lineHeight: 36, fontWeight: '700' as const },
  h1: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '600' as const },
  h3: { fontSize: 18, lineHeight: 24, fontWeight: '600' as const },
  bodyLg: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  bodyMd: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  bodySm: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' as const },
  labelSm: { fontSize: 12, lineHeight: 16, fontWeight: '600' as const },
  caption: { fontSize: 11, lineHeight: 16, fontWeight: '500' as const },

  // ── Design-system scale (prefer these in new and migrated code) ──
  display: { fontSize: 26, lineHeight: 34, fontWeight: '700' as const },
  title: { fontSize: 20, lineHeight: 28, fontWeight: '600' as const },
  section: { fontSize: 17, lineHeight: 24, fontWeight: '600' as const },
  subhead: { fontSize: 15, lineHeight: 22, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: '500' as const },
  small: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
  smallStrong: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  fieldLabel: { fontSize: 13, lineHeight: 18, fontWeight: '500' as const },
  meta: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const },
  overline: { fontSize: 11, lineHeight: 16, fontWeight: '600' as const, letterSpacing: 0.5, textTransform: 'uppercase' as const },
  button: { fontSize: 15, lineHeight: 20, fontWeight: '600' as const },
} as const;

/** none 0 · xs 2 · sm 4 · md 6 · lg 8 · full. `xl` is clamped to 8 for legacy callers. */
export const radii = { ...radius, xl: radius.lg } as const;

export const spacing = space;

/** Cards are flat (border only). Use `md` for menus/popovers and `lg` for sheets, dialogs and toasts. */
export const shadows = {
  none: { shadowColor: 'transparent', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  sm: { shadowColor: 'transparent', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0, shadowRadius: 0, elevation: 0 },
  md: { shadowColor: '#101828', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  lg: { shadowColor: '#101828', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.16, shadowRadius: 32, elevation: 12 },
} as const;
