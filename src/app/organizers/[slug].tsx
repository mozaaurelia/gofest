import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { CalendarDays, ExternalLink, MapPin } from 'lucide-react-native';
import { publicApi } from '@/api/endpoints';
import { resolveAssetUrl } from '@/api/client';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { EventCard } from '@/components/ui/EventCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function OrganizerPublicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [period, setPeriod] = useState<'active' | 'past'>('active');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['public', 'organizer', slug, period, page],
    queryFn: () => publicApi.getOrganizer(slug!, { period, page, limit: 12 }),
    enabled: Boolean(slug),
  });

  const organizer = query.data?.organizer;
  const bannerUrl = resolveAssetUrl(organizer?.bannerKey || organizer?.fallbackBannerKey);
  const logoUrl = resolveAssetUrl(organizer?.logoKey);

  const joinedLabel = organizer?.createdAt
    ? new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(
        new Date(organizer.createdAt),
      )
    : '';

  const openExternal = (url?: string | null) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={organizer?.organizationName ?? 'Profil Penyelenggara'} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.maxWrap}>
          {query.isLoading ? (
            <ListSkeleton count={2} />
          ) : query.isError || !organizer ? (
            <ErrorState
              error={query.error}
              title="Penyelenggara tidak ditemukan"
              onRetry={() => void query.refetch()}
            />
          ) : (
            <>
              <View style={[styles.profileCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={[styles.bannerBox, { backgroundColor: colors.brandSoft }]}>
                  {bannerUrl ? (
                    <Image source={{ uri: bannerUrl }} contentFit="cover" style={styles.bannerImg} />
                  ) : null}
                </View>

                <View style={styles.profileBody}>
                  <View style={styles.identityRow}>
                    {logoUrl ? (
                      <Image
                        source={{ uri: logoUrl }}
                        contentFit="contain"
                        style={[styles.logo, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
                      />
                    ) : (
                      <View style={[styles.logoFallback, { backgroundColor: colors.brandSoft }]}>
                        <Text style={[TYPOGRAPHY.h2, { color: colors.brandPrimary }]}>
                          {organizer.organizationName.slice(0, 1).toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <View style={styles.identityText}>
                      <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                        {organizer.organizationName}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {organizer.eventCounts.total} acara publik
                        {joinedLabel ? ` • Bergabung ${joinedLabel}` : ''}
                      </Text>
                    </View>
                  </View>

                  {organizer.location ? (
                    <View style={styles.metaLine}>
                      <MapPin size={15} color={colors.textSecondary} strokeWidth={1.85} />
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {organizer.location}
                      </Text>
                    </View>
                  ) : null}

                  {organizer.websiteUrl || organizer.instagramUrl ? (
                    <View style={styles.linksRow}>
                      {organizer.websiteUrl ? (
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => openExternal(organizer.websiteUrl)}
                          style={[styles.linkChip, { borderColor: colors.border }]}
                        >
                          <ExternalLink size={14} color={colors.brandPrimary} strokeWidth={1.9} />
                          <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                            Website
                          </Text>
                        </Pressable>
                      ) : null}
                      {organizer.instagramUrl ? (
                        <Pressable
                          accessibilityRole="link"
                          onPress={() => openExternal(organizer.instagramUrl)}
                          style={[styles.linkChip, { borderColor: colors.border }]}
                        >
                          <ExternalLink size={14} color={colors.brandPrimary} strokeWidth={1.9} />
                          <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                            Instagram
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>

              <View style={[styles.segmentBar, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}>
                {(
                  [
                    ['active', `Event Aktif (${organizer.eventCounts.active})`],
                    ['past', `Event Lalu (${organizer.eventCounts.past})`],
                  ] as const
                ).map(([key, label]) => {
                  const active = period === key;
                  return (
                    <Pressable
                      key={key}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        setPeriod(key);
                        setPage(1);
                      }}
                      style={[
                        styles.segmentBtn,
                        active ? { backgroundColor: colors.surface } : undefined,
                      ]}
                    >
                      <Text
                        style={[
                          TYPOGRAPHY.label,
                          { color: active ? colors.brandPrimary : colors.textSecondary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {organizer.events.length === 0 ? (
                <EmptyState
                  title={period === 'active' ? 'Belum ada acara aktif' : 'Belum ada acara terdahulu'}
                  description="Daftar acara publik dari penyelenggara ini akan tampil di sini."
                />
              ) : (
                <View style={styles.eventList}>
                  {organizer.events.map((item) => (
                    <EventCard
                      key={item.id}
                      event={item}
                      onPress={() =>
                        router.push({ pathname: '/events/[slug]', params: { slug: item.slug } })
                      }
                    />
                  ))}
                </View>
              )}

              {organizer.eventsPagination.totalPages > 1 ? (
                <View style={styles.pager}>
                  <AppButton
                    label="Sebelumnya"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}
                  />
                  <View style={styles.pageLabel}>
                    <CalendarDays size={14} color={colors.textSecondary} strokeWidth={1.9} />
                    <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                      {page} / {organizer.eventsPagination.totalPages}
                    </Text>
                  </View>
                  <AppButton
                    label="Berikutnya"
                    variant="outline"
                    size="sm"
                    disabled={page >= organizer.eventsPagination.totalPages}
                    onPress={() => setPage((p) => p + 1)}
                  />
                </View>
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.base, paddingBottom: SPACING.xxl },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.base,
  },
  profileCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bannerBox: {
    width: '100%',
    aspectRatio: 7 / 2,
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  profileBody: {
    padding: SPACING.base,
    gap: SPACING.sm,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  logo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
  },
  logoFallback: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  linksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginTop: 4,
  },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.md,
    minHeight: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  eventList: {
    gap: SPACING.base,
  },
  pager: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
