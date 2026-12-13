import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { loginSchema } from '@gofest/shared';
import { ApiError, getErrorMessage } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { resolveMobileAccountMode } from '@/auth/role-policy';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert } from '@/components/ui/ScreenState';

export default function LoginScreen() {
  const router = useRouter();
  const { colors, resolvedScheme } = useAppTheme();
  const { t } = useI18n();
  const { signIn, consumeIntendedPath } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    setFormError(null);
    const parsed = loginSchema.safeParse({ email: email.trim().toLowerCase(), password });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const user = await signIn(parsed.data.email, parsed.data.password);
      const mode = resolveMobileAccountMode(user);
      if (mode === 'web_only') {
        consumeIntendedPath();
        return;
      }
      if (mode === 'staff_only') {
        consumeIntendedPath();
        showToast('Kamu masuk sebagai petugas check-in.', 'success');
        router.replace('/staff');
        return;
      }
      showToast(`Selamat datang kembali, ${user.name}.`, 'success');
      const intended = consumeIntendedPath();
      if (intended) {
        router.replace(intended as never);
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length > 0) {
        setFieldErrors(err.fieldErrors);
      }
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            <View style={styles.heroBlock}>
              <BrandLogo height={38} centered pillBackground={resolvedScheme === 'dark'} />
              <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
                {t.auth.loginTitle}
              </Text>
              <Text style={[TYPOGRAPHY.body, styles.subtitle, { color: colors.textSecondary }]}>
                {t.auth.loginSubtitle}
              </Text>
            </View>

            <View
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.06)',
                },
                Platform.OS === 'web'
                  ? ({
                      boxShadow:
                        resolvedScheme === 'dark'
                          ? '0 14px 36px rgba(0,0,0,0.38)'
                          : '0 14px 36px rgba(20,33,70,0.07)',
                    } as unknown as ViewStyle)
                  : styles.cardShadow,
              ]}
            >
              {formError ? <InlineAlert tone="danger" message={formError} /> : null}

              <View style={styles.formStack}>
                <AppInput
                  label={t.auth.emailLabel}
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                  }}
                  placeholder={t.auth.emailPlaceholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  required
                  error={fieldErrors.email}
                />

                <AppInput
                  label={t.auth.passwordLabel}
                  value={password}
                  onChangeText={(val) => {
                    setPassword(val);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                  }}
                  placeholder={t.auth.passwordPlaceholder}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleSubmit()}
                  required
                  error={fieldErrors.password}
                />

                <AppButton
                  label={t.auth.loginCta}
                  onPress={() => void handleSubmit()}
                  loading={submitting}
                  fullWidth
                />
              </View>
            </View>

            <View style={styles.footerLinks}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/auth/forgot-password')}
                style={({ pressed }) => [
                  styles.forgotLink,
                  { opacity: pressed ? 0.65 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                  {t.auth.forgotPassword}
                </Text>
              </Pressable>

              <View style={styles.bottomRow}>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  {t.auth.noAccount}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.replace('/auth/register')}
                  style={styles.inlineLink}
                >
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.brandPrimary }]}>
                    {t.auth.registerLink}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scroll: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xxxl,
  },
  maxWrap: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    gap: SPACING.lg,
  },
  heroBlock: {
    alignItems: 'center',
    gap: SPACING.sm,
    paddingTop: SPACING.xs,
  },
  title: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 25,
    lineHeight: 32,
    letterSpacing: -0.55,
    textAlign: 'center',
    marginTop: 6,
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 320,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.base,
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 6,
  },
  formStack: {
    gap: SPACING.base,
  },
  footerLinks: {
    alignItems: 'center',
    gap: 2,
  },
  forgotLink: {
    alignSelf: 'center',
    minHeight: 38,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  inlineLink: {
    minHeight: 40,
    justifyContent: 'center',
  },
});
