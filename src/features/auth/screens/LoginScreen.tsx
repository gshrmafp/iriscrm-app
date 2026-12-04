import React, { useState } from 'react';
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { AppInput } from '@/components/forms/AppInput';
import { AppButton } from '@/components/common/AppButton';
import { useAppDispatch } from '@/app/store/hooks';
import { setSession, AuthUser } from '@/app/store/slices/authSlice';
import { storeTokens } from '@/services/storage/secureStorage';
import { setPreference } from '@/services/storage/preferences';
import { apiClient } from '@/services/api/client';
import { Mail, Lock, Eye, EyeOff, CircleAlert } from 'lucide-react-native';

const LOGO = require('@/assets/images/iris_logo.png');

const schema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});
type FormData = z.infer<typeof schema>;

export function LoginScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const [apiError, setApiError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: FormData) => {
    setApiError(null);
    try {
      const res = await apiClient.post('/auth/login', data);

      const d: Record<string, any> = res.data ?? {};
      const accessToken: string | undefined =
        d.accessToken ?? d.token ?? d.access_token;
      const refreshToken: string | undefined =
        d.refreshToken ?? d.refresh_token;
      const rawUser: Record<string, any> =
        d.user ?? d.account ?? d.profile ?? d;
      const user: AuthUser = {
        id:       String(rawUser.id ?? ''),
        name:     rawUser.name ?? rawUser.fullName ?? rawUser.username ?? data.email,
        email:    rawUser.email ?? data.email,
        role:     rawUser.role ?? rawUser.userRole ?? 'sales-rep',
        regionId: rawUser.regionId ?? rawUser.region_id,
      };

      if (!accessToken) {
        setApiError('Login failed — unexpected server response. Please contact support.');
        return;
      }

      await storeTokens({ accessToken, refreshToken: refreshToken ?? '' });
      await setPreference('iris-cached-user', user);
      dispatch(setSession(user));
    } catch (e: any) {
      if (!e?.response) {
        // No reply at all — server unreachable, not a wrong password.
        setApiError("Can't reach the IRIS server. Check your internet connection and try again.");
      } else if (e.response.status === 401 && e.response.data?.error?.code === 'UNAUTHORIZED') {
        setApiError('Incorrect email or password. Passwords are case-sensitive.');
      } else {
        setApiError(e.response.data?.error?.message ?? e.response.data?.message ?? 'Sign-in failed. Please try again.');
      }
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Brand */}
        <View style={styles.brand}>
          <Image source={LOGO} style={styles.logoImage} resizeMode="contain" />
          <AppText style={styles.welcome} color={theme.colors.text}>Welcome back</AppText>
          <AppText variant="bodyMd" color={theme.colors.textSecondary} style={styles.signInLabel}>Sign in to continue to IRIS</AppText>
        </View>

        {/* Form Card */}
        <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radii.lg, ...theme.shadows.md }]}>
          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, onBlur, value } }) => (
              <AppInput
                label="Email"
                placeholder="you@company.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                leftIcon={<Mail size={18} color={theme.colors.textMuted} />}
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.email?.message}
                containerStyle={styles.field}
              />
            )}
          />
          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, onBlur, value } }) => (
              <AppInput
                label="Password"
                placeholder="Enter your password"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="password"
                textContentType="password"
                leftIcon={<Lock size={18} color={theme.colors.textMuted} />}
                rightIcon={
                  <TouchableOpacity
                    onPress={() => setShowPassword(v => !v)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} color={theme.colors.textMuted} /> : <Eye size={18} color={theme.colors.textMuted} />}
                  </TouchableOpacity>
                }
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.password?.message}
                containerStyle={styles.field}
              />
            )}
          />
          {apiError && (
            <View style={[styles.errorBox, { backgroundColor: theme.colors.errorLight, borderRadius: theme.radii.sm }]}>
              <CircleAlert size={16} color={theme.colors.error} />
              <AppText variant="bodySm" color={theme.colors.error} style={styles.errorText}>{apiError}</AppText>
            </View>
          )}
          <AppButton
            label="Sign In"
            onPress={handleSubmit(onSubmit)}
            loading={isSubmitting}
            fullWidth
            style={styles.submitBtn}
          />
        </View>

        <AppText variant="caption" color={theme.colors.textMuted} align="center" style={styles.footer}>
          © {new Date().getFullYear()} IRIS CRM. All rights reserved.
        </AppText>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingHorizontal: 24 },
  brand: { alignItems: 'center', marginBottom: 28 },
  logoImage: { width: 104, height: 104, borderRadius: 26 },
  welcome: { marginTop: 16, fontSize: 24, fontFamily: 'Inter-Bold' },
  signInLabel: { marginTop: 4 },
  card: { borderWidth: 1, padding: 24, marginBottom: 24 },
  field: { marginBottom: 16 },
  errorBox: { padding: 12, marginBottom: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  errorText: { flex: 1 },
  submitBtn: { marginTop: 4 },
  footer: { marginTop: 16 },
});
