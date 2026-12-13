import React, { useEffect, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { ExternalLink, Globe, LogOut } from 'lucide-react-native';
import { resolveWebPortalUrl } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import {
  getWebOnlyRoleLabel,
  getWebPortalPathForRole,
  type WebOnlyRoleKey,
} from '@/auth/role-policy';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { BrandLogo } from '@/components/ui/BrandLogo';

const WEB_PORTAL_MASCOT = require('@/assets/images/gofest-otter-web-portal.webp');

export function WebOnlyRoleScreen() {
  const insets = useSafeAreaInsets();
  const { colors, resolvedScheme, reduceMotion } = useAppTheme();
  const { locale, setLocale } = useI18n();
  const { user, webOnlyRole, signOut } = useAuth();
  const { showToast } = useToast();
  const [signingOut, setSigningOut] = useState(false);
  const [openingWeb, setOpeningWeb] = useState(false);

  const entryY = useSharedValue(reduceMotion ? 0 : 28);
  const entryOpacity = useSharedValue(reduceMotion ? 1 : 0);
  const mascotScale = useSharedValue(reduceMotion ? 1 : 0.9);

  useEffect(() => {
    if (reduceMotion) return;
    entryOpacity.value = withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) });
    entryY.value = withSpring(0, { damping: 22, stiffness: 240, mass: 0.85 });
    mascotScale.value = withSpring(1, { damping: 18, stiffness: 220, mass: 0.8 });
  }, [entryOpacity, entryY, mascotScale, reduceMotion]);

  const cardAnim = useAnimatedStyle(() => ({
    opacity: entryOpacity.value,
    transform: [{ translateY: entryY.value }],
  }));

  const mascotAnim = useAnimatedStyle(() => ({
    transform: [{ scale: mascotScale.value }],
  }));

  const role: WebOnlyRoleKey = webOnlyRole ?? 'ORGANIZER';
  const roleLabel = getWebOnlyRoleLabel(role, locale);
  const webUrl = resolveWebPortalUrl(getWebPortalPathForRole(role));
  const isDark = resolvedScheme === 'dark';

  const handleOpenWeb = async () => {
    if (!webUrl) {
      showToast(
        locale === 'id'
          ? 'Alamat Gofest Web belum tersedia.'
          : 'The Gofest Web address is unavailable.',
        'warning',
      );
      return;
    }
    setOpeningWeb(true);
    try {
      if (Platform.OS === 'web') {
        await Linking.openURL(webUrl);
      } else {
        await WebBrowser.openBrowserAsync(webUrl);
      }
    } catch {
      try {
        await Linking.openURL(webUrl);
      } catch {
        showToast(
          locale === 'id'
            ? 'Tidak dapat membuka browser secara otomatis. Akses langsung melalui browser web.'
            : 'Unable to open browser automatically. Please open Gofest Web directly.',
          'error',
        );
      }
    } finally {
      setOpeningWeb(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      showToast(
        locale === 'id'
          ? 'Berhasil keluar. Silakan masuk dengan akun pembeli atau petugas check-in.'
          : 'Signed out. Please sign in with a customer or check-in staff account.',
        'info',
      );
    } finally {
      setSigningOut(false);
    }
  };

  const stageGradient: [string, string, string] = isDark
    ? ['#0E172A', '#111D35', '#0E131D']
    : ['#E8F1FF', '#F3F7FF', '#F4F6FA'];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <LinearGradient colors={stageGradient} style={StyleSheet.absoluteFill} />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingTop: Math.max(insets.top, 16) + 12,
            paddingBottom: Math.max(insets.bottom, 20) + 24,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.maxWrap}>
          {/* Top Bar: Brand + Language Toggle */}
          <View style={styles.topBar}>
            <BrandLogo height={30} pillBackground={isDark} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ubah bahasa"
              onPress={() => setLocale(locale === 'id' ? 'en' : 'id')}
              style={({ pressed }) => [
                styles.langChip,
                {
                  backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                  borderColor: colors.border,
                },
              ]}
            >
              <Globe size={15} color={colors.brandPrimary} strokeWidth={2} />
              <Text style={[styles.langText, { color: colors.textPrimary }]}>
                {locale.toUpperCase()}
              </Text>
            </Pressable>
          </View>

          <Animated.View style={[styles.heroContent, cardAnim]}>
            {/* Mascot Showcase */}
            <Animated.View style={[styles.mascotStage, mascotAnim]}>
              <View
                style={[
                  styles.mascotAura,
                  {
                    backgroundColor: isDark
                      ? 'rgba(59, 130, 246, 0.14)'
                      : 'rgba(11, 99, 246, 0.08)',
                  },
                ]}
              >
                <Image
                  source={WEB_PORTAL_MASCOT}
                  resizeMode="contain"
                  accessibilityLabel="Maskot Gofest Profesional"
                  style={styles.mascotImage}
                />
              </View>
            </Animated.View>

            <Text
              style={[styles.headline, { color: colors.textPrimary }]}
              accessibilityRole="header"
            >
              {locale === 'id' ? `Kamu masuk sebagai ${roleLabel}` : `Signed in as ${roleLabel}`}
            </Text>

            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {locale === 'id'
                ? 'Lanjutkan di Gofest Web untuk mengelola akun ini.'
                : 'Continue on Gofest Web to manage this account.'}
            </Text>

            {/* Logged-in Account Card */}
            {user ? (
              <View
                style={[
                  styles.accountCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                  Platform.OS === 'web'
                    ? ({
                        boxShadow: isDark
                          ? '0 10px 28px rgba(0, 0, 0, 0.32)'
                          : '0 10px 28px rgba(15, 23, 42, 0.06)',
                      } as unknown as ViewStyle)
                    : styles.cardShadow,
                ]}
              >
                <View style={[styles.avatarCircle, { backgroundColor: colors.brandPrimary }]}>
                  <Text style={styles.avatarInitial}>{user.name.slice(0, 1).toUpperCase()}</Text>
                </View>
                <View style={styles.accountMeta}>
                  <Text
                    style={[styles.accountName, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {user.name}
                  </Text>
                  <Text
                    style={[TYPOGRAPHY.caption, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {user.email}
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Actions */}
            <View style={styles.actionsStack}>
              <AppButton
                label={locale === 'id' ? 'Buka Gofest Web' : 'Open Gofest Web'}
                icon={<ExternalLink size={18} color="#FFFFFF" strokeWidth={2.1} />}
                loading={openingWeb}
                onPress={() => void handleOpenWeb()}
                fullWidth
              />
              <AppButton
                label={locale === 'id' ? 'Keluar & Ganti Akun' : 'Sign Out & Switch Account'}
                variant="outline"
                icon={<LogOut size={17} color={colors.textPrimary} strokeWidth={2} />}
                loading={signingOut}
                onPress={() => void handleSignOut()}
                fullWidth
              />
            </View>

          </Animated.View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    justifyContent: 'center',
  },
  maxWrap: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    flex: 1,
    justifyContent: 'space-between',
    gap: SPACING.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  langChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
  },
  langText: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  heroContent: {
    alignItems: 'center',
    marginVertical: 'auto',
    paddingVertical: SPACING.base,
  },
  mascotStage: {
    marginBottom: SPACING.lg,
  },
  mascotAura: {
    width: 214,
    height: 214,
    borderRadius: 107,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  mascotImage: {
    width: 186,
    height: 186,
  },
  headline: {
    fontFamily: FONT_FAMILY.extrabold,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  description: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 350,
    marginBottom: SPACING.lg,
  },
  accountCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: SPACING.lg,
  },
  cardShadow: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 4,
  },
  avatarCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 18,
    color: '#FFFFFF',
  },
  accountMeta: {
    flex: 1,
    gap: 2,
  },
  accountName: {
    fontFamily: FONT_FAMILY.bold,
    fontSize: 15,
    lineHeight: 20,
  },
  actionsStack: {
    width: '100%',
    gap: 12,
  },
});
