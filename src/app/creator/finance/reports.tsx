import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric, mapEventStatus } from '@/utils/format';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventReportsScreen() {
  const { colors } = useAppTheme();

  const query = useQuery({
    queryKey: ['creator', 'event-reports'],
    queryFn: () => creatorApi.listEventReports({ page: 1, limit: 30 }),
  });

  const reports = query.data?.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Laporan Keuangan Event" />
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
          ) : reports.length === 0 ? (
            <EmptyState
              title="Belum ada laporan keuangan event"
              description="Laporan per event akan tersedia setelah event memiliki penjualan."
            />
          ) : (
            reports.map((rep) => {
              const st = mapEventStatus(rep.status);
              return (
                <View
                  key={rep.eventId}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary, flex: 1 }]}>
                      {rep.title}
                    </Text>
                    <StatusBadge label={st.label} tone={st.tone} />
                  </View>
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Tiket Terjual</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                      {rep.ticketsSold}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Penjualan Kotor</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                      {formatIdrNumeric(rep.grossSales)}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Refund</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.danger }]}>
                      {formatIdrNumeric(rep.refunds)}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.label, { color: colors.textPrimary }]}>Hak Organizer</Text>
                    <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.success }]}>
                      {formatIdrNumeric(rep.organizerProceeds)}
                    </Text>
                  </View>
                </View>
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
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
