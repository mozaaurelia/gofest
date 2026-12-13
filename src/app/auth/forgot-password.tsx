import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { forgotPasswordSchema } from '@gofest/shared';
import { getErrorMessage } from '@/api/client';
import { authApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert } from '@/components/ui/ScreenState';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useI18n();

  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    const parsed = forgotPasswordSchema.safeParse({ email: email.trim().toLowerCase() });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Email tidak valid.');
      return;
    }

    setBusy(true);
    try {
      const res = await authApi.forgotPassword(parsed.data.email);
      setNotice(res.message);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t.auth.forgotTitle} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
              {t.auth.forgotDesc}
            </Text>

            {error ? <InlineAlert tone="danger" message={error} /> : null}
            {notice ? <InlineAlert tone="success" message={notice} /> : null}

            <AppInput
              label={t.auth.emailLabel}
              value={email}
              onChangeText={setEmail}
              placeholder={t.auth.emailPlaceholder}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              required
            />

            <AppButton
              label={t.auth.sendResetCta}
              onPress={() => void handleSubmit()}
              loading={busy}
              fullWidth
            />

            <AppButton
              label={t.auth.haveResetToken}
              variant="outline"
              onPress={() => router.push('/auth/reset-password')}
              fullWidth
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: SPACING.lg },
  maxWrap: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: SPACING.base,
  },
});
