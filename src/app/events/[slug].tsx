import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Globe,
  MapPin,
  Share2,
} from 'lucide-react-native';
import { publicApi } from '@/api/endpoints';
import { API_ORIGIN, resolveAssetUrl } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatEventDateTime, formatIdr } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorState, InlineAlert, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

type DetailTab = 'description' | 'terms' | 'location';

export default function EventDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const { isAuthenticated, isStaffOnly, setIntendedPath } = useAuth();
  const [activeTab, setActiveTab] = useState<DetailTab>('description');
  const [mountTime] = useState(() => Date.now());

  const eventQuery = useQuery({
    queryKey: ['public', 'event', slug],
    queryFn: ({ signal }) => publicApi.getEvent(slug!, signal),
    enabled: Boolean(slug),
  });

  const event = eventQuery.data?.event;

  const availabilityState = useMemo(() => {
    if (!event) return { bookable: false, ctaLabel: t.eventDetail.bookTickets, reason: '' };
    if (event.status === 'CANCELLED') {
      return {
        bookable: false,
        ctaLabel: t.eventDetail.cancelledCta,
        reason: 'Penyelenggara telah membatalkan acara ini.',
      };
    }
    const ended = event.status === 'COMPLETED' || new Date(event.endsAt).getTime() <= mountTime;
    if (ended) {
      return {
        bookable: false,
        ctaLabel: t.eventDetail.endedCta,
        reason: 'Jadwal acara sudah berakhir.',
      };
    }
    const activeTypes = (event.ticketTypes ?? []).filter((tt) => tt.isActive);
    const hasSellable = activeTypes.some(
      (tt) => tt.isOnSale !== false && (tt.available ?? 0) >= tt.minPerOrder,
    );
    if (event.isSoldOut || (activeTypes.length > 0 && activeTypes.every((tt) => (tt.available ?? 0) <= 0))) {
      return {
        bookable: false,
        ctaLabel: t.eventDetail.soldOutCta,
        reason: 'Seluruh kuota tiket untuk acara ini telah terjual.',
      };
    }
    if (!hasSellable) {
      return {
        bookable: false,
        ctaLabel: t.eventDetail.notOnSaleCta,
        reason: 'Periode penjualan tiket belum dibuka atau telah ditutup.',
      };
    }
    return { bookable: true, ctaLabel: t.eventDetail.bookTickets, reason: '' };
  }, [event, mountTime, t]);

  const handleShare = async () => {
    if (!event) return;
    const shareUrl = `${API_ORIGIN}/events/${event.slug}`;
    try {
      await Share.share({
        title: event.title,
        message: `${event.title} di Gofest: ${shareUrl}`,
        url: shareUrl,
      });
    } catch {
      // Ignore user share cancellation.
    }
  };

  if (eventQuery.isLoading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
        <View style={styles.maxWrap}>
          <ListSkeleton count={2} />
        </View>
      </View>
    );
  }

  if (eventQuery.isError || !event) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + 16 }]}>
        <View style={styles.maxWrap}>
          <ErrorState
            error={eventQuery.error}
            title="Acara tidak ditemukan"
            onRetry={() => void eventQuery.refetch()}
          />
          <AppButton label="Kembali ke Beranda" variant="outline" onPress={() => router.replace('/(tabs)')} />
        </View>
      </View>
    );
  }

  const posterUrl = resolveAssetUrl(event.coverKey ?? event.coverImageKey);
  const orgLogoUrl = resolveAssetUrl(event.organizer?.logoKey);
  const priceText =
    event.priceFrom != null ? formatIdr(event.priceFrom, t.common.free) : t.common.free;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, SPACING.base) + 104,
        }}
      >
        <View style={styles.posterContainer}>
          {posterUrl ? (
            <Image
              source={{ uri: posterUrl }}
              contentFit="cover"
              priority="high"
              accessibilityLabel={`Poster ${event.title}`}
              style={styles.poster}
            />
          ) : (
            <LinearGradient
              colors={['#0F1D40', '#163578', '#0B63F6']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.poster, styles.posterFallback]}
            >
              <View style={styles.heroRing} />
              {event.category?.name ? (
                <Text style={styles.heroFallbackKicker}>
                  {event.category.name.toUpperCase()}
                </Text>
              ) : null}
              <Text style={styles.heroFallbackTitle} numberOfLines={3}>
                {event.title}
              </Text>
            </LinearGradient>
          )}
          <LinearGradient
            colors={['rgba(10, 18, 36, 0.36)', 'transparent', 'rgba(10, 18, 36, 0.42)']}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />

          <View style={[styles.topOverlay, { top: Math.max(insets.top, SPACING.sm) + 8 }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.common.back}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
              style={({ pressed }) => [
                styles.overlayCircle,
                { opacity: pressed ? 0.8 : 1 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <ArrowLeft size={20} color="#142146" strokeWidth={2.2} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.common.share}
              onPress={() => void handleShare()}
              style={({ pressed }) => [
                styles.overlayCircle,
                { opacity: pressed ? 0.8 : 1 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Share2 size={19} color="#142146" strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.bodySheet,
            { backgroundColor: colors.background },
          ]}
        >
        <View style={styles.bodyWrap}>
          <View style={styles.headerSection}>
            <View style={styles.badgeRow}>
              {event.category?.name ? <StatusBadge label={event.category.name} tone="brand" /> : null}
              <StatusBadge
                label={event.type === 'ONLINE' ? t.common.online : t.common.offline}
                tone="neutral"
              />
              {event.status === 'CANCELLED' ? (
                <StatusBadge label={t.common.cancelled} tone="danger" />
              ) : null}
            </View>

            <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]} accessibilityRole="header">
              {event.title}
            </Text>

            {event.summary ? (
              <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                {event.summary}
              </Text>
            ) : null}
          </View>

          {!availabilityState.bookable && availabilityState.reason ? (
            <InlineAlert tone="warning" title={availabilityState.ctaLabel} message={availabilityState.reason} />
          ) : null}

          <View style={[styles.infoGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.infoRow}>
              <View style={[styles.infoIcon, { backgroundColor: colors.brandSoft }]}>
                <CalendarDays size={18} color={colors.brandPrimary} strokeWidth={1.9} />
              </View>
              <View style={styles.infoTextCol}>
                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                  {t.eventDetail.scheduleLabel}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                  {formatEventDateTime(event.startsAt, event.timezone, locale)}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Sampai {formatEventDateTime(event.endsAt, event.timezone, locale)}
                </Text>
              </View>
            </View>

            <View style={[styles.hairline, { backgroundColor: colors.border }]} />

            <View style={styles.infoRow}>
              <View style={[styles.infoIcon, { backgroundColor: colors.brandSoft }]}>
                {event.type === 'ONLINE' ? (
                  <Globe size={18} color={colors.brandPrimary} strokeWidth={1.9} />
                ) : (
                  <MapPin size={18} color={colors.brandPrimary} strokeWidth={1.9} />
                )}
              </View>
              <View style={styles.infoTextCol}>
                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                  {t.eventDetail.locationLabel}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                  {event.type === 'ONLINE'
                    ? 'Acara Online'
                    : event.venueName || event.city || 'Lokasi menyusul'}
                </Text>
                {event.type === 'OFFLINE' && (event.address || event.city) ? (
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {[event.address, event.city].filter(Boolean).join(', ')}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>

          {event.organizer ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Lihat profil penyelenggara ${event.organizer.organizationName}`}
              onPress={() =>
                router.push({
                  pathname: '/organizers/[slug]',
                  params: { slug: event.organizer!.slug },
                })
              }
              style={({ pressed }) => [
                styles.organizerCard,
                {
                  backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                  borderColor: colors.border,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              {orgLogoUrl ? (
                <Image
                  source={{ uri: orgLogoUrl }}
                  contentFit="contain"
                  style={[styles.orgLogo, { backgroundColor: colors.surfaceSubtle }]}
                />
              ) : (
                <View style={[styles.orgLogoFallback, { backgroundColor: colors.brandSoft }]}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.brandPrimary }]}>
                    {event.organizer.organizationName.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.infoTextCol}>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  {t.eventDetail.organizerLabel}
                </Text>
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                  {event.organizer.organizationName}
                </Text>
              </View>
              <ChevronRight size={20} color={colors.textSecondary} strokeWidth={1.9} />
            </Pressable>
          ) : null}

          <View style={styles.tabsSection}>
            <View
              style={[
                styles.tabBar,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.border,
                },
              ]}
            >
              {(
                [
                  ['description', t.eventDetail.tabDescription],
                  ['terms', t.eventDetail.tabTerms],
                  ['location', t.eventDetail.tabLocation],
                ] as const
              ).map(([key, label]) => {
                const active = activeTab === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setActiveTab(key)}
                    style={[
                      styles.tabItem,
                      active
                        ? { backgroundColor: colors.navActiveBg }
                        : undefined,
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.captionMedium,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View
              style={[
                styles.tabBody,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.06)',
                },
              ]}
            >
              {activeTab === 'description' ? (
                <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                  {event.description?.trim() || t.eventDetail.noDescription}
                </Text>
              ) : activeTab === 'terms' ? (
                <View style={styles.termsStack}>
                  <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                    {event.rules?.trim() || t.eventDetail.noTerms}
                  </Text>
                  {event.refundPolicy ? (
                    <View
                      style={[
                        styles.refundBox,
                        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                      ]}
                    >
                      <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                        {t.eventDetail.refundPolicyLabel}
                      </Text>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        {event.refundPolicy}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : (
                <View style={styles.termsStack}>
                  {event.type === 'ONLINE' ? (
                    <Text style={[TYPOGRAPHY.body, { color: colors.textPrimary }]}>
                      {t.eventDetail.onlineEventNote}
                    </Text>
                  ) : (
                    <>
                      <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                        {event.venueName || event.city || 'Venue'}
                      </Text>
                      {event.address ? (
                        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                          {event.address}
                        </Text>
                      ) : null}
                      {event.city ? (
                        <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                          {event.city}
                        </Text>
                      ) : null}
                    </>
                  )}
                </View>
              )}
            </View>
          </View>
        </View>
        </View>
      </ScrollView>

      <View
        style={[
          styles.stickyBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, SPACING.md),
          },
        ]}
      >
        <View style={styles.stickyInner}>
          <View style={styles.priceCol}>
            <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
              {event.priceFrom === 0 ? 'Tiket Masuk' : t.common.startsFrom}
            </Text>
            <Text
              style={[
                TYPOGRAPHY.h2,
                { color: colors.textPrimary, fontVariant: ['tabular-nums'] },
              ]}
            >
              {priceText}
            </Text>
          </View>
          <AppButton
            label={availabilityState.ctaLabel}
            disabled={!availabilityState.bookable}
            onPress={() => {
              if (isStaffOnly) {
                router.replace('/staff');
                return;
              }
              if (!isAuthenticated) {
                setIntendedPath(`/checkout/${event.slug}`);
                router.push('/auth/login');
                return;
              }
              router.push({ pathname: '/checkout/[slug]', params: { slug: event.slug } });
            }}
            style={styles.ctaButton}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    padding: SPACING.base,
    gap: SPACING.base,
  },
  posterContainer: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    height: 300,
    position: 'relative',
    overflow: 'hidden',
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  posterFallback: {
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    paddingHorizontal: SPACING.xl,
    paddingBottom: 48,
    gap: 8,
  },
  heroRing: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    top: -60,
    right: -50,
  },
  heroFallbackKicker: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  heroFallbackTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 25,
    lineHeight: 31,
    letterSpacing: -0.6,
    color: '#FFFFFF',
  },
  topOverlay: {
    position: 'absolute',
    left: SPACING.base,
    right: SPACING.base,
    flexDirection: 'row',
    justifyContent: 'space-between',
    zIndex: 4,
  },
  overlayCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F1D40',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 6,
  },
  bodySheet: {
    marginTop: -26,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 10,
    zIndex: 2,
  },
  bodyWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    padding: SPACING.base,
    gap: SPACING.base,
  },
  headerSection: {
    gap: SPACING.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  infoGroup: {
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.base,
    gap: SPACING.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextCol: {
    flex: 1,
    gap: 2,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
  },
  organizerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.md,
    borderRadius: 22,
    borderWidth: 1,
    minHeight: 68,
  },
  orgLogo: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  orgLogoFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsSection: {
    gap: SPACING.md,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 999,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: SPACING.sm,
    borderRadius: 999,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBody: {
    borderRadius: 22,
    borderWidth: 1,
    padding: SPACING.base,
  },
  termsStack: {
    gap: SPACING.md,
  },
  refundBox: {
    padding: SPACING.md,
    borderRadius: 16,
    borderWidth: 1,
    gap: SPACING.xs,
  },
  stickyBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: SPACING.md,
    paddingHorizontal: SPACING.lg,
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 10,
  },
  stickyInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.base,
  },
  priceCol: {
    gap: 2,
  },
  ctaButton: {
    minWidth: 164,
  },
});
