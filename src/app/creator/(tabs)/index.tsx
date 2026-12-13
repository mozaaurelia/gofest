import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Plus, Repeat } from 'lucide-react-native';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric, mapEventStatus, mapOrderStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

const PERIODS = [
  ['7d', '7 Hari'],
  ['30d', '30 Hari'],
  ['90d', '90 Hari'],
  ['all', 'Semua'],
] as const;

export default function CreatorOverviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const [period, setPeriod] = useState<'7d' | '30d' | '90d' | 'all'>('30d');

  const dashQuery = useQuery({
    queryKey: ['creator', 'dashboard'],
    queryFn: () => creatorApi.getDashboard(),
  });

  const financeQuery = useQuery({
    queryKey: ['creator', 'financial-overview', period],
    queryFn: () => creatorApi.getFinancialOverview(period),
  });

  const dashboard = dashQuery.data;
  const finance = financeQuery.data;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, SPACING.sm) + 4,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.headerInner}>
          <BrandLogo variant="creator" height={26} />
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(tabs)')}
            style={[styles.switchBtn, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border }]}
          >
            <Repeat size={15} color={colors.brandPrimary} strokeWidth={2} />
            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textPrimary }]}>Mode Pembeli</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={dashQuery.isRefetching || financeQuery.isRefetching}
            onRefresh={() => {
              void dashQuery.refetch();
              void financeQuery.refetch();
            }}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {dashQuery.isLoading ? (
            <ListSkeleton count={3} />
          ) : dashQuery.isError || !dashboard ? (
            <ErrorState error={dashQuery.error} onRetry={() => void dashQuery.refetch()} />
          ) : (
            <>
              <View style={styles.topActionRow}>
                <Text style={[TYPOGRAPHY.h2, { color: colors.textPrimary }]}>Ringkasan Kinerja</Text>
                <AppButton
                  label="Buat Event"
                  size="sm"
                  icon={<Plus size={16} color={colors.brandForeground} strokeWidth={2.2} />}
                  onPress={() => router.push('/creator/events/create')}
                />
              </View>

              <View style={styles.kpiGrid}>
                {[
                  { label: 'Event Aktif', value: String(dashboard.summary.activeEvents ?? 0) },
                  { label: 'Draft Event', value: String(dashboard.summary.draftEvents ?? 0) },
                  { label: 'Tiket Terjual', value: String(dashboard.summary.ticketsSold ?? 0) },
                  {
                    label: 'Check-in Hadir',
                    value: String(
                      dashboard.summary.ticketsCheckedIn ??
                        dashboard.summary.checkedInAttendees ??
                        0,
                    ),
                  },
                ].map((kpi) => (
                  <View
                    key={kpi.label}
                    style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {kpi.label}
                    </Text>
                    <Text style={[TYPOGRAPHY.h1, styles.tabular, { color: colors.textPrimary }]}>
                      {kpi.value}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={styles.topActionRow}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Ringkasan Penjualan</Text>
                </View>
                <View style={styles.periodRow}>
                  {PERIODS.map(([key, label]) => {
                    const active = period === key;
                    return (
                      <Pressable
                        key={key}
                        accessibilityRole="button"
                        onPress={() => setPeriod(key)}
                        style={[
                          styles.periodChip,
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
                </View>

                {finance ? (
                  <View style={styles.financeStats}>
                    <View style={styles.rowBetween}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        Penjualan Kotor Tiket
                      </Text>
                      <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                        {formatIdrNumeric(finance.grossTicketSales)}
                      </Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        Hak Pendapatan Organizer
                      </Text>
                      <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.success }]}>
                        {formatIdrNumeric(finance.organizerProceeds)}
                      </Text>
                    </View>
                    <View style={styles.rowBetween}>
                      <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
                        Saldo Tersedia Dicairkan
                      </Text>
                      <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.brandPrimary }]}>
                        {formatIdrNumeric(finance.availableBalance)}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={styles.section}>
                <View style={styles.topActionRow}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Event Terbaru Anda</Text>
                  <Pressable onPress={() => router.push('/creator/(tabs)/events')}>
                    <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>Lihat Semua</Text>
                  </Pressable>
                </View>

                {dashboard.events.length === 0 ? (
                  <EmptyState
                    title="Belum ada event"
                    description="Buat event pertama Anda untuk mulai menjual tiket."
                    actionLabel="Buat Event Baru"
                    onAction={() => router.push('/creator/events/create')}
                  />
                ) : (
                  dashboard.events.map((ev) => {
                    const st = mapEventStatus(ev.status);
                    return (
                      <Pressable
                        key={ev.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({ pathname: '/creator/events/[id]', params: { id: ev.id } })
                        }
                        style={[
                          styles.listRow,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <View style={styles.flex}>
                          <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]} numberOfLines={1}>
                            {ev.title}
                          </Text>
                          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                            Terjual {ev.sold ?? ev.totalSold ?? 0} / {ev.quotaTotal ?? ev.totalQuota ?? 0}
                          </Text>
                        </View>
                        <StatusBadge label={st.label} tone={st.tone} />
                        <ChevronRight size={18} color={colors.textSecondary} strokeWidth={1.9} />
                      </Pressable>
                    );
                  })
                )}
              </View>

              {dashboard.recentOrders.length > 0 ? (
                <View style={styles.section}>
                  <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]}>Pesanan Terbaru</Text>
                  {dashboard.recentOrders.slice(0, 5).map((ord) => {
                    const st = mapOrderStatus(ord.status);
                    return (
                      <View
                        key={ord.id}
                        style={[
                          styles.listRow,
                          { backgroundColor: colors.surface, borderColor: colors.border },
                        ]}
                      >
                        <View style={styles.flex}>
                          <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                            {ord.orderCode} • {ord.buyerName}
                          </Text>
                          <Text style={[TYPOGRAPHY.caption, styles.tabular, { color: colors.textSecondary }]}>
                            {formatIdrNumeric(ord.total)}
                          </Text>
                        </View>
                        <StatusBadge label={st.label} tone={st.tone} />
                      </View>
                    );
                  })}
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
  flex: { flex: 1 },
  header: { borderBottomWidth: 1, paddingBottom: SPACING.md },
  headerInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.base,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  topActionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  kpiCard: {
    width: '48%',
    flexGrow: 1,
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: 4,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  card: {
    padding: SPACING.base,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    gap: SPACING.md,
  },
  periodRow: { flexDirection: 'row', gap: SPACING.sm },
  periodChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  financeStats: { gap: SPACING.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  section: { gap: SPACING.sm },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.md,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    minHeight: 62,
  },
});
