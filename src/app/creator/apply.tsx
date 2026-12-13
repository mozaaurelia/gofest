import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { organizerApplicationSchema } from '@gofest/shared';
import { ApiError, getErrorMessage } from '@/api/client';
import { creatorApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { mapOrganizerStatus, slugifyText } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert, ListSkeleton, NoAccessState } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorApplyScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { isAuthenticated, refreshMe, setIntendedPath } = useAuth();
  const { showToast } = useToast();

  const [orgName, setOrgName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const profileQuery = useQuery({
    queryKey: ['creator', 'organizer-profile'],
    queryFn: () => creatorApi.getOrganizerProfile(),
    enabled: isAuthenticated,
    retry: false,
  });

  if (!isAuthenticated) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Daftar Penyelenggara" />
        <View style={styles.pad}>
          <NoAccessState
            title="Perlu masuk akun"
            description="Masuk untuk mendaftar sebagai penyelenggara acara di Gofest."
            actionLabel="Masuk"
            onAction={() => {
              setIntendedPath('/creator/apply');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  const existing = profileQuery.data?.organizer;
  const isNotRegistered =
    profileQuery.error instanceof ApiError && profileQuery.error.status === 404;

  const handleSubmit = async () => {
    setError(null);
    const parsed = organizerApplicationSchema.safeParse({
      organizationName: orgName.trim(),
      slug: slug.trim().toLowerCase(),
      description: description.trim() || undefined,
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await creatorApi.applyOrganizer(parsed.data);
      await refreshMe();
      await profileQuery.refetch();
      showToast('Pengajuan penyelenggara berhasil dikirim.', 'success');
    } catch (err) {
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Penyelenggara Gofest" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            {profileQuery.isLoading ? (
              <ListSkeleton count={2} />
            ) : existing ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.topRow}>
                  <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary, flex: 1 }]}>
                    {existing.organizationName}
                  </Text>
                  <StatusBadge
                    label={mapOrganizerStatus(existing.status).label}
                    tone={mapOrganizerStatus(existing.status).tone}
                  />
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Slug profil publik: /organizers/{existing.slug}
                </Text>
                {existing.reviewNote ? (
                  <InlineAlert tone="warning" title="Catatan Reviewer" message={existing.reviewNote} />
                ) : null}
                {existing.status === 'ACTIVE' ? (
                  <AppButton
                    label="Masuk ke Creator Workspace"
                    onPress={async () => {
                      await refreshMe();
                      router.replace('/creator/(tabs)');
                    }}
                    fullWidth
                  />
                ) : (
                  <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                    {existing.status === 'PENDING'
                      ? 'Pengajuan Anda sedang ditinjau oleh admin Gofest. Akses Creator akan aktif secara otomatis setelah disetujui.'
                      : 'Status organisasi Anda saat ini tidak aktif untuk membuat acara baru.'}
                  </Text>
                )}
              </View>
            ) : isNotRegistered || !existing ? (
              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                  Ajukan Akun Penyelenggara
                </Text>
                <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                  Kelola acara, penjualan tiket, kupon promo, staf check-in, dan pencairan dana dari satu workspace.
                </Text>
                {error ? <InlineAlert tone="danger" message={error} /> : null}
                <AppInput
                  label="Nama Organisasi / Penyelenggara"
                  value={orgName}
                  onChangeText={(val) => {
                    setOrgName(val);
                    if (!slugTouched) setSlug(slugifyText(val));
                  }}
                  placeholder="Contoh: Komunitas Musik Nusantara"
                  required
                  error={fieldErrors.organizationName}
                />
                <AppInput
                  label="Slug Profil Publik"
                  value={slug}
                  onChangeText={(val) => {
                    setSlugTouched(true);
                    setSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                  }}
                  placeholder="komunitas-musik-nusantara"
                  autoCapitalize="none"
                  required
                  error={fieldErrors.slug}
                />
                <AppInput
                  label="Deskripsi Singkat (Opsional)"
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Jelaskan jenis acara yang Anda selenggarakan"
                  multiline
                  numberOfLines={3}
                  error={fieldErrors.description}
                />
                <AppButton
                  label="Kirim Pengajuan Penyelenggara"
                  loading={submitting}
                  onPress={() => void handleSubmit()}
                  fullWidth
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  pad: { padding: SPACING.base, maxWidth: LAYOUT.maxContentWidth, width: '100%', alignSelf: 'center' },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
});
