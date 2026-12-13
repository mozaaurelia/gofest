import React, { useState } from 'react';
import {
  Image,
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  CalendarDays,
  Compass,
  LogIn,
  Ticket as TicketIcon,
} from 'lucide-react-native';
import { accountApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import {
  formatEventDateRange,
  formatIdr,
  formatShortDateTime,
  mapOrderStatus,
  mapTicketStatus,
} from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorState, ListSkeleton } from '@/components/ui/ScreenState';
import { StatusBadge } from '@/components/ui/StatusBadge';

const TICKET_MASCOTS = {
  signIn: require('@/assets/images/gofest-otter-wave.webp'),
  upcoming: require('@/assets/images/gofest-otter-search.webp'),
  past: require('@/assets/images/gofest-otter-album.webp'),
  orders: require('@/assets/images/gofest-otter-wallet.webp'),
};

type TicketTab = 'upcoming' | 'past' | 'orders';

export function TicketsView({ showBack = false }: { showBack?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const { isAuthenticated, setIntendedPath } = useAuth();

  const [tab, setTab] = useState<TicketTab>('upcoming');

  const upcomingQuery = useQuery({
    queryKey: ['account', 'tickets', 'upcoming'],
    queryFn: () => accountApi.listTickets({ period: 'upcoming', limit: 30 }),
    enabled: isAuthenticated && tab === 'upcoming',
  });

  const pastQuery = useQuery({
    queryKey: ['account', 'tickets', 'past'],
    queryFn: () => accountApi.listTickets({ period: 'past', limit: 30 }),
    enabled: isAuthenticated && tab === 'past',
  });

  const ordersQuery = useQuery({
    queryKey: ['account', 'history', 'tab'],
    queryFn: () => accountApi.listHistory({ limit: 30 }),
    enabled: isAuthenticated && tab === 'orders',
  });

  const activeQuery =
    tab === 'upcoming' ? upcomingQuery : tab === 'past' ? pastQuery : ordersQuery;

  const skyGradient: [string, string, string] =
    resolvedScheme === 'dark'
      ? ['#0E172A', '#111A2E', '#0E131D']
      : ['#D8E9FF', '#ECF4FF', '#F4F6FA'];

  const bottomClearance = showBack
    ? Math.max(insets.bottom, SPACING.lg) + 24
    : Math.max(insets.bottom, SPACING.lg) + LAYOUT.floatingTabBarClearance;

  const renderMascotEmpty = ({
    image,
    title,
    subtitle,
    ctaLabel,
    ctaIcon,
    onPressCta,
    secondaryLabel,
    onPressSecondary,
  }: {
    image: number;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaIcon: React.ReactNode;
    onPressCta: () => void;
    secondaryLabel?: string;
    onPressSecondary?: () => void;
  }) => (
    <LinearGradient colors={skyGradient} style={styles.mascotStage}>
      <View style={styles.mascotInner}>
        <Image
          source={image}
          resizeMode="contain"
          accessible={false}
          aria-hidden
          style={styles.mascot}
        />
        <Text style={[styles.emptyHeadline, { color: colors.textPrimary }]}>{title}</Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
        <View style={styles.emptyCtaWrap}>
          <AppButton label={ctaLabel} icon={ctaIcon} onPress={onPressCta} fullWidth />
          {secondaryLabel && onPressSecondary ? (
            <Pressable
              accessibilityRole="button"
              onPress={onPressSecondary}
              style={[
                styles.secondaryLink,
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                {secondaryLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </LinearGradient>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, SPACING.sm) + 10,
            backgroundColor: isAuthenticated ? colors.background : skyGradient[0],
          },
        ]}
      >
        <View style={styles.topBarInner}>
          <View style={styles.titleRow}>
            {showBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kembali"
                onPress={() => {
                  if (router.canGoBack()) router.back();
                  else router.replace('/(tabs)');
                }}
                style={({ pressed }) => [
                  styles.backBtn,
                  {
                    backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2.1} />
              </Pressable>
            ) : null}
            <Text
              style={[
                styles.pageTitle,
                showBack ? styles.pageTitleWithBack : undefined,
                { color: colors.textPrimary },
              ]}
              accessibilityRole="header"
            >
              {t.tickets.title}
            </Text>
          </View>

          {isAuthenticated ? (
            <View
              style={[
                styles.segmentBar,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              {(
                [
                  ['upcoming', t.tickets.tabUpcoming],
                  ['past', t.tickets.tabPast],
                  ['orders', t.tickets.tabOrders],
                ] as const
              ).map(([key, label]) => {
                const active = tab === key;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => setTab(key)}
                    style={[
                      styles.segmentItem,
                      active ? { backgroundColor: colors.navActiveBg } : undefined,
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Text
                      style={[
                        TYPOGRAPHY.captionMedium,
                        { color: active ? '#FFFFFF' : colors.textSecondary },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </View>

      {!isAuthenticated ? (
        <ScrollView
          contentContainerStyle={[
            styles.emptyScroll,
            { paddingBottom: bottomClearance },
          ]}
        >
          {renderMascotEmpty({
            image: TICKET_MASCOTS.signIn,
            title: locale === 'en' ? 'You are not signed in yet' : 'Kamu belum masuk akun',
            subtitle:
              locale === 'en'
                ? 'Sign in first so all your event tickets and orders stay synced right here.'
                : 'Silakan masuk dulu agar semua e-ticket dan pesanan event kamu tampil di sini.',
            ctaLabel: locale === 'en' ? 'Sign In' : 'Masuk ke Akun',
            ctaIcon: <LogIn size={18} color="#FFFFFF" strokeWidth={2.1} />,
            onPressCta: () => {
              setIntendedPath(showBack ? '/my-tickets' : '/(tabs)/tickets');
              router.push('/auth/login');
            },
            secondaryLabel: locale === 'en' ? 'Create new account' : 'Belum punya akun? Daftar',
            onPressSecondary: () => router.push('/auth/register'),
          })}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: bottomClearance },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={activeQuery.isRefetching}
              onRefresh={() => void activeQuery.refetch()}
              tintColor={colors.brandPrimary}
            />
          }
        >
          <View style={styles.maxWrap}>
            {activeQuery.isLoading ? (
              <ListSkeleton count={3} />
            ) : activeQuery.isError ? (
              <ErrorState error={activeQuery.error} onRetry={() => void activeQuery.refetch()} />
            ) : tab === 'orders' ? (
              (ordersQuery.data?.data ?? []).length === 0 ? (
                <View style={styles.inlineMascotCard}>
                  {renderMascotEmpty({
                    image: TICKET_MASCOTS.orders,
                    title: locale === 'en' ? 'No orders yet' : 'Belum ada transaksi',
                    subtitle:
                      locale === 'en'
                        ? 'Your ticket purchases and payment history will show up here.'
                        : 'Riwayat pembelian tiket kamu akan tampil otomatis di sini.',
                    ctaLabel: locale === 'en' ? 'Explore Events' : 'Jelajah Event',
                    ctaIcon: <Compass size={18} color="#FFFFFF" strokeWidth={2.1} />,
                    onPressCta: () => router.push('/(tabs)/explore'),
                  })}
                </View>
              ) : (
                <View style={styles.sectionStack}>
                  {(ordersQuery.data?.data ?? []).map((order) => {
                    const statusInfo = mapOrderStatus(order.status);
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
                          styles.orderCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            opacity: pressed ? 0.92 : 1,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View style={styles.topRow}>
                          <Text style={[TYPOGRAPHY.captionMedium, styles.tabular, { color: colors.textSecondary }]}>
                            {order.orderCode}
                          </Text>
                          <StatusBadge label={statusInfo.label} tone={statusInfo.tone} />
                        </View>
                        <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]} numberOfLines={2}>
                          {order.event.title}
                        </Text>
                        <View style={styles.topRow}>
                          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}>
                            {formatShortDateTime(order.createdAt)} • {order.ticketCount} tiket
                          </Text>
                          <Text style={[TYPOGRAPHY.bodyMedium, styles.tabular, { color: colors.brandPrimary }]}>
                            {formatIdr(order.total, t.common.free)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )
            ) : (() => {
              const tickets =
                tab === 'upcoming'
                  ? (upcomingQuery.data?.data ?? [])
                  : (pastQuery.data?.data ?? []);
              if (tickets.length === 0) {
                return (
                  <View style={styles.inlineMascotCard}>
                    {renderMascotEmpty({
                      image: TICKET_MASCOTS[tab],
                      title:
                        tab === 'upcoming'
                          ? locale === 'en'
                            ? 'No active tickets yet'
                            : 'Belum ada tiket aktif'
                          : locale === 'en'
                            ? 'No past tickets yet'
                            : 'Belum ada riwayat tiket',
                      subtitle:
                        tab === 'upcoming'
                          ? locale === 'en'
                            ? 'All your event tickets from Gofest will appear right here.'
                            : 'Semua tiket dari event yang kamu pesan di Gofest akan muncul di sini.'
                          : locale === 'en'
                            ? 'Tickets from events you attended will be stored here.'
                            : 'Tiket dari acara yang sudah selesai akan tersimpan di sini.',
                      ctaLabel: locale === 'en' ? 'Explore Events' : 'Cari Event',
                      ctaIcon: <Compass size={18} color="#FFFFFF" strokeWidth={2.1} />,
                      onPressCta: () => router.push('/(tabs)/explore'),
                    })}
                  </View>
                );
              }
              return (
                <View style={styles.sectionStack}>
                  {tickets.map((ticket) => {
                    const statusInfo = mapTicketStatus(ticket.status);
                    return (
                      <Pressable
                        key={ticket.id}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: '/tickets/[ticketCode]',
                            params: { ticketCode: ticket.ticketCode },
                          })
                        }
                        style={({ pressed }) => [
                          styles.ticketCard,
                          {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                            opacity: pressed ? 0.92 : 1,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View style={styles.topRow}>
                          <View style={styles.cardHeaderRow}>
                            <TicketIcon size={16} color={colors.brandPrimary} strokeWidth={2} />
                            <Text style={[TYPOGRAPHY.captionMedium, { color: colors.brandPrimary }]}>
                              {ticket.ticketType.name}
                            </Text>
                          </View>
                          <StatusBadge label={statusInfo.label} tone={statusInfo.tone} />
                        </View>
                        <Text style={[TYPOGRAPHY.h3, { color: colors.textPrimary }]} numberOfLines={2}>
                          {ticket.event.title}
                        </Text>
                        <View style={styles.cardHeaderRow}>
                          <CalendarDays size={14} color={colors.textSecondary} strokeWidth={1.9} />
                          <Text style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]} numberOfLines={1}>
                            {formatEventDateRange(
                              ticket.event.startsAt,
                              ticket.event.endsAt,
                              ticket.event.timezone,
                              locale,
                            )}
                          </Text>
                        </View>
                        <View style={[styles.stubFooter, { borderTopColor: colors.border }]}>
                          <Text style={[TYPOGRAPHY.captionMedium, { color: colors.textSecondary }]}>
                            {ticket.holderName} • {ticket.ticketCode}
                          </Text>
                          <Text style={[TYPOGRAPHY.label, { color: colors.brandPrimary }]}>
                            Buka QR
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })()}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: {
    paddingBottom: SPACING.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageTitle: {
    marginStart: SPACING.sm,
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  pageTitleWithBack: {
    marginStart: 0,
    fontSize: 22,
    lineHeight: 28,
  },
  topBarInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
    gap: SPACING.md,
  },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyScroll: {
    flexGrow: 1,
  },
  mascotStage: {
    flex: 1,
    minHeight: 460,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
  },
  inlineMascotCard: {
    borderRadius: 28,
    overflow: 'hidden',
  },
  mascotInner: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  mascot: {
    width: '100%',
    maxWidth: 260,
    height: 196,
    marginBottom: SPACING.sm,
  },
  emptyHeadline: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 23,
    lineHeight: 30,
    letterSpacing: -0.45,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: SPACING.md,
  },
  emptyCtaWrap: {
    width: '100%',
    maxWidth: 256,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  secondaryLink: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  scroll: { padding: SPACING.base },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: SPACING.base,
  },
  sectionStack: { gap: SPACING.md },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orderCard: {
    padding: SPACING.lg,
    borderRadius: 24,
    borderWidth: 1,
    gap: SPACING.sm,
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  ticketCard: {
    padding: SPACING.lg,
    borderRadius: 24,
    borderWidth: 1,
    gap: SPACING.sm,
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  stubFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.sm,
    marginTop: 4,
    borderTopWidth: 1,
    borderStyle: 'dashed',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
