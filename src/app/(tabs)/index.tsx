import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import {
  CalendarPlus,
  ChevronRight,
  MapPin,
  Megaphone,
  Ticket as TicketIcon,
} from 'lucide-react-native';
import { EVENT_CITIES } from '@gofest/shared';
import { accountApi, publicApi } from '@/api/endpoints';
import { resolveAssetUrl } from '@/api/client';
import type { CmsCityItem, EventSummaryItem } from '@/api/types';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppMenuModal } from '@/components/ui/AppMenuModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { EventCard } from '@/components/ui/EventCard';
import { PosterArtwork, getPosterTheme } from '@/components/ui/PosterArtwork';
import { EmptyState, ErrorState, InlineAlert } from '@/components/ui/ScreenState';

function formatCountdown(startsAt: string, endsAt: string, nowMs: number, locale: 'id' | 'en') {
  const startMs = new Date(startsAt).getTime();
  const endMs = new Date(endsAt).getTime();
  if (!Number.isFinite(startMs)) {
    return { status: 'unknown' as const, value: '' };
  }
  if (Number.isFinite(endMs) && nowMs >= endMs) {
    return { status: 'ended' as const, value: '' };
  }
  if (nowMs >= startMs) {
    return { status: 'ongoing' as const, value: '' };
  }
  const diffMinutes = Math.max(1, Math.floor((startMs - nowMs) / 60_000));
  const days = Math.floor(diffMinutes / (60 * 24));
  const hours = Math.floor((diffMinutes % (60 * 24)) / 60);
  const mins = diffMinutes % 60;
  const dUnit = locale === 'id' ? 'h' : 'd';
  const hUnit = locale === 'id' ? 'j' : 'h';
  const mUnit = 'm';
  return {
    status: 'upcoming' as const,
    value: `${days}${dUnit} : ${String(hours).padStart(2, '0')}${hUnit} : ${String(mins).padStart(2, '0')}${mUnit}`,
  };
}

function HamburgerIcon({ color }: { color: string }) {
  return (
    <View style={styles.hamburgerLines}>
      <View style={[styles.hamburgerBar, { width: 17, backgroundColor: color }]} />
      <View style={[styles.hamburgerBar, { width: 23, backgroundColor: color }]} />
      <View style={[styles.hamburgerBar, { width: 13, backgroundColor: color }]} />
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const { isAuthenticated } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [scrollX] = useState(() => new Animated.Value(0));
  const carouselRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const cmsQuery = useQuery({
    queryKey: ['public', 'cms-site'],
    queryFn: () => publicApi.getCmsSite(),
    staleTime: 60_000,
  });

  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: () => publicApi.getCategories(),
    staleTime: 120_000,
  });

  const eventsQuery = useQuery({
    queryKey: ['public', 'events', 'home'],
    queryFn: ({ signal }) => publicApi.listEvents({ limit: 12, sort: 'starts_soon' }, signal),
  });

  const recommendationsQuery = useQuery({
    queryKey: ['account', 'recommendations'],
    queryFn: () => accountApi.getRecommendations(),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });

  const isLoading = eventsQuery.isLoading && !eventsQuery.data;
  const isRefreshing = eventsQuery.isRefetching || cmsQuery.isRefetching;

  const handleRefresh = useCallback(() => {
    void Promise.all([
      cmsQuery.refetch(),
      categoriesQuery.refetch(),
      eventsQuery.refetch(),
      isAuthenticated ? recommendationsQuery.refetch() : Promise.resolve(),
    ]);
  }, [cmsQuery, categoriesQuery, eventsQuery, recommendationsQuery, isAuthenticated]);

  const upcomingEvents = useMemo(() => eventsQuery.data?.data ?? [], [eventsQuery.data]);
  const categories = useMemo(
    () => categoriesQuery.data?.categories ?? [],
    [categoriesQuery.data],
  );
  const cmsSite = cmsQuery.data;

  const publishedSections = useMemo(
    () =>
      (cmsSite?.sections ?? []).filter(
        (section) =>
          section.visible && section.kind === 'events' && (section.events?.length ?? 0) > 0,
      ),
    [cmsSite?.sections],
  );

  const spotlightEvents = useMemo<EventSummaryItem[]>(() => {
    const map = new Map<string, EventSummaryItem>();
    for (const section of publishedSections) {
      for (const item of section.events ?? []) {
        if (!map.has(item.id)) map.set(item.id, item);
      }
    }
    for (const item of upcomingEvents) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values()).slice(0, 8);
  }, [publishedSections, upcomingEvents]);

  const cities = useMemo<CmsCityItem[]>(() => {
    const fromCms = (cmsSite?.cities ?? []).filter((c) => c.visible !== false);
    if (fromCms.length > 0) return fromCms;
    return EVENT_CITIES.map((city) => ({
      name: city.name,
      slug: city.slug,
      builtInIllustration: city.slug,
    }));
  }, [cmsSite?.cities]);

  const safeActiveIndex =
    spotlightEvents.length > 0 ? Math.min(activeIndex, spotlightEvents.length - 1) : 0;
  const activeEvent = spotlightEvents[safeActiveIndex] ?? null;
  const activeTheme = getPosterTheme(safeActiveIndex);
  const activeCoverUrl = resolveAssetUrl(activeEvent?.coverKey ?? activeEvent?.coverImageKey);

  // Responsive carousel sizing
  const viewportWidth = Math.max(320, windowWidth);
  const stageWidth = Math.min(viewportWidth, 520);
  const cardWidth = Math.round(Math.min(Math.max(stageWidth * 0.62, 212), 252));
  const cardHeight = Math.round(cardWidth * 1.32);
  const cardSpacing = 22;
  const snapInterval = cardWidth + cardSpacing;
  const sidePadding = Math.max(24, Math.round((viewportWidth - cardWidth) / 2));

  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = event.nativeEvent.contentOffset.x;
      const nextIndex = Math.round(x / snapInterval);
      const clamped = Math.max(0, Math.min(spotlightEvents.length - 1, nextIndex));
      setActiveIndex(clamped);
    },
    [snapInterval, spotlightEvents.length],
  );

  const scrollToSlide = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(spotlightEvents.length - 1, index));
      setActiveIndex(clamped);
      carouselRef.current?.scrollTo({
        x: clamped * snapInterval,
        animated: true,
      });
    },
    [snapInterval, spotlightEvents.length],
  );

  const openEvent = useCallback(
    (slug: string) => {
      router.push({ pathname: '/events/[slug]', params: { slug } });
    },
    [router],
  );

  const openOrganizer = useCallback(
    (slug: string) => {
      router.push({ pathname: '/organizers/[slug]', params: { slug } });
    },
    [router],
  );

  const countdown = activeEvent
    ? formatCountdown(activeEvent.startsAt, activeEvent.endsAt, nowMs, locale)
    : null;

  const backdropColors =
    resolvedScheme === 'dark' ? activeTheme.backdropDark : activeTheme.backdropLight;
  const topIconColor = resolvedScheme === 'dark' ? '#F8FAFC' : '#142146';
  const titleColor = resolvedScheme === 'dark' ? '#F8FAFC' : '#111827';

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppMenuModal visible={menuOpen} onClose={() => setMenuOpen(false)} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: Math.max(insets.bottom, 16) + LAYOUT.floatingTabBarClearance + 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.brandPrimary}
          />
        }
      >
        {/* TOP SPOTLIGHT STAGE (inspired by IMG_6963 & IMG_6964) */}
        <View style={styles.heroStage}>
          {/* Dynamic atmospheric backdrop */}
          <LinearGradient colors={backdropColors} style={StyleSheet.absoluteFill} />
          {activeCoverUrl ? (
            <>
              <Image
                source={{ uri: activeCoverUrl }}
                style={[StyleSheet.absoluteFill, { opacity: resolvedScheme === 'dark' ? 0.38 : 0.42 }]}
                contentFit="cover"
                blurRadius={34}
              />
              <LinearGradient
                colors={
                  resolvedScheme === 'dark'
                    ? ['rgba(12, 17, 28, 0.56)', 'rgba(14, 19, 29, 0.72)', '#0E131D']
                    : ['rgba(90, 96, 108, 0.46)', 'rgba(180, 185, 194, 0.62)', '#DCE0E7']
                }
                style={StyleSheet.absoluteFill}
              />
            </>
          ) : null}

          {/* Minimal Top Bar: 3-line Menu | GOFEST Wordmark | Ticket Shortcut */}
          <View
            style={[
              styles.topBar,
              {
                paddingTop: Math.max(insets.top, 12) + 8,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.menu.openLabel}
              testID="home-menu-button"
              onPress={() => setMenuOpen(true)}
              style={({ pressed }) => [
                styles.topIconBtn,
                { opacity: pressed ? 0.7 : 1 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <HamburgerIcon color={topIconColor} />
            </Pressable>

            <View style={styles.wordmarkWrap}>
              <BrandLogo
                height={30}
                centered
                pillBackground={resolvedScheme === 'dark' || Boolean(activeCoverUrl)}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.menu.ticketsShortcutLabel}
              testID="home-tickets-button"
              onPress={() => router.push('/my-tickets')}
              style={({ pressed }) => [
                styles.topIconBtn,
                { opacity: pressed ? 0.7 : 1 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <TicketIcon size={25} color={topIconColor} strokeWidth={2.05} />
            </Pressable>
          </View>

          {cmsSite?.settings?.maintenance ? (
            <View style={styles.alertWrap}>
              <InlineAlert
                tone="warning"
                title={t.home.maintenanceTitle}
                message={
                  cmsSite.settings.maintenanceMessage ||
                  'Sebagian layanan sedang dalam pemeliharaan terjadwal.'
                }
              />
            </View>
          ) : null}

          {cmsSite?.settings?.announcement ? (
            <View style={styles.alertWrap}>
              <InlineAlert tone="info" message={cmsSite.settings.announcement} />
            </View>
          ) : null}

          {/* Main Poster Carousel / Loading / Error / Empty */}
          {isLoading ? (
            <View style={styles.skeletonStage}>
              <View
                style={[
                  styles.skeletonPoster,
                  {
                    width: cardWidth,
                    height: cardHeight,
                    backgroundColor:
                      resolvedScheme === 'dark'
                        ? 'rgba(255,255,255,0.09)'
                        : 'rgba(255,255,255,0.55)',
                  },
                ]}
              />
              <View
                style={[
                  styles.skeletonTitle,
                  {
                    backgroundColor:
                      resolvedScheme === 'dark'
                        ? 'rgba(255,255,255,0.1)'
                        : 'rgba(17,24,39,0.12)',
                  },
                ]}
              />
            </View>
          ) : eventsQuery.isError ? (
            <View style={styles.statePad}>
              <ErrorState error={eventsQuery.error} onRetry={handleRefresh} />
            </View>
          ) : spotlightEvents.length === 0 ? (
            <View style={styles.statePad}>
              <EmptyState
                title={t.home.noEventsTitle}
                description={t.home.noEventsDesc}
                actionLabel={t.explore.title}
                onAction={() => router.push('/(tabs)/explore')}
              />
            </View>
          ) : (
            <>
              {/* 3D Tilted Horizontal Poster Carousel */}
              <View style={styles.carouselWrap}>
                <Animated.ScrollView
                  ref={carouselRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={snapInterval}
                  snapToAlignment="start"
                  decelerationRate="fast"
                  scrollEventThrottle={16}
                  onMomentumScrollEnd={handleScrollEnd}
                  onScrollEndDrag={(e) => {
                    if (Platform.OS === 'web') {
                      handleScrollEnd(e);
                    }
                  }}
                  onScroll={Animated.event(
                    [{ nativeEvent: { contentOffset: { x: scrollX } } }],
                    {
                      useNativeDriver: Platform.OS !== 'web',
                      listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
                        const x = e.nativeEvent.contentOffset.x;
                        const idx = Math.round(x / snapInterval);
                        if (idx >= 0 && idx < spotlightEvents.length && idx !== activeIndex) {
                          setActiveIndex(idx);
                        }
                      },
                    },
                  )}
                  contentContainerStyle={{
                    paddingHorizontal: sidePadding,
                    paddingTop: 18,
                    paddingBottom: 26,
                  }}
                >
                  {spotlightEvents.map((item, index) => {
                    const inputRange = [
                      (index - 1) * snapInterval,
                      index * snapInterval,
                      (index + 1) * snapInterval,
                    ];

                    const scale = scrollX.interpolate({
                      inputRange,
                      outputRange: [0.87, 1, 0.87],
                      extrapolate: 'clamp',
                    });

                    const rotate = scrollX.interpolate({
                      inputRange,
                      outputRange: ['-9deg', '0deg', '9deg'],
                      extrapolate: 'clamp',
                    });

                    const translateY = scrollX.interpolate({
                      inputRange,
                      outputRange: [18, 0, 18],
                      extrapolate: 'clamp',
                    });

                    const opacity = scrollX.interpolate({
                      inputRange,
                      outputRange: [0.88, 1, 0.88],
                      extrapolate: 'clamp',
                    });

                    const isCurrent = index === safeActiveIndex;
                    const posterUrl = resolveAssetUrl(item.coverKey ?? item.coverImageKey);
                    const pillLabel =
                      item.priceFrom === 0
                        ? t.common.free
                        : item.category?.name || t.home.newInfoBadge;

                    return (
                      <View
                        key={item.id}
                        style={{
                          width: cardWidth,
                          marginRight: index === spotlightEvents.length - 1 ? 0 : cardSpacing,
                          alignItems: 'center',
                        }}
                      >
                        <Animated.View
                          style={{
                            width: cardWidth,
                            alignItems: 'center',
                            opacity,
                            transform: [{ translateY }, { scale }, { rotate }],
                          }}
                        >
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${item.title}`}
                            onPress={() => {
                              if (isCurrent) {
                                openEvent(item.slug);
                              } else {
                                scrollToSlide(index);
                              }
                            }}
                            style={({ pressed }) => [
                              styles.posterOuterFrame,
                              {
                                width: cardWidth,
                                height: cardHeight,
                                borderColor: isCurrent
                                  ? '#FFFFFF'
                                  : 'rgba(255, 255, 255, 0.55)',
                                opacity: pressed ? 0.94 : 1,
                              },
                              Platform.OS === 'web'
                                ? ({
                                    cursor: 'pointer',
                                    boxShadow: '0 20px 44px rgba(10, 18, 36, 0.24)',
                                  } as unknown as ViewStyle)
                                : styles.posterShadow,
                            ]}
                          >
                            <View style={styles.posterInnerClip}>
                              {posterUrl ? (
                                <Image
                                  source={{ uri: posterUrl }}
                                  contentFit="cover"
                                  priority={index === 0 ? 'high' : 'normal'}
                                  style={styles.posterImage}
                                />
                              ) : (
                                <PosterArtwork
                                  event={item}
                                  themeIndex={index}
                                  locale={locale}
                                  freeLabel={t.common.free}
                                />
                              )}
                            </View>
                          </Pressable>

                          {/* Floating Royal Blue Pill Badge overlapping bottom edge of active card */}
                          {isCurrent ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${pillLabel} - ${item.title}`}
                              onPress={() => openEvent(item.slug)}
                              style={({ pressed }) => [
                                styles.infoPill,
                                {
                                  backgroundColor: colors.brandPrimary,
                                  opacity: pressed ? 0.9 : 1,
                                },
                                Platform.OS === 'web'
                                  ? ({
                                      cursor: 'pointer',
                                      boxShadow: '0 6px 18px rgba(11, 99, 246, 0.35)',
                                    } as unknown as ViewStyle)
                                  : styles.pillShadow,
                              ]}
                            >
                              <Megaphone size={14} color="#FFFFFF" strokeWidth={2.2} />
                              <Text style={styles.infoPillText} numberOfLines={1}>
                                {pillLabel}
                              </Text>
                            </Pressable>
                          ) : (
                            <View style={styles.infoPillPlaceholder} />
                          )}
                        </Animated.View>
                      </View>
                    );
                  })}
                </Animated.ScrollView>
              </View>

              {/* Bold Modern Event Title */}
              {activeEvent ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openEvent(activeEvent.slug)}
                  style={[
                    styles.titleBlock,
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Text
                    style={[styles.spotlightTitle, { color: titleColor }]}
                    numberOfLines={2}
                  >
                    {activeEvent.title}
                  </Text>
                </Pressable>
              ) : null}

              {/* Interactive Pagination Dots */}
              {spotlightEvents.length > 1 ? (
                <View style={styles.dotsRow}>
                  {spotlightEvents.map((ev, idx) => {
                    const active = idx === safeActiveIndex;
                    return (
                      <Pressable
                        key={ev.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Event ${idx + 1}: ${ev.title}`}
                        onPress={() => scrollToSlide(idx)}
                        hitSlop={8}
                        style={[
                          styles.dotHit,
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View
                          style={[
                            styles.dot,
                            active ? styles.dotActive : styles.dotInactive,
                            {
                              backgroundColor: active
                                ? colors.navActiveBg
                                : resolvedScheme === 'dark'
                                  ? 'rgba(255, 255, 255, 0.28)'
                                  : 'rgba(20, 33, 70, 0.22)',
                            },
                          ]}
                        />
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {/* Clean Countdown Area directly below dots (no notch!) */}
              {activeEvent ? (
                <View style={styles.countdownSection}>
                  <Text
                    style={[
                      styles.tapHint,
                      {
                        color:
                          resolvedScheme === 'dark'
                            ? colors.textSecondary
                            : '#526074',
                      },
                    ]}
                  >
                    {t.home.tapBannerHint}
                  </Text>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${t.home.eventStartsIn} ${countdown?.value ?? ''}`}
                    onPress={() => openEvent(activeEvent.slug)}
                    style={({ pressed }) => [
                      styles.countdownPill,
                      {
                        backgroundColor:
                          resolvedScheme === 'dark'
                            ? 'rgba(255, 255, 255, 0.08)'
                            : '#FFFFFF',
                        borderColor:
                          resolvedScheme === 'dark'
                            ? 'rgba(255, 255, 255, 0.14)'
                            : 'rgba(20, 33, 70, 0.08)',
                        opacity: pressed ? 0.88 : 1,
                      },
                      Platform.OS === 'web'
                        ? ({
                            cursor: 'pointer',
                            boxShadow:
                              resolvedScheme === 'dark'
                                ? '0 8px 22px rgba(0,0,0,0.34)'
                                : '0 8px 22px rgba(20,33,70,0.07)',
                          } as unknown as ViewStyle)
                        : styles.countdownShadow,
                    ]}
                  >
                    <View style={styles.countdownTextRow}>
                      {countdown?.status === 'upcoming' ? (
                        <>
                          <Text
                            style={[styles.countdownLabel, { color: colors.textPrimary }]}
                            numberOfLines={1}
                          >
                            {t.home.eventStartsIn}
                          </Text>
                          <Text
                            style={[
                              styles.countdownValue,
                              { color: colors.brandPrimary },
                            ]}
                            numberOfLines={1}
                          >
                            {countdown.value}
                          </Text>
                        </>
                      ) : (
                        <Text
                          style={[styles.countdownValue, { color: colors.brandPrimary }]}
                          numberOfLines={1}
                        >
                          {countdown?.status === 'ongoing'
                            ? t.home.eventOngoing
                            : t.home.eventEnded}
                        </Text>
                      )}
                    </View>
                    <CalendarPlus
                      size={20}
                      color={colors.brandPrimary}
                      strokeWidth={2.05}
                    />
                  </Pressable>
                </View>
              ) : null}
            </>
          )}
        </View>

        {/* BELOW-THE-FOLD DISCOVERY (Smooth scroll for categories, more events, cities) */}
        {!isLoading && !eventsQuery.isError && spotlightEvents.length > 0 ? (
          <View style={[styles.belowFold, { backgroundColor: colors.background }]}>
            <View style={styles.maxWidthWrap}>
              {categories.length > 0 ? (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                      {t.home.categoriesTitle}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push('/(tabs)/explore')}
                      style={styles.seeAllBtn}
                    >
                      <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                        {t.common.seeAll}
                      </Text>
                      <ChevronRight size={16} color={colors.brandPrimary} strokeWidth={2.1} />
                    </Pressable>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipStrip}
                  >
                    {categories.map((category) => (
                      <Pressable
                        key={category.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/(tabs)/explore',
                            params: { category: category.slug },
                          })
                        }
                        style={({ pressed }) => [
                          styles.categoryChip,
                          {
                            backgroundColor: pressed ? colors.brandSoft : colors.surface,
                            borderColor: colors.border,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
                          {category.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              ) : null}

              {isAuthenticated && (recommendationsQuery.data?.events?.length ?? 0) > 0 ? (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                      {locale === 'id' ? 'Rekomendasi untuk Anda' : 'Recommended for You'}
                    </Text>
                  </View>
                  <FlatList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    snapToInterval={292}
                    snapToAlignment="start"
                    decelerationRate="fast"
                    data={(recommendationsQuery.data?.events ?? []).slice(0, 6)}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={styles.horizontalList}
                    renderItem={({ item }) => (
                      <EventCard
                        event={item}
                        compact
                        onPress={() => openEvent(item.slug)}
                        onPressOrganizer={openOrganizer}
                      />
                    )}
                  />
                </View>
              ) : null}

              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                    {t.home.exploreMoreTitle}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/(tabs)/explore')}
                    style={styles.seeAllBtn}
                  >
                    <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                      {t.common.seeAll}
                    </Text>
                    <ChevronRight size={16} color={colors.brandPrimary} strokeWidth={2.1} />
                  </Pressable>
                </View>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={292}
                  snapToAlignment="start"
                  decelerationRate="fast"
                  data={upcomingEvents.slice(0, 6)}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.horizontalList}
                  renderItem={({ item }) => (
                    <EventCard
                      event={item}
                      compact
                      onPress={() => openEvent(item.slug)}
                      onPressOrganizer={openOrganizer}
                    />
                  )}
                />
              </View>

              {cities.length > 0 ? (
                <View style={styles.section}>
                  <View style={styles.sectionHeader}>
                    <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                      {t.home.citiesTitle}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push('/cities')}
                      style={styles.seeAllBtn}
                    >
                      <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                        {t.common.seeAll}
                      </Text>
                      <ChevronRight size={16} color={colors.brandPrimary} strokeWidth={2.1} />
                    </Pressable>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipStrip}
                  >
                    {cities.map((city) => {
                      const cityImage = resolveAssetUrl(city.imageKey);
                      return (
                        <Pressable
                          key={city.slug}
                          accessibilityRole="button"
                          onPress={() =>
                            router.push({
                              pathname: '/cities/[slug]',
                              params: { slug: city.slug },
                            })
                          }
                          style={({ pressed }) => [
                            styles.cityCard,
                            {
                              backgroundColor: pressed ? colors.brandSoft : colors.surface,
                              borderColor: colors.border,
                            },
                            Platform.OS === 'web'
                              ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                              : undefined,
                          ]}
                        >
                          {cityImage ? (
                            <Image
                              source={{ uri: cityImage }}
                              contentFit="cover"
                              style={styles.cityThumb}
                            />
                          ) : (
                            <View style={[styles.cityIconBox, { backgroundColor: colors.brandSoft }]}>
                              <MapPin size={16} color={colors.brandPrimary} strokeWidth={2} />
                            </View>
                          )}
                          <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                            {city.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  heroStage: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  topBar: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
    zIndex: 4,
  },
  topIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hamburgerLines: {
    gap: 5,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  hamburgerBar: {
    height: 2.5,
    borderRadius: 2,
  },
  wordmarkWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertWrap: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
    marginBottom: SPACING.sm,
  },
  skeletonStage: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 20,
  },
  skeletonPoster: {
    borderRadius: 26,
  },
  skeletonTitle: {
    width: 220,
    height: 24,
    borderRadius: 12,
  },
  statePad: {
    padding: SPACING.xl,
  },
  carouselWrap: {
    marginTop: 8,
  },
  posterOuterFrame: {
    borderRadius: 28,
    borderWidth: 5,
    padding: 2,
    backgroundColor: '#FFFFFF',
  },
  posterInnerClip: {
    flex: 1,
    width: '100%',
    height: '100%',
    borderRadius: 22,
    overflow: 'hidden',
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterShadow: {
    shadowColor: '#0A1224',
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.24,
    shadowRadius: 26,
    elevation: 12,
  },
  infoPill: {
    marginTop: -17,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    maxWidth: 190,
  },
  infoPillPlaceholder: {
    height: 17,
  },
  infoPillText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 13,
    lineHeight: 16,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  pillShadow: {
    shadowColor: '#0B63F6',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.34,
    shadowRadius: 12,
    elevation: 6,
  },
  titleBlock: {
    paddingHorizontal: 28,
    marginTop: 6,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spotlightTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    lineHeight: 29,
    letterSpacing: -0.5,
    textAlign: 'center',
    maxWidth: 360,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 10,
    marginBottom: 14,
  },
  dotHit: {
    padding: 5,
  },
  dot: {
    borderRadius: 999,
  },
  dotActive: {
    width: 22,
    height: 8,
  },
  dotInactive: {
    width: 8,
    height: 8,
  },
  countdownSection: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 24,
    paddingHorizontal: SPACING.lg,
  },
  countdownShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 4,
  },
  tapHint: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
    textAlign: 'center',
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 50,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1.25,
    maxWidth: '100%',
  },
  countdownTextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  countdownLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  countdownValue: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.2,
  },
  belowFold: {
    paddingTop: SPACING.xl,
  },
  maxWidthWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.xl,
  },
  section: {
    gap: SPACING.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.base,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    paddingLeft: SPACING.sm,
  },
  chipStrip: {
    gap: SPACING.sm,
    paddingHorizontal: SPACING.base,
  },
  categoryChip: {
    minHeight: 44,
    paddingHorizontal: SPACING.base,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  horizontalList: {
    gap: SPACING.md,
    paddingHorizontal: SPACING.base,
    paddingVertical: 6,
  },
  cityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 50,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  cityThumb: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
  },
  cityIconBox: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
