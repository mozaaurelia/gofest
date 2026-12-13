import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, KeyRound, Laptop, LogOut, Smartphone } from 'lucide-react-native';
import { authApi } from '@/api/endpoints';
import { getErrorMessage } from '@/api/client';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { useToast } from '@/store/toast';
import { FONT_FAMILY, LAYOUT, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { formatShortDateTime } from '@/utils/format';
import { AppButton } from '@/components/ui/AppButton';
import { BottomSheetModal } from '@/components/ui/BottomSheetModal';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ErrorState, ListSkeleton, NoAccessState } from '@/components/ui/ScreenState';

export default function AccountSecurityScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, resolvedScheme } = useAppTheme();
  const { locale } = useI18n();
  const { isAuthenticated, signOutAll, setIntendedPath } = useAuth();
  const { showToast } = useToast();
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  const isId = locale === 'id';

  const sessionsQuery = useQuery({
    queryKey: ['sessions'],
    queryFn: () => authApi.listSessions(),
    enabled: isAuthenticated,
  });

  const revokeMutation = useMutation({
    mutationFn: (sessionId: string) => authApi.revokeSession(sessionId),
    onSuccess: () => {
      showToast(
        isId ? 'Sesi perangkat telah dicabut.' : 'Device session has been revoked.',
        'success',
      );
      void queryClient.invalidateQueries({ queryKey: ['sessions'] });
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: () => signOutAll(),
    onSuccess: () => {
      setConfirmLogoutAll(false);
      showToast(
        isId
          ? 'Semua sesi perangkat berhasil dikeluarkan.'
          : 'All active sessions have been signed out.',
        'info',
      );
      router.replace('/(tabs)');
    },
    onError: (err) => {
      showToast(getErrorMessage(err), 'error');
    },
  });

  if (!isAuthenticated) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScreenHeader title={isId ? 'Keamanan & Sesi' : 'Security & Sessions'} />
        <View style={styles.pad}>
          <NoAccessState
            title={isId ? 'Perlu masuk akun' : 'Sign in required'}
            description={
              isId
                ? 'Masuk untuk melihat perangkat yang sedang aktif dan mengubah kata sandi.'
                : 'Sign in to manage active devices and update your password.'
            }
            actionLabel={isId ? 'Masuk' : 'Sign In'}
            onAction={() => {
              setIntendedPath('/account/security');
              router.push('/auth/login');
            }}
          />
        </View>
      </View>
    );
  }

  const isDark = resolvedScheme === 'dark';
  const cardBorder = isDark ? colors.border : 'rgba(20, 33, 70, 0.06)';
  const rowDividerColor = isDark ? colors.border : 'rgba(20, 33, 70, 0.07)';
  const iconColor = isDark ? '#E2E8F0' : '#142146';
  const sessions = sessionsQuery.data?.sessions ?? [];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader title={isId ? 'Keamanan & Sesi Aktif' : 'Security & Active Sessions'} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={sessionsQuery.isRefetching}
            onRefresh={() => void sessionsQuery.refetch()}
            tintColor={colors.brandPrimary}
          />
        }
      >
        <View style={styles.maxWrap}>
          {/* Password Action Card */}
          <View
            style={[
              styles.surfaceCard,
              { backgroundColor: colors.surface, borderColor: cardBorder },
              Platform.OS === 'web'
                ? ({
                    boxShadow: isDark
                      ? '0 8px 24px rgba(0, 0, 0, 0.3)'
                      : '0 8px 24px rgba(20, 33, 70, 0.05)',
                  } as unknown as ViewStyle)
                : styles.cardShadow,
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isId ? 'Ubah Kata Sandi' : 'Change Password'}
              onPress={() => router.push('/account/change-password')}
              style={({ pressed }) => [
                styles.actionRow,
                { backgroundColor: pressed ? colors.surfaceSubtle : 'transparent' },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <View style={styles.iconSlot}>
                <KeyRound size={20} color={iconColor} strokeWidth={1.85} />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {isId ? 'Ubah Kata Sandi' : 'Change Password'}
                </Text>
                <Text style={[styles.rowCaption, { color: colors.textSecondary }]}>
                  {isId
                    ? 'Perbarui kata sandi akun Anda kapan saja'
                    : 'Update your account password anytime'}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textTertiary} strokeWidth={1.9} />
            </Pressable>
          </View>

          {/* Active Sessions Unified List */}
          <View style={styles.block}>
            <View style={styles.blockHeader}>
              <Text style={[styles.blockLabel, { color: colors.textSecondary }]}>
                {isId ? 'Perangkat Aktif' : 'Active Devices'}
              </Text>
              {sessions.length > 0 ? (
                <Text style={[styles.blockCount, { color: colors.textTertiary }]}>
                  {sessions.length}
                </Text>
              ) : null}
            </View>

            {sessionsQuery.isLoading ? (
              <ListSkeleton count={2} />
            ) : sessionsQuery.isError ? (
              <ErrorState
                error={sessionsQuery.error}
                onRetry={() => void sessionsQuery.refetch()}
              />
            ) : (
              <View
                style={[
                  styles.surfaceCard,
                  { backgroundColor: colors.surface, borderColor: cardBorder },
                  Platform.OS === 'web'
                    ? ({
                        boxShadow: isDark
                          ? '0 8px 24px rgba(0, 0, 0, 0.3)'
                          : '0 8px 24px rgba(20, 33, 70, 0.05)',
                      } as unknown as ViewStyle)
                    : styles.cardShadow,
                ]}
              >
                {sessions.map((session, idx) => {
                  const isLast = idx === sessions.length - 1;
                  const isMobile = /mobile|ios|android/i.test(
                    session.deviceInfo ?? session.userAgent ?? '',
                  );
                  const isRevokingThis =
                    revokeMutation.isPending && revokeMutation.variables === session.id;

                  return (
                    <View key={session.id}>
                      <View style={styles.sessionRow}>
                        <View style={styles.deviceIconSlot}>
                          {isMobile ? (
                            <Smartphone size={20} color={iconColor} strokeWidth={1.85} />
                          ) : (
                            <Laptop size={20} color={iconColor} strokeWidth={1.85} />
                          )}
                        </View>

                        <View style={styles.sessionBody}>
                          <Text
                            style={[styles.deviceTitle, { color: colors.textPrimary }]}
                            numberOfLines={2}
                          >
                            {session.deviceInfo ||
                              (isId ? 'Perangkat Tidak Dikenal' : 'Unknown Device')}
                          </Text>

                          <View style={styles.metaRow}>
                            {session.isCurrent ? (
                              <View style={styles.currentIndicator}>
                                <View
                                  style={[styles.activeDot, { backgroundColor: colors.success }]}
                                />
                                <Text style={[styles.currentText, { color: colors.success }]}>
                                  {isId ? 'Perangkat ini' : 'This device'}
                                </Text>
                              </View>
                            ) : null}
                            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                              {isId ? 'Masuk ' : 'Signed in '}
                              {formatShortDateTime(session.createdAt)}
                            </Text>
                          </View>

                          {session.ip ? (
                            <Text
                              style={[styles.ipText, { color: colors.textTertiary }]}
                              numberOfLines={1}
                              ellipsizeMode="middle"
                            >
                              IP {session.ip}
                            </Text>
                          ) : null}
                        </View>

                        {!session.isCurrent ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={isId ? 'Cabut sesi perangkat' : 'Revoke session'}
                            disabled={isRevokingThis}
                            onPress={() => revokeMutation.mutate(session.id)}
                            style={({ pressed }) => [
                              styles.revokeChip,
                              {
                                backgroundColor: pressed ? colors.dangerBg : 'transparent',
                                borderColor: isDark
                                  ? 'rgba(248, 113, 113, 0.34)'
                                  : 'rgba(186, 37, 50, 0.24)',
                              },
                              Platform.OS === 'web'
                                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                : undefined,
                            ]}
                          >
                            {isRevokingThis ? (
                              <ActivityIndicator size="small" color={colors.danger} />
                            ) : (
                              <Text style={[styles.revokeText, { color: colors.danger }]}>
                                {isId ? 'Cabut' : 'Revoke'}
                              </Text>
                            )}
                          </Pressable>
                        ) : null}
                      </View>
                      {!isLast ? (
                        <View style={[styles.rowDivider, { backgroundColor: rowDividerColor }]} />
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Restrained Sign-Out All Row */}
          <View
            style={[
              styles.surfaceCard,
              {
                backgroundColor: colors.surface,
                borderColor: isDark ? 'rgba(248, 113, 113, 0.24)' : 'rgba(186, 37, 50, 0.14)',
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                isId ? 'Keluar dari Semua Perangkat' : 'Sign Out from All Devices'
              }
              onPress={() => setConfirmLogoutAll(true)}
              style={({ pressed }) => [
                styles.actionRow,
                { backgroundColor: pressed ? colors.dangerBg : 'transparent' },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <View style={styles.iconSlot}>
                <LogOut size={19} color={colors.danger} strokeWidth={2} />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={[styles.rowTitle, { color: colors.danger }]}>
                  {isId ? 'Keluar dari Semua Perangkat' : 'Sign Out from All Devices'}
                </Text>
                <Text style={[styles.rowCaption, { color: colors.textSecondary }]}>
                  {isId
                    ? 'Mencabut seluruh sesi aktif di ponsel dan browser web'
                    : 'Revokes all active sessions across mobile and web'}
                </Text>
              </View>
              <ChevronRight size={18} color={colors.danger} strokeWidth={1.9} />
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <BottomSheetModal
        visible={confirmLogoutAll}
        title={isId ? 'Keluar dari semua perangkat?' : 'Sign out from all devices?'}
        onClose={() => setConfirmLogoutAll(false)}
        footer={
          <View style={styles.footerRow}>
            <AppButton
              label={isId ? 'Batal' : 'Cancel'}
              variant="outline"
              onPress={() => setConfirmLogoutAll(false)}
              style={styles.half}
            />
            <AppButton
              label={isId ? 'Ya, Keluar Semua' : 'Sign Out All'}
              variant="danger"
              loading={logoutAllMutation.isPending}
              onPress={() => logoutAllMutation.mutate()}
              style={styles.half}
            />
          </View>
        }
      >
        <Text style={[TYPOGRAPHY.body, { color: colors.textSecondary }]}>
          {isId
            ? 'Semua sesi masuk di ponsel dan browser web akan dicabut. Anda perlu masuk kembali di setiap perangkat.'
            : 'All active sessions on mobile and web browsers will be revoked. You will need to sign in again.'}
        </Text>
      </BottomSheetModal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  pad: {
    padding: SPACING.base,
    maxWidth: LAYOUT.maxContentWidth,
    width: '100%',
    alignSelf: 'center',
  },
  scroll: {
    padding: SPACING.base,
    paddingBottom: SPACING.xxxl,
  },
  maxWrap: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    gap: 18,
  },
  surfaceCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardShadow: {
    shadowColor: '#142146',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
    minHeight: 64,
  },
  iconSlot: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15.5,
    lineHeight: 21,
    letterSpacing: -0.15,
  },
  rowCaption: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  block: {
    gap: 8,
  },
  blockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
  },
  blockLabel: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  blockCount: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  deviceIconSlot: {
    width: 24,
    paddingTop: 2,
    alignItems: 'center',
  },
  sessionBody: {
    flex: 1,
    gap: 4,
  },
  deviceTitle: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.15,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  currentIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  activeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  currentText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12.5,
    lineHeight: 17,
  },
  metaText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 12.5,
    lineHeight: 17,
  },
  ipText: {
    fontFamily: FONT_FAMILY.regular,
    fontSize: 11.5,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  revokeChip: {
    minHeight: 36,
    minWidth: 68,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  revokeText: {
    fontFamily: FONT_FAMILY.semibold,
    fontSize: 12.5,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 18,
  },
  footerRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  half: {
    flex: 1,
  },
});
