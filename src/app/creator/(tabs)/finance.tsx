import React from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BookOpen,
  Building2,
  ChevronRight,
  FileBarChart2,
} from 'lucide-react-native';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdrNumeric } from '@/utils/format';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';

export default function CreatorFinanceTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const overviewQuery = useQuery({
    queryKey: ['creator', 'financial-overview', 'all'],
    queryFn: () => creatorApi.getFinancialOverview('all'),
  });

  const data = overviewQuery.data;

  const navRows = [
    {
      label: 'Penarikan Dana (Payout)',
      desc: 'Ajukan pencairan saldo tersedia & cek status transfer',
      icon: <ArrowUpRight size={20} color={colors.brandPrimary} strokeWidth={1.9} />,
      route: '/creator/finance/payouts' as const,
    },
    {
      label: 'Rekening Bank',
      desc: 'Tambah atau hapus rekening tujuan pencairan (butuh re-auth)',
      icon: <Building2 size={20} color={colors.brandPrimary} strokeWidth={1.9} />,
      route: '/creator/finance/banks' as const,
    },
    {
      label: 'Laporan Keuangan per Event',
      desc: 'Rincian penjualan, diskon, biaya, refund, dan hak organizer',
      icon: <FileBarChart2 size={20} color={colors.brandPrimary} strokeWidth={1.9} />,
      route: '/creator/finance/reports' as const,
    },
    {
      label: 'Buku Besar (Ledger)',
      desc: 'Catatan entri debit/kredit dari transaksi terverifikasi',
      icon: <BookOpen size={20} color={colors.brandPrimary} strokeWidth={1.9} />,
      route: '/creator/finance/ledger' as const,
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, SPACING.sm) + 6,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <View style={styles.topInner}>
          <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>Keuangan Creator</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={overviewQuery.isRefetching}
            onRefresh={() => void overviewQuery.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {overviewQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : overviewQuery.isError || !data ? (
            <ErrorState error={overviewQuery.error} onRetry={() => void overviewQuery.refetch()} />
          ) : (
            <>
              <View style={[styles.walletCard, { backgroundColor: colors.surface, borderColor: colors.brandPrimary }]}>
                <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                  Saldo Tersedia untuk Dicairkan
                </Text>
                <Text style={[TYPOGRAPHY.display, styles.tabular, { color: colors.brandPrimary }]}>
                  {formatIdrNumeric(data.availableBalance)}
                </Text>
                <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                  Dana hasil penjualan berstatus Terbayar tersedia pada H+1 pukul 00:00 WIB sesuai kebijakan settlement server.
                </Text>

                <View style={[styles.walletGrid, { borderTopColor: colors.border }]}>
                  <View style={styles.walletCell}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Pending H+1</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.textPrimary }]}>
                      {formatIdrNumeric(data.pendingBalance)}
                    </Text>
                  </View>
                  <View style={styles.walletCell}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Diproses Payout</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.warning }]}>
                      {formatIdrNumeric(data.reservedBalance)}
                    </Text>
                  </View>
                  <View style={styles.walletCell}>
                    <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>Total Dicairkan</Text>
                    <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.success }]}>
                      {formatIdrNumeric(data.totalWithdrawn)}
                    </Text>
                  </View>
                </View>
              </View>

              <View style={[styles.menuCard, { borderColor: colors.border }]}>
                {navRows.map((row) => (
                  <Pressable
                    key={row.route}
                    accessibilityRole="button"
                    onPress={() => router.push(row.route)}
                    style={({ pressed }) => [
                      styles.menuRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    <View style={[styles.iconBox, { backgroundColor: colors.brandSoft }]}>
                      {row.icon}
                    </View>
                    <View style={styles.flex}>
                      <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary }]}>
                        {row.label}
                      </Text>
                      <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                        {row.desc}
                      </Text>
                    </View>
                    <ChevronRight size={18} color={colors.textSecondary} strokeWidth={1.9} />
                  </Pressable>
                ))}
              </View>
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
  topBar: { borderBottomWidth: 1, paddingBottom: SPACING.md },
  topInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
  },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.base },
  walletCard: {
    padding: SPACING.lg,
    borderRadius: RADIUS.card,
    borderWidth: 1.5,
    gap: SPACING.xs,
  },
  tabular: { fontVariant: ['tabular-nums'] },
  walletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  walletCell: { minWidth: 100, flex: 1, gap: 2 },
  menuCard: {
    borderRadius: RADIUS.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
