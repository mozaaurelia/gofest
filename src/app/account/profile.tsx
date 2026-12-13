import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Camera, CheckCircle2, Lock, Trash2 } from 'lucide-react-native';
import { updateProfileSchema } from '@gofest/shared';
import { ApiError, getErrorMessage, resolveAssetUrl } from '@/api/client';
import { authApi, uploadApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { PhoneCountryInput } from '@/components/ui/PhoneCountryInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert, NoAccessState } from '@/components/ui/ScreenState';

export default function ProfileEditScreen() {
  const router = useRouter();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale } = useI18n();
  const { user, isAuthenticated, updateLocalUser, setIntendedPath } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(user?.name ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [avatarKey, setAvatarKey] = useState<string | null>(user?.avatarKey ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const isId = locale === 'id';

  if (!isAuthenticated || !user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={isId ? 'Profil Saya' : 'My Profile'} />
        <View style={styles.pad}>
          <NoAccessState
            title={isId ? 'Perlu masuk akun' : 'Sign in required'}
            description={
              isId
                ? 'Masuk untuk melihat dan memperbarui data profil Anda.'
                : 'Sign in to view and update your profile details.'
            }
            actionLabel={isId ? 'Masuk' : 'Sign In'}
            onAction={() => {
              setIntendedPath('/account/profile');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  const handlePickAvatar = async () => {
    setError(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      showToast(
        isId
          ? 'Aktifkan izin galeri di pengaturan perangkat untuk mengganti foto profil.'
          : 'Enable gallery permissions in device settings to update your profile photo.',
        'warning',
        { title: isId ? 'Izin Galeri Diperlukan' : 'Gallery Permission Needed' },
      );
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (picked.canceled || !picked.assets[0]) return;

    const asset = picked.assets[0];
    setUploading(true);
    try {
      const uploaded = await uploadApi.uploadImage(
        {
          uri: asset.uri,
          name: asset.fileName || 'avatar.jpg',
          type: asset.mimeType || 'image/jpeg',
        },
        'avatars',
      );
      setAvatarKey(uploaded.key);
      showToast(
        isId
          ? 'Foto profil siap. Tekan Simpan Perubahan untuk menerapkan.'
          : 'Photo ready. Tap Save Changes to apply.',
        'info',
      );
    } catch (err) {
      const msg = getErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    const cleanUsername = username.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const payload = {
      name: name.trim(),
      username: cleanUsername || undefined,
      phone: cleanPhone || undefined,
      avatarKey,
    };
    const parsed = updateProfileSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      showToast(
        parsed.error.issues[0]?.message ??
          (isId ? 'Periksa kembali data profil Anda.' : 'Please review your profile details.'),
        'error',
        { title: isId ? 'Data Belum Valid' : 'Invalid Details' },
      );
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      const { user: updated } = await authApi.updateProfile({
        name: parsed.data.name,
        username: parsed.data.username,
        phone: parsed.data.phone,
        avatarKey: parsed.data.avatarKey ?? null,
      });
      updateLocalUser(updated);
      showToast(
        isId ? 'Perubahan profil Anda berhasil disimpan.' : 'Your profile changes have been saved.',
        'success',
      );
      router.back();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'USERNAME_TAKEN') {
          setFieldErrors({ username: err.message });
        } else if (Object.keys(err.fieldErrors).length > 0) {
          setFieldErrors(err.fieldErrors);
        }
      }
      const msg = getErrorMessage(err);
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const avatarUrl = resolveAssetUrl(avatarKey);
  const isDark = resolvedScheme === 'dark';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';
  const displayUsername = username.trim() || user.username || '';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={isId ? 'Profil Saya' : 'My Profile'} />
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
            {error ? <InlineAlert tone="danger" message={error} /> : null}

            {/* Clean Editorial Avatar Header */}
            <View style={styles.avatarHeader}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isId ? 'Ubah foto profil' : 'Change profile photo'}
                disabled={uploading}
                onPress={() => void handlePickAvatar()}
                style={({ pressed }) => [
                  styles.avatarTap,
                  { opacity: pressed ? 0.88 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <View
                  style={[
                    styles.avatarRing,
                    {
                      borderColor: isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF',
                      backgroundColor: colors.surface,
                    },
                    Platform.OS === 'web'
                      ? ({
                          boxShadow: isDark
                            ? '0 10px 26px rgba(0,0,0,0.4)'
                            : '0 10px 24px rgba(13,33,80,0.14)',
                        } as unknown as ViewStyle)
                      : styles.avatarShadow,
                  ]}
                >
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} contentFit="cover" style={styles.avatarImg} />
                  ) : (
                    <View
                      style={[
                        styles.avatarFallback,
                        { backgroundColor: isDark ? '#243047' : '#111827' },
                      ]}
                    >
                      <Text style={styles.avatarInitial}>
                        {(name.trim() || user.name).slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                  )}
                </View>

                <View
                  style={[
                    styles.cameraBadge,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isDark ? colors.border : 'rgba(20, 33, 70, 0.08)',
                    },
                    Platform.OS === 'web'
                      ? ({
                          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.14)',
                        } as unknown as ViewStyle)
                      : styles.cameraShadow,
                  ]}
                >
                  {uploading ? (
                    <ActivityIndicator size="small" color={colors.textPrimary} />
                  ) : (
                    <Camera size={15} color={isDark ? '#E2E8F0' : '#142146'} strokeWidth={2.1} />
                  )}
                </View>
              </Pressable>

              <Text style={[styles.displayName, { color: colors.textPrimary }]}>
                {name.trim() || user.name}
              </Text>

              {displayUsername ? (
                <Text style={[styles.displayHandle, { color: colors.textSecondary }]}>
                  @{displayUsername}
                </Text>
              ) : null}

              <View style={styles.photoActionRow}>
                <Pressable
                  accessibilityRole="button"
                  disabled={uploading}
                  onPress={() => void handlePickAvatar()}
                  style={({ pressed }) => [
                    styles.photoActionBtn,
                    { opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Text style={[styles.photoActionText, { color: colors.brandPrimary }]}>
                    {isId ? 'Ubah Foto' : 'Change Photo'}
                  </Text>
                </Pressable>

                {avatarKey ? (
                  <>
                    <View style={[styles.actionDot, { backgroundColor: colors.borderStrong }]} />
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setAvatarKey(null)}
                      style={({ pressed }) => [
                        styles.photoActionBtn,
                        { opacity: pressed ? 0.65 : 1 },
                      ]}
                    >
                      <Trash2 size={13} color={colors.danger} strokeWidth={2} />
                      <Text style={[styles.photoActionText, { color: colors.danger }]}>
                        {isId ? 'Hapus' : 'Remove'}
                      </Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            </View>

            {/* Clean Unified Profile Form Card */}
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
              {/* Clean Read-Only Email Field Matching Input Rhythm */}
              <View style={styles.readOnlyField}>
                <View style={styles.readOnlyLabelRow}>
                  <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                    {isId ? 'Email Akun' : 'Account Email'}
                  </Text>
                  <View style={styles.verifiedInline}>
                    <CheckCircle2 size={13} color={colors.success} strokeWidth={2.3} />
                    <Text style={[styles.verifiedText, { color: colors.success }]}>
                      {isId ? 'Terverifikasi' : 'Verified'}
                    </Text>
                  </View>
                </View>
                <View
                  style={[
                    styles.readOnlyBox,
                    {
                      backgroundColor: isDark ? colors.surfaceSubtle : '#F4F7FB',
                      borderColor: isDark ? colors.border : '#E2E8F2',
                    },
                  ]}
                >
                  <Text
                    style={[TYPOGRAPHY.body, styles.readOnlyValue, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {user.email}
                  </Text>
                  <Lock size={15} color={colors.textTertiary} strokeWidth={2} />
                </View>
              </View>

              <AppInput
                label={isId ? 'Nama Lengkap' : 'Full Name'}
                value={name}
                onChangeText={(val) => {
                  setName(val);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: '' }));
                }}
                placeholder={isId ? 'Nama sesuai kartu identitas' : 'Name matching official ID'}
                required
                error={fieldErrors.name}
              />

              <AppInput
                label="Username"
                value={username}
                onChangeText={(val) => {
                  setUsername(val.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24));
                  if (fieldErrors.username) setFieldErrors((p) => ({ ...p, username: '' }));
                }}
                placeholder="nama_pengguna"
                autoCapitalize="none"
                maxLength={24}
                leftAdornment={
                  <Text style={[styles.atPrefix, { color: colors.textSecondary }]}>@</Text>
                }
                helperText={
                  isId
                    ? '3-24 karakter: huruf kecil, angka, atau garis bawah.'
                    : '3-24 characters: lowercase letters, numbers, or underscore.'
                }
                error={fieldErrors.username}
              />

              <PhoneCountryInput
                label={isId ? 'Nomor Telepon' : 'Phone Number'}
                value={phone}
                onChangeE164={(val) => {
                  setPhone(val);
                  if (fieldErrors.phone) setFieldErrors((p) => ({ ...p, phone: '' }));
                }}
                placeholder="81234567890"
                helperText={
                  isId
                    ? 'Opsional. Pilih kode negara lalu masukkan nomor telepon Anda.'
                    : 'Optional. Choose country code and enter your phone number.'
                }
                error={fieldErrors.phone}
              />
            </View>

            <AppButton
              label={isId ? 'Simpan Perubahan' : 'Save Changes'}
              onPress={() => void handleSave()}
              loading={saving}
              fullWidth
            />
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
    gap: 18,
  },
  avatarHeader: {
    alignItems: 'center',
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xs,
    gap: 4,
  },
  avatarTap: {
    position: 'relative',
    marginBottom: 4,
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3.5,
    overflow: 'hidden',
  },
  avatarShadow: {
    shadowColor: '#0D2150',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 6,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 34,
    color: '#FFFFFF',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cameraShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 4,
  },
  displayName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.35,
  },
  displayHandle: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    lineHeight: 18,
  },
  photoActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 2,
  },
  photoActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  photoActionText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13.5,
  },
  actionDot: {
    width: 3.5,
    height: 3.5,
    borderRadius: 2,
  },
  formCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 18,
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  readOnlyField: {
    gap: 6,
  },
  readOnlyLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  verifiedInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verifiedText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12,
  },
  readOnlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: SPACING.base,
  },
  readOnlyValue: {
    flex: 1,
  },
  atPrefix: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15.5,
  },
});
