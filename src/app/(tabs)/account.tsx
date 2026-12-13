import React, { useState } from 'react';
import {
  Image as RNImage,
  Platform,
  Pressable,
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
import {
  ArrowUpRight,
  ChevronRight,
  FileText,
  HelpCircle,
  KeyRound,
  Languages,
  LogOut,
  Moon,
  Receipt,
  Shield,
  Sun,
  Ticket,
  User as UserIcon,
} from 'lucide-react-native';
import { accountApi } from '@/api/endpoints';
import { resolveAssetUrl } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { LanguagePickerSheet, ThemePickerSheet } from '@/components/ui/PreferenceSheets';

const GUEST_MASCOT = require('@/assets/images/gofest-otter-welcome.webp');

interface UnifiedRowItem {
  key: string;
  label: string;
  value?: string;
  icon: React.ReactNode;
  onPress: () => void;
}

export default function AccountTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme, preference } = useAppTheme();
  const { locale, t } = useI18n();
  const { user, isAuthenticated, signOut } = useAuth();
  const { showToast } = useToast();

  const [languageSheetOpen, setLanguageSheetOpen] = useState(false);
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [logoutSheet, setLogoutSheet] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const dashboardQuery = useQuery({
    queryKey: ['account', 'dashboard'],
    queryFn: () => accountApi.getDashboard(),
    enabled: isAuthenticated,
  });

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutSheet(false);
      showToast(
        locale === 'id' ? 'Anda telah keluar dari akun.' : 'You have signed out.',
        'info',
      );
    } finally {
      setLoggingOut(false);
    }
  };

  const isDark = resolvedScheme === 'dark';
  const isId = locale === 'id';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';
  const rowDividerColor = isDark ? colors.border : 'rgba(20, 33, 70, 0.07)';
  const iconColor = isDark ? '#E2E8F0' : '#142146';
  const avatarUrl = resolveAssetUrl(user?.avatarKey);
  const summary = dashboardQuery.data?.summary;

  const languageValue = isId ? 'Bahasa Indonesia' : 'English';
  const themeValue =
    preference === 'light'
      ? isId
        ? 'Terang'
        : 'Light'
      : preference === 'dark'
        ? isId
          ? 'Gelap'
          : 'Dark'
        : isId
          ? 'Sistem'
          : 'System';

  const unifiedRows: UnifiedRowItem[] = [
    ...(isAuthenticated
      ? [
          {
            key: 'profile',
            label: t.account.profileRow,
            icon: <UserIcon size={20} color={iconColor} strokeWidth={1.85} />,
            onPress: () => router.push('/account/profile'),
          },
          {
            key: 'change-password',
            label: t.account.changePasswordRow,
            icon: <KeyRound size={20} color={iconColor} strokeWidth={1.85} />,
            onPress: () => router.push('/account/change-password'),
          },
          {
            key: 'orders',
            label: t.account.ordersRow,
            icon: <Receipt size={20} color={iconColor} strokeWidth={1.85} />,
            onPress: () => router.push('/orders/history'),
          },
          {
            key: 'security',
            label: t.account.securityRow,
            icon: <Shield size={20} color={iconColor} strokeWidth={1.85} />,
            onPress: () => router.push('/account/security'),
          },
        ]
      : []),
    {
      key: 'language',
      label: t.account.languageRow,
      value: languageValue,
      icon: <Languages size={20} color={iconColor} strokeWidth={1.85} />,
      onPress: () => setLanguageSheetOpen(true),
    },
    {
      key: 'theme',
      label: t.account.themeRow,
      value: themeValue,
      icon:
        resolvedScheme === 'dark' ? (
          <Moon size={20} color={iconColor} strokeWidth={1.85} />
        ) : (
          <Sun size={20} color={iconColor} strokeWidth={1.85} />
        ),
      onPress: () => setThemeSheetOpen(true),
    },
    {
      key: 'help',
      label: t.account.helpRow,
      icon: <HelpCircle size={20} color={iconColor} strokeWidth={1.85} />,
      onPress: () => router.push('/account/help'),
    },
    {
      key: 'terms',
      label: t.account.termsRow,
      icon: <FileText size={20} color={iconColor} strokeWidth={1.85} />,
      onPress: () => router.push({ pathname: '/legal/[slug]', params: { slug: 'terms' } }),
    },
    {
      key: 'privacy',
      label: t.account.privacyRow,
      icon: <FileText size={20} color={iconColor} strokeWidth={1.85} />,
      onPress: () => router.push({ pathname: '/legal/[slug]', params: { slug: 'privacy' } }),
    },
  ];

  const formatMetric = (value: number | undefined) =>
    dashboardQuery.isLoading ? '-' : String(value ?? 0);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 54 : SPACING.sm) + 10,
            backgroundColor: colors.background,
          },
        ]}
      >
        <View style={styles.topBarInner}>
          <Text style={[styles.pageTitle, { color: colors.textPrimary }]} accessibilityRole="header">
            {t.account.title}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, SPACING.lg) + LAYOUT.floatingTabBarClearance + 8 },
        ]}
      >
        <View style={styles.maxWrap}>
          {/* Open-Canvas Editorial Profile Header + Direct Action Tiles */}
          {isAuthenticated && user ? (
            <View style={styles.identitySection}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isId ? 'Ubah profil saya' : 'Edit my profile'}
                onPress={() => router.push('/account/profile')}
                style={({ pressed }) => [
                  styles.profileRow,
                  { opacity: pressed ? 0.78 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    contentFit="cover"
                    style={[styles.avatar, { borderColor: cardBorder }]}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatarFallback,
                      {
                        backgroundColor: isDark ? '#243047' : '#111827',
                      },
                    ]}
                  >
                    <Text style={styles.avatarInitial}>
                      {user.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}

                <View style={styles.profileTextCol}>
                  <Text
                    style={[styles.profileName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {user.name}
                  </Text>
                  <Text
                    style={[styles.profileEmail, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {user.email}
                  </Text>
                </View>

                <View
                  style={[
                    styles.editPill,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isDark ? colors.border : 'rgba(20, 33, 70, 0.1)',
                    },
                  ]}
                >
                  <Text style={[styles.editPillText, { color: colors.textPrimary }]}>
                    {isId ? 'Ubah' : 'Edit'}
                  </Text>
                </View>
              </Pressable>

              {/* Clean Two-Tile Tactile Shortcuts */}
              <View style={styles.shortcutGrid}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isId ? 'Buka tiket saya' : 'Open my tickets'}
                  onPress={() => router.push('/my-tickets')}
                  style={({ pressed }) => [
                    styles.shortcutTile,
                    {
                      backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                      borderColor: cardBorder,
                    },
                    Platform.OS === 'web'
                      ? ({
                          cursor: 'pointer',
                          boxShadow: isDark
                            ? '0 6px 20px rgba(0, 0, 0, 0.28)'
                            : '0 4px 16px rgba(20, 33, 70, 0.04)',
                        } as unknown as ViewStyle)
                      : styles.tileShadow,
                  ]}
                >
                  <View style={styles.tileTopRow}>
                    <Ticket size={18} color={iconColor} strokeWidth={1.85} />
                    <ArrowUpRight size={15} color={colors.textTertiary} strokeWidth={2} />
                  </View>
                  <View style={styles.tileBottom}>
                    <Text style={[styles.tileNumber, { color: colors.textPrimary }]}>
                      {formatMetric(summary?.totalTickets)}
                    </Text>
                    <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                      {summary && summary.upcomingEvents > 0
                        ? isId
                          ? `Tiket · ${summary.upcomingEvents} aktif`
                          : `Tickets · ${summary.upcomingEvents} upcoming`
                        : isId
                          ? 'Tiket Saya'
                          : 'My Tickets'}
                    </Text>
                  </View>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isId ? 'Buka riwayat pesanan' : 'Open order history'}
                  onPress={() => router.push('/orders/history')}
                  style={({ pressed }) => [
                    styles.shortcutTile,
                    {
                      backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                      borderColor: cardBorder,
                    },
                    Platform.OS === 'web'
                      ? ({
                          cursor: 'pointer',
                          boxShadow: isDark
                            ? '0 6px 20px rgba(0, 0, 0, 0.28)'
                            : '0 4px 16px rgba(20, 33, 70, 0.04)',
                        } as unknown as ViewStyle)
                      : styles.tileShadow,
                  ]}
                >
                  <View style={styles.tileTopRow}>
                    <Receipt size={18} color={iconColor} strokeWidth={1.85} />
                    <ArrowUpRight size={15} color={colors.textTertiary} strokeWidth={2} />
                  </View>
                  <View style={styles.tileBottom}>
                    <Text style={[styles.tileNumber, { color: colors.textPrimary }]}>
                      {formatMetric(summary?.totalOrders)}
                    </Text>
                    <Text style={[styles.tileLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                      {isId ? 'Pesanan' : 'Orders'}
                    </Text>
                  </View>
                </Pressable>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.guestCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: cardBorder,
                },
                Platform.OS === 'web'
                  ? ({
                      boxShadow: isDark
                        ? '0 10px 28px rgba(0, 0, 0, 0.34)'
                        : '0 8px 24px rgba(20, 33, 70, 0.05)',
                    } as unknown as ViewStyle)
                  : styles.cardShadow,
              ]}
            >
              <View style={styles.guestTop}>
                <View style={[styles.guestMascotWrap, { backgroundColor: colors.surfaceSubtle }]}>
                  <RNImage
                    source={GUEST_MASCOT}
                    resizeMode="contain"
                    accessible={false}
                    style={styles.guestMascot}
                  />
                </View>
                <View style={styles.guestCopy}>
                  <Text style={[styles.guestTitle, { color: colors.textPrimary }]}>
                    {t.account.guestHeadline}
                  </Text>
                  <Text style={[styles.guestDesc, { color: colors.textSecondary }]}>
                    {t.account.guestDesc}
                  </Text>
                </View>
              </View>
              <View style={styles.guestActions}>
                <AppButton
                  label={t.auth.loginCta}
                  onPress={() => router.push('/auth/login')}
                  style={styles.halfBtn}
                />
                <AppButton
                  label={isId ? 'Daftar Akun' : 'Sign Up'}
                  variant="outline"
                  onPress={() => router.push('/auth/register')}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          )}

          {/* Unified, Minimalist Single Card Menu */}
          <View
            style={[
              styles.unifiedCard,
              {
                backgroundColor: colors.surface,
                borderColor: cardBorder,
              },
              Platform.OS === 'web'
                ? ({
                    boxShadow: isDark
                      ? '0 10px 28px rgba(0, 0, 0, 0.34)'
                      : '0 8px 24px rgba(20, 33, 70, 0.05)',
                  } as unknown as ViewStyle)
                : styles.cardShadow,
            ]}
          >
            {unifiedRows.map((item, idx) => {
              const isLast = idx === unifiedRows.length - 1;
              return (
                <View key={item.key}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    onPress={item.onPress}
                    style={({ pressed }) => [
                      styles.menuRow,
                      {
                        backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <View style={styles.iconSlot}>{item.icon}</View>
                    <Text
                      style={[styles.rowLabel, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {item.label}
                    </Text>
                    {item.value ? (
                      <Text
                        style={[styles.rowValue, { color: colors.textSecondary }]}
                        numberOfLines={1}
                      >
                        {item.value}
                      </Text>
                    ) : null}
                    <ChevronRight size={17} color={colors.textTertiary} strokeWidth={1.9} />
                  </Pressable>
                  {!isLast ? (
                    <View style={[styles.rowDivider, { backgroundColor: rowDividerColor }]} />
                  ) : null}
                </View>
              );
            })}
          </View>

          {isAuthenticated ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.account.logoutCta}
              onPress={() => setLogoutSheet(true)}
              style={({ pressed }) => [
                styles.logoutCard,
                {
                  backgroundColor: pressed ? colors.dangerBg : colors.surface,
                  borderColor: isDark ? 'rgba(248, 113, 113, 0.24)' : 'rgba(186, 37, 50, 0.16)',
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <LogOut size={18} color={colors.danger} strokeWidth={2} />
              <Text style={[styles.logoutLabel, { color: colors.danger }]}>
                {t.account.logoutCta}
              </Text>
            </Pressable>
          ) : null}

          <Text style={[styles.versionCaption, { color: colors.textTertiary }]}>
            Gofest Mobile v1.0.0
          </Text>
        </View>
      </ScrollView>

      <LanguagePickerSheet
        visible={languageSheetOpen}
        onClose={() => setLanguageSheetOpen(false)}
      />

      <ThemePickerSheet visible={themeSheetOpen} onClose={() => setThemeSheetOpen(false)} />

      <BottomSheetModal
        visible={logoutSheet}
        title={t.account.logoutConfirmTitle}
        onClose={() => setLogoutSheet(false)}
        footer={
          <View style={styles.guestActions}>
            <AppButton
              label={t.common.cancel}
              variant="outline"
              onPress={() => setLogoutSheet(false)}
              style={styles.halfBtn}
            />
            <AppButton
              label={t.account.logoutCta}
              variant="danger"
              loading={loggingOut}
              onPress={() => void handleLogout()}
              style={styles.halfBtn}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          {t.account.logoutConfirmDesc}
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
    paddingBottom: SPACING.xs,
  },
  topBarInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.lg,
  },
  pageTitle: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.65,
  },
  scroll: {
    paddingHorizontal: SPACING.base,
    paddingTop: SPACING.sm,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: 18,
  },
  identitySection: {
    gap: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 1,
  },
  avatarFallback: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 22,
    color: '#FFFFFF',
  },
  profileTextCol: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
  },
  profileEmail: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 18,
  },
  editPill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPillText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13,
  },
  shortcutGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  shortcutTile: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 16,
  },
  tileShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  tileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileBottom: {
    gap: 2,
  },
  tileNumber: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  tileLabel: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12.5,
    lineHeight: 17,
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  guestCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 18,
    gap: 16,
  },
  guestTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  guestMascotWrap: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
  },
  guestMascot: {
    width: 56,
    height: 56,
  },
  guestCopy: {
    flex: 1,
    gap: 4,
  },
  guestTitle: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.25,
  },
  guestDesc: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 19,
  },
  guestActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    width: '100%',
  },
  halfBtn: {
    flex: 1,
  },
  unifiedCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    minHeight: 58,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    fontFamily: FONT_FAMILY.medium,
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.15,
  },
  rowValue: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 13.5,
    lineHeight: 18,
    maxWidth: 135,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 18,
  },
  logoutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 54,
    borderRadius: 18,
    borderWidth: 1,
  },
  logoutLabel: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15,
  },
  versionCaption: {
    fontFamily: FONT_FAMILY.medium,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
});
