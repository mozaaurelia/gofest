import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { getErrorMessage, resolveAssetUrl } from '@/api/client';
import { creatorApi, uploadApi } from '@/api/endpoints';
import type { OrganizerProfileDetail } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';

function OrganizerSettingsForm({
  org,
  onSaved,
}: {
  org: OrganizerProfileDetail;
  onSaved: () => Promise<unknown>;
}) {
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const [organizationName, setOrganizationName] = useState(org.organizationName);
  const [slug, setSlug] = useState(org.slug);
  const [description, setDescription] = useState(org.description ?? '');
  const [location, setLocation] = useState(org.location ?? '');
  const [contactEmail, setContactEmail] = useState(org.contactEmail ?? '');
  const [contactPhone, setContactPhone] = useState(org.contactPhone ?? '');
  const [websiteUrl, setWebsiteUrl] = useState(org.websiteUrl ?? '');
  const [instagramUrl, setInstagramUrl] = useState(org.instagramUrl ?? '');
  const [logoKey, setLogoKey] = useState<string | null>(org.logoKey);
  const [bannerKey, setBannerKey] = useState<string | null>(org.bannerKey);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pickAsset = async (target: 'logo' | 'banner') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Izin galeri dibutuhkan untuk mengunggah gambar.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: target === 'logo' ? [1, 1] : [7, 2],
      quality: 0.85,
    });
    if (picked.canceled || !picked.assets[0]) return;
    const asset = picked.assets[0];
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadApi.uploadImage(
        {
          uri: asset.uri,
          name: asset.fileName || `${target}.jpg`,
          type: asset.mimeType || 'image/jpeg',
        },
        'organizers',
      );
      if (target === 'logo') setLogoKey(uploaded.key);
      else setBannerKey(uploaded.key);
      showToast('Gambar berhasil diunggah. Tekan Simpan Pengaturan.', 'info');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await creatorApi.updateOrganizerProfile({
        organizationName: organizationName.trim(),
        slug: slug.trim().toLowerCase(),
        description: description.trim() || null,
        location: location.trim() || null,
        contactEmail: contactEmail.trim() || null,
        contactPhone: contactPhone.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        instagramUrl: instagramUrl.trim() || null,
        logoKey,
        bannerKey,
      });
      await onSaved();
      showToast('Profil organisasi diperbarui.', 'success');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {error ? <InlineAlert tone="danger" message={error} /> : null}

      <View style={styles.mediaRow}>
        {resolveAssetUrl(logoKey) ? (
          <Image
            source={{ uri: resolveAssetUrl(logoKey)! }}
            contentFit="contain"
            style={[styles.logoPreview, { borderColor: colors.border }]}
          />
        ) : null}
        <View style={styles.flex}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
            Aset Brand Organisasi
          </Text>
          <View style={styles.btnRow}>
            <AppButton
              label="Unggah Logo"
              variant="outline"
              size="sm"
              loading={uploading}
              onPress={() => void pickAsset('logo')}
            />
            <AppButton
              label="Unggah Banner"
              variant="outline"
              size="sm"
              loading={uploading}
              onPress={() => void pickAsset('banner')}
            />
          </View>
        </View>
      </View>

      <AppInput label="Nama Organisasi" value={organizationName} onChangeText={setOrganizationName} required />
      <AppInput label="Slug Publik" value={slug} onChangeText={setSlug} autoCapitalize="none" required />
      <AppInput label="Lokasi / Kota" value={location} onChangeText={setLocation} />
      <AppInput label="Deskripsi" value={description} onChangeText={setDescription} multiline numberOfLines={3} />
      <AppInput label="Email Kontak" value={contactEmail} onChangeText={setContactEmail} keyboardType="email-address" autoCapitalize="none" />
      <AppInput label="Telepon Kontak" value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" />
      <AppInput label="Website (https://...)" value={websiteUrl} onChangeText={setWebsiteUrl} autoCapitalize="none" />
      <AppInput label="Instagram (https://...)" value={instagramUrl} onChangeText={setInstagramUrl} autoCapitalize="none" />

      <AppButton
        label="Simpan Pengaturan"
        loading={saving}
        onPress={() => void handleSave()}
        fullWidth
      />
    </View>
  );
}

export default function CreatorSettingsScreen() {
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ['creator', 'organizer-profile'],
    queryFn: () => creatorApi.getOrganizerProfile(),
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Pengaturan Organisasi" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            {query.isLoading ? (
              <ListSkeleton count={2} />
            ) : query.isError || !query.data?.organizer ? (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <OrganizerSettingsForm
                key={query.data.organizer.id}
                org={query.data.organizer}
                onSaved={() => query.refetch()}
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center' },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  mediaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  logoPreview: { width: 56, height: 56, borderRadius: 28, borderWidth: 1 },
  btnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginTop: 6 },
});
