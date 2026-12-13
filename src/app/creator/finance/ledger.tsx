import React, { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric, formatShortDateTime } from '@/utils/format';
import { AppInput } from '@/components/ui/AppInput';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function CreatorLedgerScreen() {
  const { colors } = useAppTheme();
  const [search, setSearch] = useState('');

  const query = useQuery({
    queryKey: ['creator', 'ledger', search],
    queryFn: () => creatorApi.listLedger({ page: 1, limit: 40, q: search.trim() || undefined }),
  });

  const entries = query.data?.data ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Buku Besar (Ledger)" />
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
            label="Cari Referensi"
            value={search}
            onChangeText={setSearch}
            placeholder="Cari kode referensi atau jenis transaksi"
          />

          {query.isLoading ? (
            <ListSkeleton count={3} />
          ) : query.isError ? (
            <ErrorState error={query.error} onRetry={() => void query.refetch()} />
          ) : entries.length === 0 ? (
            <EmptyState
              title="Belum ada entri buku besar"
              description="Entri pencatatan keuangan dari transaksi dan payout akan muncul di sini."
            />
          ) : (
            entries.map((entry) => (
              <View
                key={entry.id}
                style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.row}>
                  <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
                    {entry.transactionType}
                  </Text>
                  <Text style={[TYPOGRAPHY.h3, styles.tabular, { color: colors.brandPrimary }]}>
                    {formatIdrNumeric(entry.amount)}
                  </Text>
                </View>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Debit: {entry.debitAccount} • Kredit: {entry.creditAccount}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Ref: {entry.referenceId} • {formatShortDateTime(entry.createdAt)}
                </Text>
              </View>
            ))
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
  card: { padding: SPACING.base, borderRadius: RADIUS.card, borderWidth: 1, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SPACING.sm },
  tabular: { fontVariant: ['tabular-nums'] },
});
