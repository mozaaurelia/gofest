import React, { useMemo, useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarDays, LogOut, MapPin, QrCode } from 'lucide-react-native';
import { resolveAssetUrl } from '@/api/client';
import { staffApi } from '@/api/endpoints';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatEventDateRange, mapEventStatus } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { EmptyState, ErrorState, ListSkeleton, NoAccessState } from '@/components/ui/ScreenState';

function extractDateBadge(iso: string, timezone: string, locale: 'id' | 'en') {
  try {
    const date = new Date(iso);
    const day = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
      day: '2-digit',
      timeZone: timezone || 'Asia/Jakarta',
    }).format(date);
    const month = new Intl.DateTimeFormat(locale === 'id' ? 'id-ID' : 'en-US', {
      month: 'short',
      timeZone: timezone || 'Asia/Jakarta',
    })
      .format(date)
      .replace('.', '')
      .toUpperCase();
    return { day, month };
  } catch {
    return null;
  }
}

export default function StaffEventsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale, t } = useI18n();
  const { user, isAuthenticated, isStaffOnly, setIntendedPath, signOut } = useAuth();
  const { showToast } = useToast();

  const [logoutSheet, setLogoutSheet] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isId = locale === 'id';

  const eventsQuery = useQuery({
    queryKey: ['staff', 'events'],
    queryFn: () => staffApi.listEvents(),
    enabled: isAuthenticated,
  });

  const [mountTime] = useState(() => Date.now());

  const sortedEvents = useMemo(() => {
    const items = [...(eventsQuery.data?.events ?? [])];
    const priority = (e: (typeof items)[number]) => {
      const start = new Date(e.startsAt).getTime();
      const end = new Date(e.endsAt).getTime();
      if (e.status === 'PUBLISHED' && start <= mountTime && mountTime <= end) return 0;
      if (e.status === 'PUBLISHED' && start > mountTime) return 1;
      return 2;
    };
    return items.sort((a, b) => {
      const diff = priority(a) - priority(b);
      if (diff !== 0) return diff;
      return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    });
  }, [eventsQuery.data?.events, mountTime]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutSheet(false);
      showToast(
        isId
          ? 'Anda telah keluar dari akun petugas check-in.'
          : 'You have signed out of the check-in staff account.',
        'info',
      );
      router.replace('/(tabs)');
    } finally {
      setLoggingOut(false);
    }
  };

  const isDark = resolvedScheme === 'dark';
  const topPadding = Math.max(insets.top, Platform.OS === 'ios' ? 54 : 16) + 12;
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.07)';

  if (!isAuthenticated) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={[styles.topBar, { paddingTop: topPadding }]}>
          <View style={styles.topBarInner}>
            <BrandLogo height={36} pillBackground={isDark} />
          </View>
        </View>
        <View style={styles.pad}>
          <NoAccessState
            title={isId ? 'Perlu masuk akun petugas' : 'Staff sign-in required'}
            description={
              isId
                ? 'Masuk dengan akun yang ditugaskan penyelenggara untuk melakukan check-in tiket.'
                : 'Sign in with an organizer-assigned staff account to scan tickets.'
            }
            actionLabel={isId ? 'Masuk' : 'Sign In'}
            onAction={() => {
              setIntendedPath('/staff');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Clean Borderless Single-Row Top Bar */}
      <View style={[styles.topBar, { paddingTop: topPadding }]}>
        <View style={styles.topBarInner}>
          <BrandLogo height={36} pillBackground={isDark} />

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isId ? 'Keluar akun petugas' : 'Sign out staff account'}
            onPress={() => setLogoutSheet(true)}
            style={({ pressed }) => [
              styles.logoutBtn,
              {
                backgroundColor: pressed ? colors.dangerBg : colors.surface,
                borderColor: cardBorder,
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                : undefined,
            ]}
          >
            <LogOut size={15} color={colors.danger} strokeWidth={2.1} />
            <Text style={[styles.logoutBtnText, { color: colors.danger }]}>
              {isId ? 'Keluar' : 'Sign Out'}
            </Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + 36 },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={eventsQuery.isRefetching}
            onRefresh={() => void eventsQuery.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {/* Open-Canvas Focused Operational Heading */}
          <View style={styles.headerBlock}>
            {user ? (
              <Text style={[styles.staffContext, { color: colors.textSecondary }]} numberOfLines={1}>
                {t.staff.title} · {user.name}
              </Text>
            ) : null}
            <View style={styles.titleRow}>
              <Text
                style={[styles.pageTitle, { color: colors.textPrimary }]}
                accessibilityRole="header"
              >
                {t.staff.assignedEvents}
              </Text>
              {!eventsQuery.isLoading ? (
                <Text style={[styles.countMeta, { color: colors.textTertiary }]}>
                  {sortedEvents.length} {isId ? 'acara' : 'events'}
                </Text>
              ) : null}
            </View>
          </View>

          {eventsQuery.isLoading ? (
            <ListSkeleton count={2} />
          ) : eventsQuery.isError ? (
            <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} />
          ) : sortedEvents.length === 0 ? (
            <EmptyState
              title={t.staff.noEventsTitle}
              description={t.staff.noEventsDesc}
              actionLabel={
                isStaffOnly ? (isId ? 'Muat Ulang' : 'Reload') : isId ? 'Kembali' : 'Back'
              }
              onAction={() => {
                if (isStaffOnly) {
                  void eventsQuery.refetch();
                } else {
                  router.replace('/(tabs)/account');
                }
              }}
            />
          ) : (
            <View style={styles.eventStack}>
              {sortedEvents.map((event) => {
                const issued = event.ticketCounts.valid + event.ticketCounts.checkedIn;
                const pct =
                  issued > 0 ? Math.round((event.ticketCounts.checkedIn / issued) * 100) : 0;
                const startMs = new Date(event.startsAt).getTime();
                const endMs = new Date(event.endsAt).getTime();
                const isLive =
                  event.status === 'PUBLISHED' && startMs <= mountTime && mountTime <= endMs;
                const evStatus = mapEventStatus(event.status);
                const coverUrl = resolveAssetUrl(event.coverKey ?? event.coverImageKey);
                const dateBadge = extractDateBadge(event.startsAt, event.timezone, locale);

                const openScanner = () =>
                  router.push({
                    pathname: '/staff/scanner/[eventId]',
                    params: { eventId: event.id },
                  });

                return (
                  <View
                    key={event.id}
                    style={[
                      styles.eventCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: cardBorder,
                      },
                      Platform.OS === 'web'
                        ? ({
                            boxShadow: isDark
                              ? '0 12px 30px rgba(0, 0, 0, 0.36)'
                              : '0 10px 28px rgba(15, 23, 42, 0.06)',
                          } as unknown as ViewStyle)
                        : styles.cardShadow,
                    ]}
                  >
                    {/* Event Poster Banner with Crisp Status + Date Stamp */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${event.title}, ${isId ? 'buka pemindai' : 'open scanner'}`}
                      onPress={openScanner}
                      style={styles.bannerWrap}
                    >
                      {coverUrl ? (
                        <Image
                          source={{ uri: coverUrl }}
                          contentFit="cover"
                          transition={180}
                          style={styles.bannerImg}
                        />
                      ) : (
                        <View style={styles.bannerFallback}>
                          <Text style={styles.bannerOrgFallback} numberOfLines={1}>
                            {event.organizer.organizationName.toUpperCase()}
                          </Text>
                        </View>
                      )}

                      <LinearGradient
                        colors={['rgba(10, 15, 28, 0.25)', 'rgba(10, 15, 28, 0.08)', 'rgba(10, 15, 28, 0.62)']}
                        locations={[0, 0.45, 1]}
                        style={StyleSheet.absoluteFill}
                      />

                      <View style={styles.bannerTopBar}>
                        <View style={styles.liveChip}>
                          <View
                            style={[
                              styles.statusDot,
                              {
                                backgroundColor: isLive
                                  ? '#34D399'
                                  : event.status === 'PUBLISHED'
                                    ? '#60A5FA'
                                    : '#94A3B8',
                              },
                            ]}
                          />
                          <Text style={styles.liveChipText}>
                            {isLive ? (isId ? 'Berlangsung' : 'Live') : evStatus.label}
                          </Text>
                        </View>

                        {dateBadge ? (
                          <View style={styles.dateStamp}>
                            <Text style={styles.dateStampDay}>{dateBadge.day}</Text>
                            <Text style={styles.dateStampMonth}>{dateBadge.month}</Text>
                          </View>
                        ) : null}
                      </View>
                    </Pressable>

                    {/* Operational Body */}
                    <View style={styles.cardBody}>
                      <View style={styles.titleStack}>
                        <Text
                          style={[styles.organizerMeta, { color: colors.textSecondary }]}
                          numberOfLines={1}
                        >
                          {event.organizer.organizationName}
                        </Text>
                        <Text
                          style={[styles.eventTitle, { color: colors.textPrimary }]}
                          numberOfLines={2}
                        >
                          {event.title}
                        </Text>
                      </View>

                      <View style={styles.metaList}>
                        <View style={styles.metaItem}>
                          <CalendarDays size={14} color={colors.textTertiary} strokeWidth={1.9} />
                          <Text
                            style={[styles.metaText, { color: colors.textSecondary }]}
                            numberOfLines={1}
                          >
                            {formatEventDateRange(
                              event.startsAt,
                              event.endsAt,
                              event.timezone,
                              locale,
                            )}
                          </Text>
                        </View>

                        {event.venueName ? (
                          <View style={styles.metaItem}>
                            <MapPin size={14} color={colors.textTertiary} strokeWidth={1.9} />
                            <Text
                              style={[styles.metaText, { color: colors.textSecondary }]}
                              numberOfLines={1}
                            >
                              {event.venueName}
                              {event.city ? `, ${event.city}` : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Clean Inline Attendance Meter */}
                      <View style={[styles.meterSection, { borderTopColor: colors.border }]}>
                        <View style={styles.meterRow}>
                          <View style={styles.meterNumbers}>
                            <Text style={[styles.meterCount, { color: colors.textPrimary }]}>
                              {event.ticketCounts.checkedIn}
                            </Text>
                            <Text style={[styles.meterTotal, { color: colors.textSecondary }]}>
                              / {issued} {isId ? 'hadir' : 'checked in'}
                            </Text>
                          </View>
                          <Text style={[styles.meterPct, { color: colors.textSecondary }]}>
                            {pct}%
                          </Text>
                        </View>

                        <View
                          style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}
                        >
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: colors.brandPrimary,
                              },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Direct Primary Gate Action */}
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          isId
                            ? `Mulai pindai QR untuk ${event.title}`
                            : `Start QR scan for ${event.title}`
                        }
                        onPress={openScanner}
                        style={({ pressed }) => [
                          styles.scanButton,
                          {
                            backgroundColor: isDark
                              ? pressed
                                ? colors.brandPressed
                                : colors.brandPrimary
                              : pressed
                                ? '#1E293B'
                                : '#111827',
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <QrCode size={18} color="#FFFFFF" strokeWidth={2.1} />
                        <Text style={styles.scanButtonText}>
                          {isId ? 'Mulai Pindai QR' : 'Start QR Scanner'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}

          {user ? (
            <Text style={[styles.footerCaption, { color: colors.textTertiary }]}>
              {isId ? 'Masuk sebagai ' : 'Signed in as '}
              {user.email}
            </Text>
          ) : null}
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={logoutSheet}
        title={isId ? 'Keluar dari akun petugas?' : 'Sign out from staff account?'}
        onClose={() => setLogoutSheet(false)}
        footer={
          <View style={styles.sheetFooter}>
            <AppButton
              label={isId ? 'Batal' : 'Cancel'}
              variant="outline"
              onPress={() => setLogoutSheet(false)}
              style={styles.halfBtn}
            />
            <AppButton
              label={isId ? 'Keluar' : 'Sign Out'}
              variant="danger"
              loading={loggingOut}
              onPress={() => void handleLogout()}
              style={styles.halfBtn}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          {isId
            ? 'Sesi petugas check-in pada perangkat ini akan diakhiri. Anda dapat masuk kembali kapan saja.'
            : 'Your check-in staff session on this device will end. You can sign in again anytime.'}
        </Text>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  topBar: {
    paddingBottom: 10,
  },
  topBarInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
  },
  logoutBtnText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13,
  },
  pad: {
    padding: SPACING.lg,
    maxWidth: LAYOUT.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  scroll: {
    paddingHorizontal: SPACING.base,
    paddingTop: 10,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: 18,
  },
  headerBlock: {
    paddingHorizontal: 4,
    gap: 4,
  },
  staffContext: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13.5,
    lineHeight: 18,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.6,
  },
  countMeta: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  eventStack: {
    gap: 18,
  },
  eventCard: {
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },
  bannerWrap: {
    width: '100%',
    height: 148,
    position: 'relative',
    backgroundColor: '#151C2C',
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  bannerFallback: {
    flex: 1,
    backgroundColor: '#151C2C',
    alignItems: 'flex-start',
    justifyContent: 'flex-end',
    padding: 16,
  },
  bannerOrgFallback: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: 'rgba(255, 255, 255, 0.5)',
  },
  bannerTopBar: {
    position: 'absolute',
    top: 14,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  liveChipText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12,
    color: '#FFFFFF',
  },
  dateStamp: {
    width: 46,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateStampDay: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 17,
    lineHeight: 20,
    color: '#111827',
    fontVariant: ['tabular-nums'],
  },
  dateStampMonth: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 10,
    lineHeight: 13,
    letterSpacing: 0.4,
    color: '#526074',
  },
  cardBody: {
    padding: 18,
    gap: 14,
  },
  titleStack: {
    gap: 3,
  },
  organizerMeta: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  eventTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.35,
  },
  metaList: {
    gap: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  metaText: {
    flex: 1,
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  meterSection: {
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  meterNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
  },
  meterCount: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 21,
    lineHeight: 25,
    fontVariant: ['tabular-nums'],
  },
  meterTotal: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  meterPct: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  scanButton: {
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    marginTop: 2,
  },
  scanButtonText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  footerCaption: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 6,
  },
  sheetFooter: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  halfBtn: {
    flex: 1,
  },
});
