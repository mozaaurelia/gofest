import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { EVENT_CITIES } from '@gofest/shared';
import { publicApi } from '@/api/endpoints';
import type { EventSummaryItem } from '@/api/types';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { EventCard } from '@/components/ui/EventCard';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

const MAX_CARDS_PER_SHELF = 6;
const COMPACT_SNAP_INTERVAL = 292; // 280 card width + 12 gap

interface ExploreFilters {
  category: string;
  citySlug: string;
  price: 'all' | 'free' | 'paid';
  availability: 'all' | 'available' | 'sold_out';
  sort: 'starts_soon' | 'published_newest';
  dateFrom: string;
  dateTo: string;
}

interface EventShelf {
  key: string;
  title?: string;
  categorySlug?: string;
  events: EventSummaryItem[];
}

const DEFAULT_FILTERS: ExploreFilters = {
  category: '',
  citySlug: '',
  price: 'all',
  availability: 'all',
  sort: 'starts_soon',
  dateFrom: '',
  dateTo: '',
};

function formatDateDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function chunkEvents(events: EventSummaryItem[], size: number): EventSummaryItem[][] {
  const chunks: EventSummaryItem[][] = [];
  for (let i = 0; i < events.length; i += size) {
    chunks.push(events.slice(i, i + size));
  }
  return chunks;
}

export default function ExploreScreen() {
  const params = useLocalSearchParams<{ category?: string; citySlug?: string; q?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();

  const [searchInput, setSearchInput] = useState(params.q ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState(params.q ?? '');
  const [prevParamCat, setPrevParamCat] = useState(params.category);
  const [prevParamCity, setPrevParamCity] = useState(params.citySlug);
  const [filters, setFilters] = useState<ExploreFilters>({
    ...DEFAULT_FILTERS,
    category: params.category ?? '',
    citySlug: params.citySlug ?? '',
  });
  const [draftFilters, setDraftFilters] = useState<ExploreFilters>(filters);
  const [sheetOpen, setSheetOpen] = useState(false);

  if (params.category !== prevParamCat) {
    setPrevParamCat(params.category);
    if (params.category !== undefined) {
      setFilters((prev) => ({ ...prev, category: params.category ?? '' }));
    }
  }
  if (params.citySlug !== prevParamCity) {
    setPrevParamCity(params.citySlug);
    if (params.citySlug !== undefined) {
      setFilters((prev) => ({ ...prev, citySlug: params.citySlug ?? '' }));
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories'],
    queryFn: () => publicApi.getCategories(),
    staleTime: 120_000,
  });

  const cmsQuery = useQuery({
    queryKey: ['public', 'cms-site'],
    queryFn: () => publicApi.getCmsSite(),
    staleTime: 60_000,
  });

  const eventsQuery = useInfiniteQuery({
    queryKey: ['public', 'events', 'explore', debouncedSearch, filters],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      publicApi.listEvents(
        {
          page: pageParam,
          limit: 12,
          q: debouncedSearch || undefined,
          category: filters.category || undefined,
          citySlug: filters.citySlug || undefined,
          price: filters.price,
          availability: filters.availability,
          sort: filters.sort,
          dateFrom: /^\d{4}-\d{2}-\d{2}$/.test(filters.dateFrom)
            ? `${filters.dateFrom}T00:00:00+07:00`
            : undefined,
          dateTo: /^\d{4}-\d{2}-\d{2}$/.test(filters.dateTo)
            ? `${filters.dateTo}T23:59:59+07:00`
            : undefined,
        },
        signal,
      ),
    getNextPageParam: (lastPage) => {
      const m = lastPage.meta;
      if (!m || m.page >= m.totalPages) return undefined;
      return m.page + 1;
    },
  });

  const accumulated = useMemo(() => {
    const pages = eventsQuery.data?.pages ?? [];
    const seen = new Set<string>();
    const list: EventSummaryItem[] = [];
    for (const p of pages) {
      for (const item of p.data) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          list.push(item);
        }
      }
    }
    return list;
  }, [eventsQuery.data]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.category) count += 1;
    if (filters.citySlug) count += 1;
    if (filters.price !== 'all') count += 1;
    if (filters.availability !== 'all') count += 1;
    if (filters.sort !== 'starts_soon') count += 1;
    if (filters.dateFrom || filters.dateTo) count += 1;
    return count;
  }, [filters]);

  const isFiltered = activeFilterCount > 0 || Boolean(debouncedSearch);

  const shelves = useMemo<EventShelf[]>(() => {
    if (accumulated.length === 0) return [];

    if (isFiltered) {
      return chunkEvents(accumulated, MAX_CARDS_PER_SHELF).map((events, idx) => ({
        key: `filtered-${idx}`,
        events,
      }));
    }

    const result: EventShelf[] = [
      {
        key: 'upcoming',
        title: t.home.upcomingTitle,
        events: accumulated.slice(0, MAX_CARDS_PER_SHELF),
      },
    ];

    const byCategory = new Map<string, { name: string; slug: string; items: EventSummaryItem[] }>();
    for (const event of accumulated) {
      const cat = event.category;
      if (!cat?.slug) continue;
      const existing = byCategory.get(cat.slug);
      if (existing) {
        existing.items.push(event);
      } else {
        byCategory.set(cat.slug, { name: cat.name, slug: cat.slug, items: [event] });
      }
    }

    const categoryGroups = Array.from(byCategory.values());
    if (categoryGroups.length >= 2) {
      for (const group of categoryGroups) {
        result.push({
          key: `cat-${group.slug}`,
          title: group.name,
          categorySlug: group.slug,
          events: group.items.slice(0, MAX_CARDS_PER_SHELF),
        });
      }
    } else if (accumulated.length > MAX_CARDS_PER_SHELF) {
      const remaining = chunkEvents(accumulated.slice(MAX_CARDS_PER_SHELF), MAX_CARDS_PER_SHELF);
      remaining.forEach((events, idx) => {
        result.push({
          key: `more-${idx}`,
          title: idx === 0 ? t.home.exploreMoreTitle : undefined,
          events,
        });
      });
    }

    return result;
  }, [accumulated, isFiltered, t.home.exploreMoreTitle, t.home.upcomingTitle]);

  const cities = useMemo(() => {
    const fromCms = (cmsQuery.data?.cities ?? []).filter((c) => c.visible !== false);
    if (fromCms.length > 0) return fromCms;
    return EVENT_CITIES.map((c) => ({ name: c.name, slug: c.slug }));
  }, [cmsQuery.data?.cities]);

  const categories = categoriesQuery.data?.categories ?? [];
  const meta = eventsQuery.data?.pages?.[0]?.meta ?? null;
  const hasMore = Boolean(eventsQuery.hasNextPage);

  const handleResetAll = useCallback(() => {
    setSearchInput('');
    setDebouncedSearch('');
    setFilters(DEFAULT_FILTERS);
    setDraftFilters(DEFAULT_FILTERS);
    setSheetOpen(false);
  }, []);

  const handleApplySheet = () => {
    setFilters(draftFilters);
    setSheetOpen(false);
  };

  const renderChip = (label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[
        styles.optionChip,
        {
          backgroundColor: active ? colors.navActiveBg : colors.surface,
          borderColor: active
            ? colors.navActiveBg
            : resolvedScheme === 'dark'
              ? colors.border
              : 'rgba(20, 33, 70, 0.08)',
        },
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
      ]}
    >
      <Text
        style={[
          TYPOGRAPHY.captionMedium,
          { color: active ? '#FFFFFF' : colors.textPrimary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.stickyHeader,
          {
            paddingTop: Math.max(insets.top, SPACING.sm) + 10,
            backgroundColor: colors.background,
          },
        ]}
      >
        <View style={styles.headerInner}>
          <Text style={[styles.pageTitle, { color: colors.textPrimary }]} accessibilityRole="header">
            {t.explore.title}
          </Text>

          <View style={styles.searchRow}>
            <View
              style={[
                styles.searchBox,
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    resolvedScheme === 'dark' ? colors.border : 'rgba(20, 33, 70, 0.07)',
                },
                Platform.OS === 'web'
                  ? ({
                      boxShadow:
                        resolvedScheme === 'dark'
                          ? '0 6px 20px rgba(0,0,0,0.28)'
                          : '0 6px 20px rgba(20,33,70,0.06)',
                    } as unknown as ViewStyle)
                  : styles.softShadow,
              ]}
            >
              <Search size={18} color={colors.textSecondary} strokeWidth={1.9} />
              <TextInput
                value={searchInput}
                onChangeText={setSearchInput}
                placeholder={t.explore.searchPlaceholder}
                placeholderTextColor={colors.textSecondary}
                returnKeyType="search"
                accessibilityLabel={t.explore.searchPlaceholder}
                style={[TYPOGRAPHY.body, styles.searchInput, { color: colors.textPrimary }]}
              />
              {searchInput ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={locale === 'id' ? 'Hapus pencarian' : 'Clear search'}
                  onPress={() => setSearchInput('')}
                  style={styles.clearBtn}
                >
                  <X size={16} color={colors.textSecondary} strokeWidth={2} />
                </Pressable>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Filter acara, ${activeFilterCount} aktif`}
              onPress={() => {
                setDraftFilters(filters);
                setSheetOpen(true);
              }}
              style={[
                styles.filterBtn,
                {
                  backgroundColor: activeFilterCount > 0 ? colors.navActiveBg : colors.surface,
                  borderColor:
                    activeFilterCount > 0
                      ? colors.navActiveBg
                      : resolvedScheme === 'dark'
                        ? colors.border
                        : 'rgba(20, 33, 70, 0.07)',
                },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow:
                        resolvedScheme === 'dark'
                          ? '0 6px 20px rgba(0,0,0,0.28)'
                          : '0 6px 20px rgba(20,33,70,0.06)',
                    } as unknown as ViewStyle)
                  : styles.softShadow,
              ]}
            >
              <SlidersHorizontal
                size={18}
                color={activeFilterCount > 0 ? '#FFFFFF' : colors.textPrimary}
                strokeWidth={2}
              />
              <Text
                style={[
                  TYPOGRAPHY.captionMedium,
                  { color: activeFilterCount > 0 ? '#FFFFFF' : colors.textPrimary },
                ]}
              >
                {activeFilterCount > 0 ? `${t.explore.filter} (${activeFilterCount})` : t.explore.filter}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickChipRow}
          >
            {renderChip(t.explore.allCategories, !filters.category, () => {
              setFilters((prev) => ({ ...prev, category: '' }));
            })}
            {categories.map((cat) =>
              renderChip(cat.name, filters.category === cat.slug, () => {
                setFilters((prev) => ({
                  ...prev,
                  category: prev.category === cat.slug ? '' : cat.slug,
                }));
              }),
            )}
          </ScrollView>
        </View>
      </View>

      {eventsQuery.isLoading && accumulated.length === 0 ? (
        <View style={styles.listPad}>
          <ListSkeleton count={3} />
        </View>
      ) : eventsQuery.isError && accumulated.length === 0 ? (
        <View style={styles.listPad}>
          <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, SPACING.lg) + LAYOUT.floatingTabBarClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={eventsQuery.isRefetching && !eventsQuery.isFetchingNextPage}
              onRefresh={() => void eventsQuery.refetch()}
              tintColor={colors.brandPrimary}
            />
          }
        >
          <View style={styles.maxWrap}>
            {meta ? (
              <View style={styles.resultsBar}>
                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                  {meta.total} {t.explore.resultsCount}
                </Text>
                {isFiltered ? (
                  <Pressable accessibilityRole="button" onPress={handleResetAll}>
                    <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                      {t.explore.clearFilters}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {shelves.length === 0 ? (
              <View style={styles.emptyWrap}>
                <EmptyState
                  title={t.explore.emptyTitle}
                  description={t.explore.emptyDesc}
                  actionLabel={t.explore.clearFilters}
                  onAction={handleResetAll}
                />
              </View>
            ) : (
              <View style={styles.shelvesStack}>
                {shelves.map((shelf) => (
                  <View key={shelf.key} style={styles.shelfSection}>
                    {shelf.title ? (
                      <View style={styles.shelfHeader}>
                        <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>
                          {shelf.title}
                        </Text>
                        {shelf.categorySlug ? (
                          <Pressable
                            accessibilityRole="button"
                            onPress={() =>
                              setFilters((prev) => ({
                                ...prev,
                                category: shelf.categorySlug ?? '',
                              }))
                            }
                            style={styles.seeAllBtn}
                          >
                            <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                              {t.common.seeAll}
                            </Text>
                            <ChevronRight
                              size={16}
                              color={colors.brandPrimary}
                              strokeWidth={2.1}
                            />
                          </Pressable>
                        ) : null}
                      </View>
                    ) : null}

                    <FlatList
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      snapToInterval={COMPACT_SNAP_INTERVAL}
                      snapToAlignment="start"
                      decelerationRate="fast"
                      data={shelf.events}
                      keyExtractor={(item) => `${shelf.key}-${item.id}`}
                      contentContainerStyle={styles.horizontalCarousel}
                      renderItem={({ item }) => (
                        <EventCard
                          event={item}
                          compact
                          onPress={() =>
                            router.push({ pathname: '/events/[slug]', params: { slug: item.slug } })
                          }
                          onPressOrganizer={(slug) =>
                            router.push({ pathname: '/organizers/[slug]', params: { slug } })
                          }
                        />
                      )}
                    />
                  </View>
                ))}
              </View>
            )}

            {hasMore ? (
              <View style={styles.loadMoreWrap}>
                <AppButton
                  label={t.explore.loadMore}
                  variant="outline"
                  loading={eventsQuery.isFetchingNextPage}
                  onPress={() => void eventsQuery.fetchNextPage()}
                  fullWidth
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}

      <BottomSheetModal
        visible={sheetOpen}
        title={t.explore.filter}
        onClose={() => setSheetOpen(false)}
        footer={
          <View style={styles.sheetFooter}>
            <AppButton
              label={t.common.reset}
              variant="outline"
              onPress={handleResetAll}
              style={styles.sheetBtn}
            />
            <AppButton
              label={t.common.apply}
              onPress={handleApplySheet}
              style={styles.sheetBtn}
            />
          </View>
        }
      >
        <View style={styles.filterGroup}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>{t.explore.sortLabel}</Text>
          <View style={styles.chipWrap}>
            {renderChip(t.explore.sortStartsSoon, draftFilters.sort === 'starts_soon', () =>
              setDraftFilters((p) => ({ ...p, sort: 'starts_soon' })),
            )}
            {renderChip(t.explore.sortNewest, draftFilters.sort === 'published_newest', () =>
              setDraftFilters((p) => ({ ...p, sort: 'published_newest' })),
            )}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>{t.explore.priceLabel}</Text>
          <View style={styles.chipWrap}>
            {renderChip(t.explore.allPrices, draftFilters.price === 'all', () =>
              setDraftFilters((p) => ({ ...p, price: 'all' })),
            )}
            {renderChip(t.explore.freeOnly, draftFilters.price === 'free', () =>
              setDraftFilters((p) => ({ ...p, price: 'free' })),
            )}
            {renderChip(t.explore.paidOnly, draftFilters.price === 'paid', () =>
              setDraftFilters((p) => ({ ...p, price: 'paid' })),
            )}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>
            {t.explore.availabilityLabel}
          </Text>
          <View style={styles.chipWrap}>
            {renderChip(t.explore.allAvailability, draftFilters.availability === 'all', () =>
              setDraftFilters((p) => ({ ...p, availability: 'all' })),
            )}
            {renderChip(t.explore.availableOnly, draftFilters.availability === 'available', () =>
              setDraftFilters((p) => ({ ...p, availability: 'available' })),
            )}
            {renderChip(t.explore.soldOutOnly, draftFilters.availability === 'sold_out', () =>
              setDraftFilters((p) => ({ ...p, availability: 'sold_out' })),
            )}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>{t.explore.cityLabel}</Text>
          <View style={styles.chipWrap}>
            {renderChip(t.home.allCities, !draftFilters.citySlug, () =>
              setDraftFilters((p) => ({ ...p, citySlug: '' })),
            )}
            {cities.map((city) =>
              renderChip(city.name, draftFilters.citySlug === city.slug, () =>
                setDraftFilters((p) => ({
                  ...p,
                  citySlug: p.citySlug === city.slug ? '' : city.slug,
                })),
              ),
            )}
          </View>
        </View>

        <View style={styles.filterGroup}>
          <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>{t.explore.dateLabel}</Text>
          <View style={styles.dateRow}>
            <View style={styles.sheetBtn}>
              <AppInput
                label={t.explore.dateFrom}
                value={draftFilters.dateFrom}
                onChangeText={(v) =>
                  setDraftFilters((p) => ({ ...p, dateFrom: formatDateDigits(v) }))
                }
                placeholder="2026-12-01"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={10}
              />
            </View>
            <View style={styles.sheetBtn}>
              <AppInput
                label={t.explore.dateTo}
                value={draftFilters.dateTo}
                onChangeText={(v) =>
                  setDraftFilters((p) => ({ ...p, dateTo: formatDateDigits(v) }))
                }
                placeholder="2026-12-31"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={10}
              />
            </View>
          </View>
        </View>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  stickyHeader: {
    paddingBottom: SPACING.sm,
  },
  pageTitle: {
    marginStart: SPACING.sm,
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  softShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  headerInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
    gap: SPACING.md,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: SPACING.base,
    borderRadius: 999,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: SPACING.sm,
  },
  clearBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 50,
    paddingHorizontal: SPACING.base,
    borderRadius: 999,
    borderWidth: 1,
  },
  quickChipRow: {
    gap: SPACING.sm,
    paddingRight: SPACING.base,
    paddingVertical: 2,
  },
  optionChip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listPad: {
    padding: SPACING.base,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  scrollContent: {
    paddingTop: SPACING.xs,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.md,
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
  },
  emptyWrap: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.sm,
  },
  shelvesStack: {
    gap: SPACING.xl,
  },
  shelfSection: {
    gap: SPACING.sm,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.base,
  },
  seeAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingLeft: SPACING.sm,
  },
  horizontalCarousel: {
    gap: SPACING.md,
    paddingHorizontal: SPACING.base,
    paddingVertical: 6,
  },
  loadMoreWrap: {
    paddingHorizontal: SPACING.base,
    marginTop: SPACING.sm,
  },
  filterGroup: {
    gap: SPACING.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  sheetBtn: {
    flex: 1,
  },
});
