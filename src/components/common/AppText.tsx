import React from 'react';
import { Text, TextProps, TextStyle } from 'react-native';
import { useTheme } from '@/design-system';
import { typography } from '@/design-system/tokens';

type VariantKey = keyof Omit<typeof typography, 'fontFamily'>;

function interFamily(weight: string | undefined): string {
  if (weight === '700') return 'Inter-Bold';
  if (weight === '600') return 'Inter-SemiBold';
  if (weight === '500') return 'Inter-Medium';
  return 'Inter-Regular';
}

interface AppTextProps {
  variant?: VariantKey;
  color?: string;
  align?: TextStyle['textAlign'];
  children: React.ReactNode;
  numberOfLines?: number;
  style?: TextStyle;
  onTextLayout?: TextProps['onTextLayout'];
}

export function AppText({
  variant = 'bodyMd',
  color,
  align,
  children,
  numberOfLines,
  style,
  onTextLayout,
}: AppTextProps) {
  const theme = useTheme();
  const variantStyle = theme.typography[variant];
  // A custom fontSize without a lineHeight would inherit the variant's (smaller)
  // line box and clip tall text, e.g. a 28 px number in a 20 px line.
  const fitLine = style?.fontSize && style.lineHeight == null ? { lineHeight: Math.round(style.fontSize * 1.3) } : null;

  return (
    <Text
      numberOfLines={numberOfLines}
      onTextLayout={onTextLayout}
      style={[
        variantStyle,
        {
          color: color ?? theme.colors.text,
          textAlign: align,
          fontFamily: interFamily(variantStyle.fontWeight as string),
          fontWeight: undefined,
        },
        style,
        fitLine,
      ]}
    >
      {children}
    </Text>
  );
}
