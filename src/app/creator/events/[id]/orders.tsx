import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric, formatShortDateTime, mapOrderStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorEventOrdersScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['creator', 'event-orders', id, search, page],
    queryFn: () =>
      creatorApi.listEventOrders(id!, {
        page,
        limit: 20,
        q: search.trim() || undefined,
      }),
    enabled: Boolean(id),
  });

  const orders = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Pesanan Event" />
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
          <AppInput
            label="Cari Pesanan"
            value={search}
            onChangeText={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Kode order, nama, atau email pembeli"
          />

          {query.isLoading ? (
            <ListSkeleton count={3} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : orders.length === 0 ? (
            <EmptyState
              title="Belum ada pesanan"
              description="Pesanan tiket yang masuk untuk acara ini akan tampil di sini."
            />
          ) : (
            orders.map((ord) => {
              const st = mapOrderStatus(ord.status);
              return (
                <View
                  key={ord.id}
                  style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.captionMedium, styles.tabular, { color: colors.textSecondary }]}>
                      {ord.orderCode}
                    </Text>
                    <StatusBadge label={st.label} tone={st.tone} />
                  </View>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                    {ord.buyerName}
                  </Text>
                  <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                    {ord.buyerEmail}
                  </Text>
                  <View style={styles.row}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                      {formatShortDateTime(ord.createdAt)}
                    </Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                      {formatIdrNumeric(ord.total)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}

          {meta && meta.totalPages > 1 ? (
            <View style={styles.row}>
              <AppButton
                label="Sebelumnya"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              />
              <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                {page} / {meta.totalPages}
              </Text>
              <AppButton
                label="Berikutnya"
                variant="outline"
                size="sm"
                disabled={page >= meta.totalPages}
                onPress={() => setPage((p) => p + 1)}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.md },
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
