import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { findEventCity } from '@gofest/shared';
import { publicApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, SPACING } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { EventCard } from '@/components/ui/EventCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function CityEventsScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { colors } = useAppTheme();
  const [page, setPage] = useState(1);

  const cityMeta = useMemo(() => findEventCity(slug), [slug]);
  const title = cityMeta?.name ?? (slug ? slug.replace(/-/g, ' ') : 'Kota');

  const eventsQuery = useQuery({
    queryKey: ['public', 'events', 'city', slug, page],
    queryFn: ({ signal }) => publicApi.listEvents({ citySlug: slug, page, limit: 12 }, signal),
    enabled: Boolean(slug),
  });

  const events = eventsQuery.data?.data ?? [];
  const meta = eventsQuery.data?.meta;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title={`Acara di ${title}`}
        subtitle={meta ? `${meta.total} acara tersedia` : undefined}
      />
      {eventsQuery.isLoading ? (
        <View style={styles.pad}>
          <ListSkeleton count={3} />
        </View>
      ) : eventsQuery.isError ? (
        <View style={styles.pad}>
          <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} />
        </View>
      ) : (
        <FlatList
          data={events}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={eventsQuery.isRefetching}
              onRefresh={() => void eventsQuery.refetch()}
              tintColor={colors.brandPrimary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={`Belum ada acara di ${title}`}
              description="Jelajahi acara yang tayang di kota lain atau lihat semua kategori."
              actionLabel="Lihat Semua Acara"
              onAction={() => router.push('/(tabs)/explore')}
            />
          }
          ListFooterComponent={
            meta && meta.totalPages > 1 ? (
              <View style={styles.pager}>
                <AppButton
                  label="Sebelumnya"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <AppButton
                  label="Berikutnya"
                  variant="outline"
                  size="sm"
                  disabled={page >= meta.totalPages}
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <EventCard
              event={item}
              onPress={() => router.push({ pathname: '/events/[slug]', params: { slug: item.slug } })}
              onPressOrganizer={(orgSlug) =>
                router.push({ pathname: '/organizers/[slug]', params: { slug: orgSlug } })
              }
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pad: {
    padding: SPACING.base,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  listContent: {
    padding: SPACING.base,
    gap: SPACING.base,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  pager: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.sm,
  },
});
