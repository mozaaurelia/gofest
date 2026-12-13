import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { SlideInLeft, SlideInRight } from 'react-native-reanimated';
import { Check, Circle } from 'lucide-react-native';
import {
  PASSWORD_PATTERNS,
  emailSchema,
  passwordSchema,
  phoneSchema,
  usernameSchema,
} from '@gofest/shared';
import { ApiError, getErrorMessage } from '@/api/client';
import { authApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { PhoneCountryInput } from '@/components/ui/PhoneCountryInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert } from '@/components/ui/ScreenState';
import { StepCircleBar } from '@/components/ui/StepCircleBar';

type RegisterStep = 1 | 2 | 3;

export default function RegisterScreen() {
  const router = useRouter();
  const { colors, reduceMotion } = useAppTheme();
  const { t } = useI18n();
  const { applySession, consumeIntendedPath } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<RegisterStep>(1);
  const [stepDir, setStepDir] = useState<'forward' | 'back'>('forward');
  const goToStep = (next: RegisterStep) => {
    setStepDir(next >= step ? 'forward' : 'back');
    setStep(next);
  };
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<string | null>(null);
  const [resendAt, setResendAt] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verificationProof, setVerificationProof] = useState<{
    email: string;
    token: string;
    expiresAt: string;
  } | null>(null);

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (step !== 3) return;
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [step]);

  const resendSecondsLeft = useMemo(() => {
    if (!resendAt) return 0;
    const diff = Math.ceil((new Date(resendAt).getTime() - nowTick) / 1000);
    return Math.max(0, diff);
  }, [resendAt, nowTick]);

  const otpSecondsLeft = useMemo(() => {
    if (!otpExpiresAt) return 0;
    const diff = Math.ceil((new Date(otpExpiresAt).getTime() - nowTick) / 1000);
    return Math.max(0, diff);
  }, [otpExpiresAt, nowTick]);

  const hasValidProof = useMemo(() => {
    if (!verificationProof) return false;
    return (
      verificationProof.email === email.trim().toLowerCase() &&
      new Date(verificationProof.expiresAt).getTime() > nowTick
    );
  }, [verificationProof, email, nowTick]);

  const passwordChecks = useMemo(
    () => [
      { label: '8-72 karakter', ok: password.length >= 8 && password.length <= 72 },
      { label: 'Huruf besar (A-Z)', ok: PASSWORD_PATTERNS.uppercase.test(password) },
      { label: 'Huruf kecil (a-z)', ok: PASSWORD_PATTERNS.lowercase.test(password) },
      { label: 'Angka (0-9)', ok: PASSWORD_PATTERNS.number.test(password) },
      { label: 'Simbol non-spasi (!@#...)', ok: PASSWORD_PATTERNS.symbol.test(password) },
    ],
    [password],
  );

  const validateStep1 = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 80) {
      errors.name = 'Nama lengkap harus 2 sampai 80 karakter.';
    }
    const parsedUsername = usernameSchema.safeParse(username);
    if (!parsedUsername.success) {
      errors.username = parsedUsername.error.issues[0]?.message ?? 'Username tidak valid.';
    }
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      errors.email = parsedEmail.error.issues[0]?.message ?? 'Email tidak valid.';
    }
    const parsedPhone = phoneSchema.safeParse(phone.trim());
    if (!phone.trim() || !parsedPhone.success) {
      errors.phone =
        parsedPhone.success
          ? 'Nomor telepon wajib diisi.'
          : parsedPhone.error.issues[0]?.message ??
            'Nomor telepon tidak valid untuk kode negara yang dipilih.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateStep2 = (): boolean => {
    const errors: Record<string, string> = {};
    const parsedPw = passwordSchema.safeParse(password);
    if (!parsedPw.success) {
      errors.password = parsedPw.error.issues[0]?.message ?? 'Kata sandi belum memenuhi syarat.';
    }
    if (confirmPassword !== password) {
      errors.confirmPassword = 'Konfirmasi kata sandi tidak cocok.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const completeRegistrationWithProof = async (proofToken: string) => {
    const session = await authApi.register({
      name: name.trim(),
      username: username.trim().toLowerCase(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      password,
      verificationToken: proofToken,
    });
    setVerificationProof(null);
    setOtpCode('');
    await applySession(session);
    showToast('Akun Gofest berhasil dibuat.', 'success');
    const intended = consumeIntendedPath();
    router.replace((intended || '/(tabs)') as never);
  };

  const handleStep1Next = async () => {
    setFormError(null);
    if (!validateStep1()) return;

    // Preserve active verification proof if user only returned to step 1 to fix USERNAME_TAKEN.
    if (hasValidProof && verificationProof && passwordSchema.safeParse(password).success) {
      setBusy(true);
      try {
        await completeRegistrationWithProof(verificationProof.token);
        return;
      } catch (err) {
        if (err instanceof ApiError) {
          if (err.code === 'USERNAME_TAKEN') {
            setFieldErrors({ username: err.message });
            return;
          }
          if (err.code === 'REGISTRATION_VERIFICATION_REQUIRED') {
            setVerificationProof(null);
            goToStep(3);
          }
        }
        setFormError(getErrorMessage(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    goToStep(2);
  };

  const handleRequestOtp = async () => {
    setFormError(null);
    if (!validateStep1() || !validateStep2()) return;
    setBusy(true);
    try {
      const result = await authApi.requestRegisterOtp(email.trim().toLowerCase());
      setChallengeId(result.challengeId);
      setOtpExpiresAt(result.expiresAt);
      setResendAt(result.resendAt);
      setTestMode(Boolean(result.testMode));
      setOtpCode('');
      goToStep(3);
      showToast('Kode verifikasi 6 digit telah dikirim ke email Anda.', 'info');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_ALREADY_REGISTERED') {
        setFieldErrors({ email: err.message });
        goToStep(1);
      }
      setFormError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSecondsLeft > 0) return;
    setFormError(null);
    setBusy(true);
    try {
      const result = await authApi.requestRegisterOtp(email.trim().toLowerCase());
      setChallengeId(result.challengeId);
      setOtpExpiresAt(result.expiresAt);
      setResendAt(result.resendAt);
      setTestMode(Boolean(result.testMode));
      setOtpCode('');
      showToast('Kode verifikasi baru telah dikirim.', 'info');
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAndRegister = async () => {
    setFormError(null);
    const digits = otpCode.replace(/\D/g, '');
    if (digits.length !== 6) {
      setFieldErrors({ otp: 'Masukkan 6 digit kode verifikasi.' });
      return;
    }
    if (!challengeId) {
      setFormError('Sesi OTP tidak ditemukan. Kirim ulang kode verifikasi.');
      return;
    }

    setFieldErrors({});
    setBusy(true);
    try {
      let proofToken = hasValidProof ? verificationProof?.token : undefined;
      if (!proofToken) {
        const verified = await authApi.verifyRegisterOtp({ challengeId, code: digits });
        proofToken = verified.verificationToken;
        setVerificationProof({
          email: verified.email,
          token: verified.verificationToken,
          expiresAt: verified.expiresAt,
        });
      }
      await completeRegistrationWithProof(proofToken);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'USERNAME_TAKEN') {
          // Keep verification proof intact so user does not repeat OTP.
          setFieldErrors({ username: err.message });
          setFormError(err.message);
          goToStep(1);
          return;
        }
        if (err.code === 'REGISTRATION_VERIFICATION_REQUIRED') {
          setVerificationProof(null);
        }
        if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
      }
      setFormError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleBack = () => {
    setFormError(null);
    if (step > 1) {
      goToStep((step - 1) as RegisterStep);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={t.auth.registerTitle} onBack={handleBack} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            <View style={styles.brandCenter}>
              <BrandLogo height={34} centered />
            </View>

            <StepCircleBar
              total={3}
              current={step}
              onSelectStep={(targetStep) => {
                if (targetStep < step) goToStep(targetStep as RegisterStep);
              }}
            />

            <View
              style={[
                styles.authCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              {formError ? <InlineAlert tone="danger" message={formError} /> : null}

            {step === 1 ? (
              <Animated.View
                key="reg-step-1"
                entering={
                  reduceMotion
                    ? undefined
                    : (stepDir === 'forward' ? SlideInRight : SlideInLeft).duration(220)
                }
                style={styles.formStack}
              >
                {hasValidProof ? (
                  <InlineAlert
                    tone="info"
                    message="Verifikasi email Anda masih berlaku. Ubah username lalu lanjutkan untuk menyelesaikan pendaftaran."
                  />
                ) : null}
                <AppInput
                  label={t.auth.nameLabel}
                  value={name}
                  onChangeText={setName}
                  placeholder={t.auth.namePlaceholder}
                  autoComplete="name"
                  required
                  error={fieldErrors.name}
                />
                <AppInput
                  label={t.auth.usernameLabel}
                  value={username}
                  onChangeText={(v) => setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  placeholder={t.auth.usernamePlaceholder}
                  autoCapitalize="none"
                  required
                  leftAdornment={
                    <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textSecondary }]}>@</Text>
                  }
                  helperText="3-24 karakter: huruf kecil, angka, atau garis bawah."
                  error={fieldErrors.username}
                />
                <AppInput
                  label={t.auth.emailLabel}
                  value={email}
                  onChangeText={(v) => {
                    setEmail(v);
                    if (verificationProof && v.trim().toLowerCase() !== verificationProof.email) {
                      setVerificationProof(null);
                    }
                  }}
                  placeholder={t.auth.emailPlaceholder}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  required
                  error={fieldErrors.email}
                />
                <PhoneCountryInput
                  label={t.auth.phoneLabel}
                  value={phone}
                  onChangeE164={(val) => {
                    setPhone(val);
                    if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                  }}
                  placeholder={t.auth.phonePlaceholder}
                  required
                  helperText="Pilih kode negara lalu masukkan nomor telepon aktif Anda."
                  error={fieldErrors.phone}
                />
                <AppButton
                  label={hasValidProof ? t.auth.verifyAndCreate : t.common.continue}
                  onPress={() => void handleStep1Next()}
                  loading={busy}
                  fullWidth
                />
              </Animated.View>
            ) : step === 2 ? (
              <Animated.View
                key="reg-step-2"
                entering={
                  reduceMotion
                    ? undefined
                    : (stepDir === 'forward' ? SlideInRight : SlideInLeft).duration(220)
                }
                style={styles.formStack}
              >
                <AppInput
                  label={t.auth.passwordLabel}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={t.auth.passwordPlaceholder}
                  secureTextEntry
                  autoCapitalize="none"
                  textContentType="newPassword"
                  required
                  error={fieldErrors.password}
                />
                <View
                  style={[
                    styles.rulesBox,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {passwordChecks.map((rule) => (
                    <View key={rule.label} style={styles.ruleRow}>
                      {rule.ok ? (
                        <Check size={15} color={colors.success} strokeWidth={2.2} />
                      ) : (
                        <Circle size={13} color={colors.textSecondary} strokeWidth={1.8} />
                      )}
                      <Text
                        style={[
                          TYPOGRAPHY.caption,
                          { color: rule.ok ? colors.success : colors.textSecondary },
                        ]}
                      >
                        {rule.label}
                      </Text>
                    </View>
                  ))}
                </View>
                <AppInput
                  label={t.auth.confirmPasswordLabel}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder={t.auth.passwordPlaceholder}
                  secureTextEntry
                  autoCapitalize="none"
                  required
                  error={fieldErrors.confirmPassword}
                />
                <AppButton
                  label={t.auth.sendOtpCta}
                  onPress={() => void handleRequestOtp()}
                  loading={busy}
                  fullWidth
                />
              </Animated.View>
            ) : (
              <Animated.View
                key="reg-step-3"
                entering={
                  reduceMotion
                    ? undefined
                    : (stepDir === 'forward' ? SlideInRight : SlideInLeft).duration(220)
                }
                style={styles.formStack}
              >
                <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                  {t.auth.otpTitle}
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  {t.auth.otpDesc} ({email.trim().toLowerCase()})
                </Text>

                {testMode ? (
                  <InlineAlert
                    tone="warning"
                    title="Mode Pengembangan Aktif"
                    message="Server development mengaktifkan REGISTRATION_TEST_OTP. Masukkan 6 digit angka apa saja untuk pengujian lokal."
                  />
                ) : null}

                <AppInput
                  label="Kode Verifikasi (6 Digit)"
                  value={otpCode}
                  onChangeText={(val) => setOtpCode(val.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                  required
                  helperText={
                    otpSecondsLeft > 0
                      ? `Berlaku ${Math.floor(otpSecondsLeft / 60)}m ${otpSecondsLeft % 60}d lagi`
                      : 'Kode mungkin telah kedaluwarsa. Minta kode baru jika verifikasi gagal.'
                  }
                  error={fieldErrors.otp}
                />

                <AppButton
                  label={t.auth.verifyAndCreate}
                  onPress={() => void handleVerifyAndRegister()}
                  loading={busy}
                  disabled={otpCode.length !== 6}
                  fullWidth
                />

                <AppButton
                  label={
                    resendSecondsLeft > 0
                      ? `${t.auth.resendIn} ${resendSecondsLeft}s`
                      : t.auth.resendOtp
                  }
                  variant="outline"
                  disabled={resendSecondsLeft > 0 || busy}
                  onPress={() => void handleResendOtp()}
                  fullWidth
                />
              </Animated.View>
            )}
            </View>

            <View style={styles.bottomRow}>
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {t.auth.haveAccount}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace('/auth/login')}
                style={styles.inlineLink}
              >
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.brandPrimary }]}>
                  {t.auth.loginLink}
                </Text>
              </Pressable>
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
  scroll: { padding: SPACING.lg, paddingBottom: SPACING.xxxl },
  maxWrap: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    gap: SPACING.lg,
  },
  brandCenter: {
    alignItems: 'center',
  },
  authCard: {
    borderRadius: 26,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.base,
  },
  formStack: {
    gap: SPACING.base,
  },
  rulesBox: {
    padding: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    gap: 6,
  },
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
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
