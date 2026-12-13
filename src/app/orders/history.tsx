import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { CalendarDays, ChevronRight, Ticket } from 'lucide-react-native';
import { resolveAssetUrl } from '@/api/client';
import { accountApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatIdr, formatShortDateTime, mapOrderStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { EmptyState, ErrorState, ListSkeleton, NoAccessState } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

const STATUS_FILTERS = [
  ['', 'Semua'],
  ['PENDING_PAYMENT', 'Menunggu'],
  ['PAID', 'Terbayar'],
  ['PAYMENT_REVIEW', 'Review'],
  ['EXPIRED', 'Kedaluwarsa'],
  ['REFUNDED', 'Refund'],
] as const;

export default function OrderHistoryScreen() {
  const router = useRouter();
  const { colors, resolvedScheme } = useAppTheme();
  const { isAuthenticated, setIntendedPath } = useAuth();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['account', 'history', status, page],
    queryFn: () => accountApi.listHistory({ page, limit: 15, status: status || undefined }),
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Riwayat Pesanan" />
        <View style={styles.pad}>
          <NoAccessState
            title="Perlu masuk akun"
            description="Masuk untuk melihat seluruh riwayat pesanan akun Anda."
            actionLabel="Masuk"
            onAction={() => {
              setIntendedPath('/orders/history');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  const isDark = resolvedScheme === 'dark';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';
  const orders = query.data?.data ?? [];
  const meta = query.data?.meta;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Riwayat Pesanan"
        subtitle={meta ? `${meta.total} transaksi tercatat` : undefined}
      />

      {/* Full-bleed horizontal status filter strip */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {STATUS_FILTERS.map(([key, label]) => {
            const active = status === key;
            return (
              <Pressable
                key={label}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => {
                  setStatus(key);
                  setPage(1);
                }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? colors.navActiveBg : colors.surface,
                    borderColor: active ? colors.navActiveBg : cardBorder,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    { color: active ? '#FFFFFF' : colors.textPrimary },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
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
          ) : orders.length === 0 ? (
            <EmptyState
              title="Belum ada pesanan"
              description="Belum ada transaksi untuk filter status ini."
              actionLabel="Jelajah Acara"
              onAction={() => router.push('/(tabs)/explore')}
            />
          ) : (
            orders.map((order) => {
              const info = mapOrderStatus(order.status);
              const coverUrl = resolveAssetUrl(order.event.coverKey ?? order.event.coverImageKey);

              return (
                <Pressable
                  key={order.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/orders/[orderCode]',
                      params: { orderCode: order.orderCode },
                    })
                  }
                  style={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: colors.surface,
                      borderColor: pressed ? colors.brandPrimary : cardBorder,
                      transform: [{ scale: pressed ? 0.99 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({
                          cursor: 'pointer',
                          boxShadow: isDark
                            ? '0 8px 22px rgba(0,0,0,0.28)'
                            : '0 8px 22px rgba(15,23,42,0.05)',
                        } as unknown as ViewStyle)
                      : styles.cardShadow,
                  ]}
                >
                  <View style={styles.topRow}>
                    <View style={[styles.codePill, { backgroundColor: colors.background }]}>
                      <Text style={[styles.codeText, { color: colors.textSecondary }]}>
                        {order.orderCode}
                      </Text>
                    </View>
                    <StatusBadge label={info.label} tone={info.tone} />
                  </View>

                  <View style={styles.eventRow}>
                    {coverUrl ? (
                      <Image source={{ uri: coverUrl }} contentFit="cover" style={styles.thumb} />
                    ) : (
                      <View style={[styles.thumbFallback, { backgroundColor: colors.brandSoft }]}>
                        <Ticket size={20} color={colors.brandPrimary} strokeWidth={2} />
                      </View>
                    )}
                    <View style={styles.eventMeta}>
                      <Text
                        style={[styles.eventTitle, { color: colors.textPrimary }]}
                        numberOfLines={2}
                      >
                        {order.event.title}
                      </Text>
                      <View style={styles.dateLine}>
                        <CalendarDays size={13} color={colors.textSecondary} strokeWidth={2} />
                        <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                          {formatShortDateTime(order.createdAt)} • {order.ticketCount} tiket
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={[styles.bottomRow, { borderTopColor: colors.border }]}>
                    <View>
                      <Text style={[styles.totalCaption, { color: colors.textTertiary }]}>
                        Total Pembayaran
                      </Text>
                      <Text style={[styles.totalPrice, { color: colors.textPrimary }]}>
                        {formatIdr(order.total)}
                      </Text>
                    </View>
                    <View style={[styles.detailCue, { backgroundColor: colors.brandSoft }]}>
                      <Text style={[styles.detailCueText, { color: colors.brandPrimary }]}>
                        Detail
                      </Text>
                      <ChevronRight size={15} color={colors.brandPrimary} strokeWidth={2.2} />
                    </View>
                  </View>
                </Pressable>
              );
            })
          )}

          {meta && meta.totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <AppButton
                label="Sebelumnya"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onPress={() => setPage((p) => Math.max(1, p - 1))}
              />
              <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                Halaman {page} / {meta.totalPages}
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
  pad: { padding: SPACING.base, maxWidth: LAYOUT.maxContentWidth, width: '100%', alignSelf: 'center' },
  filterBarWrap: {
    paddingBottom: SPACING.sm,
  },
  chips: {
    paddingHorizontal: SPACING.base,
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13,
  },
  scroll: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.xxxl,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: 14,
  },
  card: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1,
    gap: 14,
  },
  cardShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  codePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  codeText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.2,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
  },
  thumbFallback: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eventMeta: {
    flex: 1,
    gap: 4,
  },
  eventTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.2,
  },
  dateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  totalCaption: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 11.5,
  },
  totalPrice: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 16.5,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  detailCue: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  detailCueText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12.5,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginTop: 4,
  },
});
