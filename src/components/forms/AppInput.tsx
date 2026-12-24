import React, { useState } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TextInputProps,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { inputPropsFor, sanitizeInput } from '@/utils/validation/input-props';
import type { FieldKind } from '@/utils/validation/patterns';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
  containerStyle?: ViewStyle;
  rightIcon?: React.ReactNode;
  leftIcon?: React.ReactNode;
  /**
   * What the field holds (mobile, email, pincode, pan, amount…). Sets the
   * keyboard, max length, capitalisation and autofill, and drops impossible
   * characters while typing. Explicit props still win.
   */
  kind?: FieldKind;
  /** Show "12/400" under the field (needs maxLength or kind). */
  showCount?: boolean;
  /** React 19 passes ref as a prop; it is forwarded to the TextInput via the props spread. */
  ref?: React.Ref<React.ComponentRef<typeof TextInput>>;
}

export function AppInput({
  label,
  error,
  hint,
  containerStyle,
  rightIcon,
  leftIcon,
  kind,
  showCount,
  ...rest
}: AppInputProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const props: TextInputProps & { ref?: AppInputProps['ref'] } = kind
    ? {
        ...inputPropsFor(kind),
        ...rest,
        onChangeText: rest.onChangeText
          ? (text: string) => rest.onChangeText?.(sanitizeInput(kind, text))
          : undefined,
      }
    : rest;
  const count = showCount && props.maxLength ? `${(props.value ?? '').length}/${props.maxLength}` : null;

  const borderColor = error
    ? theme.colors.error
    : focused
    ? theme.colors.primary
    : theme.colors.border;

  return (
    <View style={[styles.container, containerStyle]}>
      {label && (
        <AppText variant="labelSm" color={theme.colors.textSecondary} style={styles.label}>
          {label}
        </AppText>
      )}
      <View
        style={[
          styles.inputRow,
          {
            borderColor,
            borderRadius: theme.radii.md,
            backgroundColor: theme.colors.surface,
          },
          props.multiline && { alignItems: 'flex-start' },
          props.multiline && props.style && { minHeight: (props.style as any)?.minHeight },
        ]}
      >
        {leftIcon && <View style={styles.iconLeft}>{leftIcon}</View>}
        <TextInput
          {...props}
          placeholderTextColor={theme.colors.textMuted}
          onFocus={e => { setFocused(true); props.onFocus?.(e); }}
          onBlur={e => { setFocused(false); props.onBlur?.(e); }}
          style={[
            styles.input,
            {
              color: theme.colors.text,
              fontFamily: 'Inter-Regular',
              fontSize: 14,
            },
            leftIcon ? styles.inputWithLeft : undefined,
            rightIcon ? styles.inputWithRight : undefined,
            props.multiline && props.style,
          ]}
        />
        {rightIcon && <View style={styles.iconRight}>{rightIcon}</View>}
      </View>
      {error || hint || count ? (
        <View style={styles.footer}>
          {error ? (
            <AppText variant="caption" color={theme.colors.error} style={styles.footerText}>{error}</AppText>
          ) : hint ? (
            <AppText variant="caption" color={theme.colors.textMuted} style={styles.footerText}>{hint}</AppText>
          ) : (
            <View style={styles.footerText} />
          )}
          {count ? (
            <AppText variant="caption" color={theme.colors.textMuted}>{count}</AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 4 },
  label: { marginBottom: 6 },
  inputRow: {
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
  },
  input: { flex: 1, paddingHorizontal: 14, paddingVertical: 12 },
  inputWithLeft: { paddingLeft: 6 },
  inputWithRight: { paddingRight: 6 },
  iconLeft: { paddingLeft: 12 },
  iconRight: { paddingRight: 12 },
  footer: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 4, gap: 8 },
  footerText: { flex: 1 },
});
