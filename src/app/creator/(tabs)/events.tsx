import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, Search } from 'lucide-react-native';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatEventDateRange, mapEventStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

const FILTERS = [
  ['ALL', 'Semua'],
  ['PUBLISHED', 'Tayang'],
  ['DRAFT', 'Draft'],
  ['PENDING_REVIEW', 'Menunggu Review'],
  ['NEEDS_REVISION', 'Perlu Revisi'],
  ['COMPLETED', 'Selesai'],
] as const;

export default function CreatorEventsTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['creator', 'events', statusFilter, search],
    queryFn: () =>
      creatorApi.listEvents({
        limit: 30,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
        q: search.trim() || undefined,
      }),
  });

  const events = query.data?.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, SPACING.sm) + 4,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.topInner}>
          <View style={styles.titleRow}>
            <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>Event Saya</Text>
            <AppButton
              label="Buat Event"
              size="sm"
              icon={<Plus size={16} color={colors.brandForeground} strokeWidth={2.2} />}
              onPress={() => router.push('/creator/events/create')}
            />
          </View>

          <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.borderInput }]}>
            <Search size={18} color={colors.textSecondary} strokeWidth={1.9} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Cari judul event..."
              placeholderTextColor={colors.textSecondary}
              style={[TYPOGRAPHY.body, styles.searchInput, { color: colors.textPrimary }]}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {FILTERS.map(([key, label]) => {
              const active = statusFilter === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  onPress={() => setStatusFilter(key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.brandPrimary : colors.surfaceSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      TYPOGRAPHY.captionMedium,
                      { color: active ? colors.brandForeground : colors.textPrimary },
                    ]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {query.isLoading ? (
            <ListSkeleton count={3} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : events.length === 0 ? (
            <EmptyState
              title="Belum ada event"
              description="Buat acara baru lalu tambahkan kategori tiket untuk mulai menjual."
              actionLabel="Buat Event Baru"
              onAction={() => router.push('/creator/events/create')}
            />
          ) : (
            events.map((ev) => {
              const st = mapEventStatus(ev.status);
              return (
                <Pressable
                  key={ev.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({ pathname: '/creator/events/[id]', params: { id: ev.id } })
                  }
                  style={[
                    styles.card,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.titleRow}>
                    <StatusBadge label={st.label} tone={st.tone} />
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {ev.type}
                    </Text>
                  </View>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]} numberOfLines={2}>
                    {ev.title}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {formatEventDateRange(ev.startsAt, ev.endsAt, ev.timezone)}
                    {ev.city ? ` • ${ev.city}` : ''}
                  </Text>
                  <View style={[styles.cardFooter, { borderTopColor: colors.border }]}>
                    <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>
                      Terjual {ev.totalSold ?? 0} / {ev.totalQuota ?? 0} tiket
                    </Text>
                    <View style={styles.openLink}>
                      <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                        Kelola Event
                      </Text>
                      <ChevronRight size={16} color={colors.brandPrimary} strokeWidth={2} />
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { borderBottomWidth: 1, paddingBottom: SPACING.md },
  topInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
    gap: SPACING.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  searchInput: { flex: 1, paddingVertical: 6 },
  chips: { gap: SPACING.sm },
  chip: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  openLink: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
