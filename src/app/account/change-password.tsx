import React, { useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Check, Circle, Shield } from 'lucide-react-native';
import { PASSWORD_PATTERNS, changePasswordSchema } from '@gofest/shared';
import { ApiError, getErrorMessage } from '@/api/client';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { NoAccessState } from '@/components/ui/ScreenState';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale } = useI18n();
  const { isAuthenticated, setIntendedPath } = useAuth();
  const { showToast } = useToast();

  const newPassRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const confirmPassRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isId = locale === 'id';

  const rules = useMemo(
    () => [
      {
        key: 'len',
        label: isId ? 'Min. 8 karakter' : '8+ characters',
        ok: newPassword.length >= 8 && newPassword.length <= 72,
      },
      {
        key: 'upper',
        label: isId ? 'Huruf besar' : 'Uppercase',
        ok: PASSWORD_PATTERNS.uppercase.test(newPassword),
      },
      {
        key: 'lower',
        label: isId ? 'Huruf kecil' : 'Lowercase',
        ok: PASSWORD_PATTERNS.lowercase.test(newPassword),
      },
      {
        key: 'num',
        label: isId ? 'Angka' : 'Number',
        ok: PASSWORD_PATTERNS.number.test(newPassword),
      },
      {
        key: 'sym',
        label: isId ? 'Simbol' : 'Symbol',
        ok: PASSWORD_PATTERNS.symbol.test(newPassword),
      },
    ],
    [isId, newPassword],
  );

  if (!isAuthenticated) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={isId ? 'Ubah Kata Sandi' : 'Change Password'} />
        <View style={styles.pad}>
          <NoAccessState
            title={isId ? 'Perlu masuk akun' : 'Sign in required'}
            description={
              isId
                ? 'Masuk untuk mengganti kata sandi akun Gofest Anda.'
                : 'Sign in to update your Gofest account password.'
            }
            actionLabel={isId ? 'Masuk' : 'Sign In'}
            onAction={() => {
              setIntendedPath('/account/change-password');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  const clearError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleSubmit = async () => {
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    const nextErrors: Record<string, string> = {};

    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'newPassword');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = isId
        ? 'Konfirmasi kata sandi baru wajib diisi'
        : 'Please confirm your new password';
    } else if (confirmPassword !== newPassword) {
      nextErrors.confirmPassword = isId
        ? 'Konfirmasi kata sandi tidak cocok'
        : 'Passwords do not match';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      const firstMessage =
        nextErrors.currentPassword || nextErrors.newPassword || nextErrors.confirmPassword;
      if (firstMessage) {
        showToast(firstMessage, 'error', {
          title: isId ? 'Periksa Kata Sandi' : 'Check Your Password',
        });
      }
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const result = await authApi.changePassword({
        currentPassword,
        newPassword,
      });
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
      showToast(
        result.revokedOtherSessions > 0
          ? isId
            ? `Kata sandi diperbarui. ${result.revokedOtherSessions} sesi perangkat lain telah dikeluarkan.`
            : `Password updated. ${result.revokedOtherSessions} other session(s) signed out.`
          : isId
            ? 'Kata sandi Anda berhasil diperbarui.'
            : 'Your password has been updated.',
        'success',
      );
      router.back();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'INVALID_CURRENT_PASSWORD') {
          setFieldErrors({
            currentPassword:
              err.fieldErrors.currentPassword ||
              (isId ? 'Kata sandi saat ini tidak sesuai.' : 'Current password is incorrect.'),
          });
        } else if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
      }
      showToast(getErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const isDark = resolvedScheme === 'dark';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={isId ? 'Ubah Kata Sandi' : 'Change Password'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.maxWrap}>
            <View
              style={[
                styles.formCard,
                { backgroundColor: colors.surface, borderColor: cardBorder },
                Platform.OS === 'web'
                  ? ({
                      boxShadow: isDark
                        ? '0 8px 24px rgba(0, 0, 0, 0.3)'
                        : '0 8px 24px rgba(20, 33, 70, 0.05)',
                    } as unknown as ViewStyle)
                  : styles.cardShadow,
              ]}
            >
              <AppInput
                label={isId ? 'Kata Sandi Saat Ini' : 'Current Password'}
                value={currentPassword}
                onChangeText={(val) => {
                  setCurrentPassword(val);
                  clearError('currentPassword');
                }}
                placeholder={isId ? 'Masukkan kata sandi saat ini' : 'Enter current password'}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="next"
                onSubmitEditing={() => newPassRef.current?.focus()}
                error={fieldErrors.currentPassword}
                required
              />

              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <View style={styles.newPassGroup}>
                <AppInput
                  inputRef={newPassRef}
                  label={isId ? 'Kata Sandi Baru' : 'New Password'}
                  value={newPassword}
                  onChangeText={(val) => {
                    setNewPassword(val);
                    clearError('newPassword');
                  }}
                  placeholder={isId ? 'Buat kata sandi baru yang kuat' : 'Create a strong new password'}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                  returnKeyType="next"
                  onSubmitEditing={() => confirmPassRef.current?.focus()}
                  error={fieldErrors.newPassword}
                  required
                />

                <View style={styles.rulesWrap}>
                  {rules.map((rule) => (
                    <View key={rule.key} style={styles.ruleItem}>
                      {rule.ok ? (
                        <Check size={13} color={colors.success} strokeWidth={2.6} />
                      ) : (
                        <Circle size={11} color={colors.textTertiary} strokeWidth={2} />
                      )}
                      <Text
                        style={[
                          styles.ruleText,
                          {
                            color: rule.ok ? colors.success : colors.textSecondary,
                          },
                        ]}
                      >
                        {rule.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <AppInput
                inputRef={confirmPassRef}
                label={isId ? 'Konfirmasi Kata Sandi Baru' : 'Confirm New Password'}
                value={confirmPassword}
                onChangeText={(val) => {
                  setConfirmPassword(val);
                  clearError('confirmPassword');
                }}
                placeholder={isId ? 'Ulangi kata sandi baru' : 'Re-enter new password'}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={() => void handleSubmit()}
                error={fieldErrors.confirmPassword}
                required
              />
            </View>

            <View
              style={[
                styles.securityNote,
                {
                  backgroundColor: isDark ? colors.surface : '#EFF4FB',
                  borderColor: isDark ? colors.border : 'rgba(11, 99, 246, 0.12)',
                },
              ]}
            >
              <Shield
                size={16}
                color={isDark ? colors.textSecondary : '#1E3A8A'}
                strokeWidth={2}
              />
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                {isId
                  ? 'Demi keamanan akun, sesi masuk di perangkat lain akan otomatis dikeluarkan setelah kata sandi diubah.'
                  : 'For your security, active sessions on other devices will be signed out once your password is updated.'}
              </Text>
            </View>

            <AppButton
              label={isId ? 'Simpan Kata Sandi' : 'Update Password'}
              onPress={() => void handleSubmit()}
              loading={saving}
              fullWidth
            />

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/auth/forgot-password')}
              style={({ pressed }) => [
                styles.forgotBtn,
                { opacity: pressed ? 0.65 : 1 },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Text style={[styles.forgotText, { color: colors.brandPrimary }]}>
                {isId ? 'Lupa kata sandi saat ini?' : 'Forgot current password?'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  pad: {
    padding: SPACING.base,
    maxWidth: LAYOUT.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  scroll: {
    padding: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  formCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 16,
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  newPassGroup: {
    gap: 10,
  },
  rulesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 2,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ruleText: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  noteText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    lineHeight: 18,
  },
  forgotBtn: {
    alignSelf: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  forgotText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 14,
  },
});
