import React, { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { resetPasswordSchema } from '@gofest/shared';
import { getErrorMessage } from '@/api/client';
import { authApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert } from '@/components/ui/ScreenState';

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token?: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [token, setToken] = useState(params.token ?? '');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Clear token from route params once captured into component memory.
  useEffect(() => {
    if (params.token) {
      router.setParams({ token: undefined as unknown as string });
    }
  }, [params.token, router]);

  const handleSubmit = async () => {
    setError(null);
    if (password !== confirm) {
      setError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    const parsed = resetPasswordSchema.safeParse({ token: token.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Data atur ulang tidak valid.');
      return;
    }

    setBusy(true);
    try {
      const res = await authApi.resetPassword(parsed.data);
      setToken('');
      setPassword('');
      setConfirm('');
      showToast(res.message, 'success');
      router.replace('/auth/login');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t.auth.resetTitle} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
              {t.auth.passwordHint}
            </Text>

            {error ? <InlineAlert tone="danger" message={error} /> : null}

            <AppInput
              label={t.auth.resetTokenLabel}
              value={token}
              onChangeText={setToken}
              placeholder={t.auth.resetTokenPlaceholder}
              autoCapitalize="none"
              required
            />

            <AppInput
              label={t.auth.newPasswordLabel}
              value={password}
              onChangeText={setPassword}
              placeholder={t.auth.passwordPlaceholder}
              secureTextEntry
              autoCapitalize="none"
              required
            />

            <AppInput
              label={t.auth.confirmPasswordLabel}
              value={confirm}
              onChangeText={setConfirm}
              placeholder={t.auth.passwordPlaceholder}
              secureTextEntry
              autoCapitalize="none"
              required
            />

            <AppButton
              label={t.auth.resetPasswordCta}
              onPress={() => void handleSubmit()}
              loading={busy}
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
