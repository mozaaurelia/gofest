import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Building,
  ChevronRight,
  LifeBuoy,
  QrCode,
  Repeat,
  Shield,
} from 'lucide-react-native';
import { creatorApi } from '@/api/endpoints';
import { useAppTheme } from '@/design/theme';
import { LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from '@/design/tokens';
import { AppButton } from '@/components/ui/AppButton';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function CreatorAccountTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const notifQuery = useQuery({
    queryKey: ['creator', 'notifications', 'badge'],
    queryFn: () => creatorApi.listNotifications({ page: 1, limit: 1 }),
  });

  const unread = notifQuery.data?.unread ?? 0;

  const rows = [
    {
      icon: <Building size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      label: 'Pengaturan Organisasi & Profil Publik',
      onPress: () => router.push('/creator/settings'),
    },
    {
      icon: <QrCode size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      label: 'Mode Scanner Check-in',
      onPress: () => router.push('/staff'),
    },
    {
      icon: <Bell size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      label: 'Notifikasi Workspace',
      badge: unread > 0 ? `${unread} baru` : undefined,
      onPress: () => router.push('/creator/notifications'),
    },
    {
      icon: <LifeBuoy size={19} color={colors.brandPrimary} strokeWidth={1.9} />,
      label: 'Tiket Bantuan Creator',
      onPress: () => router.push('/creator/support'),
    },
    {
      icon: <Shield size={19} color={colors.textSecondary} strokeWidth={1.9} />,
      label: 'Keamanan & Sesi Akun',
      onPress: () => router.push('/account/security'),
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
          <Text style={[TYPOGRAPHY.h1, { color: colors.textPrimary }]}>Akun Creator</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.maxWrap}>
          <View style={[styles.menuCard, { borderColor: colors.border }]}>
            {rows.map((row) => (
              <Pressable
                key={row.label}
                accessibilityRole="button"
                onPress={row.onPress}
                style={({ pressed }) => [
                  styles.menuRow,
                  {
                    backgroundColor: pressed ? colors.surfaceSubtle : colors.surface,
                    borderBottomColor: colors.border,
                  },
                ]}
              >
                {row.icon}
                <Text style={[TYPOGRAPHY.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
                  {row.label}
                </Text>
                {row.badge ? <StatusBadge label={row.badge} tone="brand" /> : null}
                <ChevronRight size={18} color={colors.textSecondary} strokeWidth={1.9} />
              </Pressable>
            ))}
          </View>

          <AppButton
            label="Kembali ke Mode Pembeli"
            variant="outline"
            icon={<Repeat size={17} color={colors.textPrimary} strokeWidth={1.9} />}
            onPress={() => router.replace('/(tabs)')}
            fullWidth
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  topBar: { borderBottomWidth: 1, paddingBottom: SPACING.md },
  topInner: {
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: SPACING.base,
  },
  scroll: { padding: SPACING.base, paddingBottom: SPACING.xxxl },
  maxWrap: { width: '100%', maxWidth: LAYOUT.maxContentWidth, alignSelf: 'center', gap: SPACING.lg },
  menuCard: { borderRadius: RADIUS.card, borderWidth: 1, overflow: 'hidden' },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    minHeight: 56,
    paddingHorizontal: SPACING.base,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
