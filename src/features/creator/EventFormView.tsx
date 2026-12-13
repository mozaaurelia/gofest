import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { eventInputSchema } from '@gofest/shared';
import { ApiError, getErrorMessage, resolveAssetUrl } from '@/api/client';
import { creatorApi, publicApi, uploadApi } from '@/api/endpoints';
import type { CreatorEventItem } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { useToast } from '@/store/toast';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { slugifyText } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { InlineAlert } from '@/components/ui/ScreenState';

interface EventFormViewProps {
  mode: 'create' | 'edit';
  initialEvent?: CreatorEventItem;
}

function defaultIsoOffset(daysAhead: number, hour: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(hour).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:00:00+07:00`;
}

export function EventFormView({ mode, initialEvent }: EventFormViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const { showToast } = useToast();

  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: () => publicApi.getCategories(),
  });

  const [title, setTitle] = useState(initialEvent?.title ?? '');
  const [slug, setSlug] = useState(initialEvent?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [categoryId, setCategoryId] = useState(initialEvent?.categoryId ?? '');
  const [type, setType] = useState<'OFFLINE' | 'ONLINE'>(initialEvent?.type ?? 'OFFLINE');
  const [coverImageKey, setCoverImageKey] = useState<string | null>(
    initialEvent?.coverKey ?? initialEvent?.coverImageKey ?? null,
  );
  const [startsAt, setStartsAt] = useState(initialEvent?.startsAt ?? defaultIsoOffset(14, 18));
  const [endsAt, setEndsAt] = useState(initialEvent?.endsAt ?? defaultIsoOffset(14, 21));
  const [timezone, setTimezone] = useState(initialEvent?.timezone ?? 'Asia/Jakarta');
  const [venueName, setVenueName] = useState(initialEvent?.venueName ?? '');
  const [address, setAddress] = useState(initialEvent?.address ?? '');
  const [city, setCity] = useState(initialEvent?.city ?? 'Jakarta');
  const [onlineAccessUrl, setOnlineAccessUrl] = useState(initialEvent?.onlineAccessUrl ?? '');
  const [onlineAccessNote, setOnlineAccessNote] = useState(initialEvent?.onlineAccessNote ?? '');
  const [summary, setSummary] = useState(initialEvent?.summary ?? '');
  const [description, setDescription] = useState(initialEvent?.description ?? '');
  const [rules, setRules] = useState(initialEvent?.rules ?? '');
  const [refundPolicy, setRefundPolicy] = useState(initialEvent?.refundPolicy ?? '');

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const effectiveCategoryId = categoryId || categoriesQuery.data?.categories?.[0]?.id || '';

  const handleUploadPoster = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Izin galeri dibutuhkan untuk mengunggah poster event.');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [16, 9],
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
          name: asset.fileName || 'poster.jpg',
          type: asset.mimeType || 'image/jpeg',
        },
        'events',
      );
      setCoverImageKey(uploaded.key);
      showToast('Poster event berhasil diunggah.', 'success');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    const payload = {
      title: title.trim(),
      slug: slug.trim().toLowerCase(),
      categoryId: effectiveCategoryId,
      type,
      coverKey: coverImageKey || undefined,
      startsAt: startsAt.trim(),
      endsAt: endsAt.trim(),
      timezone: timezone.trim() || 'Asia/Jakarta',
      venueName: type === 'OFFLINE' ? venueName.trim() : undefined,
      address: type === 'OFFLINE' ? address.trim() : undefined,
      city: type === 'OFFLINE' ? city.trim() : undefined,
      onlineAccessUrl: type === 'ONLINE' ? onlineAccessUrl.trim() || undefined : undefined,
      onlineAccessNote: type === 'ONLINE' ? onlineAccessNote.trim() || undefined : undefined,
      summary: summary.trim() || undefined,
      description: description.trim() || undefined,
      rules: rules.trim() || undefined,
      refundPolicy: refundPolicy.trim() || undefined,
    };

    const parsed = eventInputSchema.safeParse(payload);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!next[key]) next[key] = issue.message;
      }
      setFieldErrors(next);
      setError(parsed.error.issues[0]?.message ?? 'Periksa kembali data acara.');
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      if (mode === 'create') {
        const { event } = await creatorApi.createEvent(parsed.data);
        await queryClient.invalidateQueries({ queryKey: ['creator'] });
        showToast('Draft event berhasil dibuat.', 'success');
        router.replace({ pathname: '/creator/events/[id]', params: { id: event.id } });
      } else if (initialEvent) {
        await creatorApi.updateEvent(initialEvent.id, parsed.data);
        await queryClient.invalidateQueries({ queryKey: ['creator'] });
        showToast('Perubahan event disimpan.', 'success');
        router.back();
      }
    } catch (err) {
      if (err instanceof ApiError) setFieldErrors(err.fieldErrors);
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const categories = categoriesQuery.data?.categories ?? [];
  const coverUrl = resolveAssetUrl(coverImageKey);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={mode === 'create' ? 'Buat Event Baru' : 'Edit Event'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.maxWrap}>
            {mode === 'edit' && initialEvent?.status === 'PUBLISHED' ? (
              <InlineAlert
                tone="warning"
                message="Mengubah informasi inti pada event yang sudah Tayang akan mengembalikan status ke Menunggu Review."
              />
            ) : null}

            {error ? <InlineAlert tone="danger" message={error} /> : null}

            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {coverUrl ? (
                <Image source={{ uri: coverUrl }} contentFit="cover" style={styles.posterPreview} />
              ) : null}
              <AppButton
                label={coverImageKey ? 'Ganti Poster Event' : 'Unggah Poster Event (16:9)'}
                variant="outline"
                size="sm"
                loading={uploading}
                onPress={() => void handleUploadPoster()}
              />

              <AppInput
                label="Judul Event"
                value={title}
                onChangeText={(val) => {
                  setTitle(val);
                  if (!slugTouched) setSlug(slugifyText(val));
                }}
                required
                error={fieldErrors.title}
              />
              <AppInput
                label="Slug URL Event"
                value={slug}
                onChangeText={(val) => {
                  setSlugTouched(true);
                  setSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                }}
                autoCapitalize="none"
                required
                error={fieldErrors.slug}
              />

              <View style={styles.fieldGroup}>
                <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>Kategori *</Text>
                <View style={styles.chipRow}>
                  {categories.map((cat) => {
                    const active = effectiveCategoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => setCategoryId(cat.id)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.brandPrimary : colors.surfaceSubtle,
                            borderColor: active ? colors.brandPrimary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.captionMedium,
                            { color: active ? colors.brandForeground : colors.textPrimary },
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {fieldErrors.categoryId ? (
                  <Text style={[TYPOGRAPHY.caption, { color: colors.danger }]}>
                    {fieldErrors.categoryId}
                  </Text>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>Format Acara *</Text>
                <View style={styles.chipRow}>
                  {(['OFFLINE', 'ONLINE'] as const).map((item) => {
                    const active = type === item;
                    return (
                      <Pressable
                        key={item}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => setType(item)}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: active ? colors.brandPrimary : colors.surfaceSubtle,
                            borderColor: active ? colors.brandPrimary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            TYPOGRAPHY.captionMedium,
                            { color: active ? colors.brandForeground : colors.textPrimary },
                          ]}
                        >
                          {item === 'OFFLINE' ? 'Offline (Venue)' : 'Online (Daring)'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <AppInput
                label="Waktu Mulai (ISO 8601 + Offset)"
                value={startsAt}
                onChangeText={setStartsAt}
                placeholder="2026-12-20T18:00:00+07:00"
                required
                error={fieldErrors.startsAt}
              />
              <AppInput
                label="Waktu Selesai (ISO 8601 + Offset)"
                value={endsAt}
                onChangeText={setEndsAt}
                placeholder="2026-12-20T21:00:00+07:00"
                required
                error={fieldErrors.endsAt}
              />
              <AppInput
                label="Zona Waktu"
                value={timezone}
                onChangeText={setTimezone}
                placeholder="Asia/Jakarta"
              />

              {type === 'OFFLINE' ? (
                <>
                  <AppInput label="Nama Venue" value={venueName} onChangeText={setVenueName} required error={fieldErrors.venueName} />
                  <AppInput label="Kota" value={city} onChangeText={setCity} required error={fieldErrors.city} />
                  <AppInput label="Alamat Lengkap" value={address} onChangeText={setAddress} multiline numberOfLines={2} error={fieldErrors.address} />
                </>
              ) : (
                <>
                  <AppInput label="URL Akses Online (Opsional)" value={onlineAccessUrl} onChangeText={setOnlineAccessUrl} autoCapitalize="none" error={fieldErrors.onlineAccessUrl} />
                  <AppInput label="Catatan Akses Online" value={onlineAccessNote} onChangeText={setOnlineAccessNote} multiline numberOfLines={2} />
                </>
              )}

              <AppInput label="Ringkasan Singkat" value={summary} onChangeText={setSummary} multiline numberOfLines={2} />
              <AppInput label="Deskripsi Acara" value={description} onChangeText={setDescription} multiline numberOfLines={4} />
              <AppInput label="Syarat & Ketentuan Acara" value={rules} onChangeText={setRules} multiline numberOfLines={3} />
              <AppInput label="Kebijakan Pengembalian Dana" value={refundPolicy} onChangeText={setRefundPolicy} multiline numberOfLines={2} />

              <AppButton
                label={mode === 'create' ? 'Simpan sebagai Draft' : 'Simpan Perubahan Event'}
                loading={saving}
                onPress={() => void handleSubmit()}
                fullWidth
              />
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
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  posterPreview: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: RADIUS.control,
  },
  fieldGroup: { gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  chip: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
