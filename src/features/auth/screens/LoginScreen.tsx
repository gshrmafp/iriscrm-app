import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  ScrollView,
  Platform,
  Pressable,
  TouchableOpacity,
  StyleSheet,
  Image,
  Keyboard,
  BackHandler,
  TextInput,
  LayoutAnimation,
} from 'react-native';
import Animated, { FadeInLeft, FadeInRight } from 'react-native-reanimated';
import { useForm, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/design-system';
import { AppText } from '@/components/common/AppText';
import { AppInput } from '@/components/forms/AppInput';
import { AppButton } from '@/components/common/AppButton';
import { useAppDispatch, useAppSelector } from '@/app/store/hooks';
import { getLoginDevice } from '@/utils/device';
import { setSession, AuthUser } from '@/app/store/slices/authSlice';
import { storeTokens } from '@/services/storage/secureStorage';
import { setPreference } from '@/services/storage/preferences';
import { apiClient } from '@/services/api/client';
import { Mail, Lock, Eye, EyeOff, CircleAlert, ChevronLeft } from 'lucide-react-native';

const LOGO = require('@/assets/images/iris_logo.png');

const schema = z.object({
  email: z.string().trim().toLowerCase().min(1, 'Email is required').email('Enter a valid email address'),
  // Login only checks it's filled in: older accounts may predate the password rule.
  password: z.string().min(1, 'Enter your password'),
});
type FormData = z.infer<typeof schema>;
type Step = 'email' | 'password';

/**
 * Height of the on-screen keyboard (0 when hidden). The app runs edge-to-edge,
 * where Android no longer resizes the window for the keyboard, so the footer
 * lifts itself by this amount to keep the action button visible.
 */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const animate = (duration?: number) => {
      if (ios) {
        LayoutAnimation.configureNext({
          duration: duration || 250,
          update: { type: LayoutAnimation.Types.keyboard },
        });
      }
    };
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', e => {
      animate(e.duration);
      setHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', e => {
      animate(e?.duration);
      setHeight(0);
    });
    return () => { show.remove(); hide.remove(); };
  }, []);
  return height;
}

export function LoginScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const keyboardHeight = useKeyboardHeight();
  const [step, setStep] = useState<Step>('email');
  const emailRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Focus the field for the current step once it has mounted. autoFocus alone is
  // unreliable on Android here: the keyboard closes as the previous field unmounts.
  useEffect(() => {
    const t = setTimeout(() => (step === 'email' ? emailRef : passwordRef).current?.focus(), 260);
    return () => clearTimeout(t);
  }, [step]);
  const [apiError, setApiError] = useState<string | null>(null);
  const signedOutRemotely = useAppSelector(s => s.auth.logoutReason === 'signed-out-remotely');
  const [showPassword, setShowPassword] = useState(false);

  const {
    control,
    handleSubmit,
    trigger,
    getValues,
    setValue,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const goToPassword = async () => {
    setApiError(null);
    if (!(await trigger('email'))) return;
    setValue('email', getValues('email').trim().toLowerCase());
    setStep('password');
  };

  const goToEmail = () => {
    setApiError(null);
    setShowPassword(false);
    setValue('password', '');
    clearErrors('password');
    setStep('email');
  };

  // Android back on the password step returns to the email step instead of leaving the app.
  useEffect(() => {
    if (step !== 'password') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goToEmail();
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const onSubmit = async (data: FormData) => {
    setApiError(null);
    try {
      const res = await apiClient.post('/auth/login', { ...data, device: await getLoginDevice() });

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

  const submit = () => { handleSubmit(onSubmit)(); };
  const keyboardOpen = keyboardHeight > 0;
  const email = getValues('email');

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background, paddingTop: insets.top }]}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingTop: keyboardOpen ? 24 : 56 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          <AppText style={styles.brandName} color={theme.colors.text}>IRIS</AppText>
        </View>

        {step === 'email' ? (
          <Animated.View key="email" entering={FadeInLeft.duration(220)}>
            <AppText variant="caption" color={theme.colors.textMuted} style={styles.stepLabel}>STEP 1 OF 2</AppText>
            <AppText style={styles.title} color={theme.colors.text}>Sign in</AppText>
            <AppText variant="bodyMd" color={theme.colors.textSecondary} style={styles.subtitle}>
              Enter your work email to continue
            </AppText>

            {signedOutRemotely ? (
              <View style={[styles.noticeBox, { backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radii.sm }]}>
                <CircleAlert size={16} color={theme.colors.textSecondary} />
                <AppText variant="bodySm" color={theme.colors.textSecondary} style={styles.flex}>
                  You were signed out of this device by an administrator or from another device. Sign in again to continue.
                </AppText>
              </View>
            ) : null}

            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  ref={emailRef}
                  label="Work email"
                  placeholder="you@company.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="username"
                  returnKeyType="next"
                  leftIcon={<Mail size={18} color={theme.colors.textMuted} />}
                  value={value}
                  onChangeText={t => { onChange(t); if (errors.email) clearErrors('email'); }}
                  onBlur={onBlur}
                  onSubmitEditing={goToPassword}
                  submitBehavior="submit"
                  error={errors.email?.message}
                />
              )}
            />
          </Animated.View>
        ) : (
          <Animated.View key="password" entering={FadeInRight.duration(220)}>
            <AppText variant="caption" color={theme.colors.textMuted} style={styles.stepLabel}>STEP 2 OF 2</AppText>
            <AppText style={styles.title} color={theme.colors.text}>Enter password</AppText>

            <Pressable
              onPress={goToEmail}
              accessibilityRole="button"
              accessibilityLabel={`Signing in as ${email}. Change email`}
              style={[styles.account, { backgroundColor: theme.colors.surfaceAlt, borderRadius: theme.radii.md }]}
            >
              <ChevronLeft size={18} color={theme.colors.textSecondary} />
              <View style={[styles.avatar, { backgroundColor: theme.colors.primaryLight }]}>
                <AppText style={styles.avatarText} color={theme.colors.primary}>
                  {email.charAt(0).toUpperCase()}
                </AppText>
              </View>
              <AppText variant="bodyMd" color={theme.colors.text} numberOfLines={1} style={styles.flex}>
                {email}
              </AppText>
              <AppText variant="label" color={theme.colors.primary}>Change</AppText>
            </Pressable>

            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, onBlur, value } }) => (
                <AppInput
                  ref={passwordRef}
                  label="Password"
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="go"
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
                  onChangeText={t => { onChange(t); if (errors.password) clearErrors('password'); setApiError(null); }}
                  onBlur={onBlur}
                  onSubmitEditing={submit}
                  submitBehavior="blurAndSubmit"
                  error={errors.password?.message}
                />
              )}
            />

            {apiError && (
              <View style={[styles.errorBox, { backgroundColor: theme.colors.errorLight, borderRadius: theme.radii.sm }]}>
                <CircleAlert size={16} color={theme.colors.error} />
                <AppText variant="bodySm" color={theme.colors.error} style={styles.flex}>{apiError}</AppText>
              </View>
            )}
          </Animated.View>
        )}
      </ScrollView>

      {/* Pinned action — sits directly above the keyboard when it is open. */}
      <View
        style={[
          styles.footer,
          {
            marginBottom: keyboardHeight,
            paddingBottom: keyboardOpen ? 12 : insets.bottom + 16,
            backgroundColor: theme.colors.background,
          },
        ]}
      >
        <AppButton
          label={step === 'email' ? 'Continue' : 'Sign In'}
          onPress={step === 'email' ? goToPassword : submit}
          loading={isSubmitting}
          size="lg"
          fullWidth
        />
        {!keyboardOpen && (
          <AppText variant="caption" color={theme.colors.textMuted} align="center" style={styles.copyright}>
            © {new Date().getFullYear()} IRIS CRM. All rights reserved.
          </AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 32 },
  logo: { width: 40, height: 40, borderRadius: 10 },
  brandName: { fontSize: 18, fontFamily: 'Inter-Bold', letterSpacing: 1 },
  stepLabel: { letterSpacing: 0.8, marginBottom: 6 },
  title: { fontSize: 26, lineHeight: 32, fontFamily: 'Inter-Bold' },
  subtitle: { marginTop: 6, marginBottom: 24 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginTop: 16,
    marginBottom: 20,
  },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 13, fontFamily: 'Inter-Bold' },
  errorBox: { padding: 12, marginTop: 4, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  noticeBox: { padding: 12, marginBottom: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  footer: { paddingHorizontal: 24, paddingTop: 12 },
  copyright: { marginTop: 12 },
});
