import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BarChart3, Calendar, User, Wallet } from 'lucide-react-native';
import { useAuth } from '@/auth/auth-context';
import { useAppTheme } from '@/design/theme';
import { useI18n } from '@/i18n';
import { FONT_FAMILY, SPACING } from '@/design/tokens';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { NoAccessState } from '@/components/ui/ScreenState';

export default function CreatorTabsLayout() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { t } = useI18n();
  const { hasCreatorAccess } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8);

  if (!hasCreatorAccess) {
    return (
      <View style={[styles.guardScreen, { backgroundColor: colors.background }]}>
        <ScreenHeader title="Creator Workspace" />
        <View style={styles.guardPad}>
          <NoAccessState
            title="Akses Creator Belum Aktif"
            description="Akun penyelenggara Anda harus berstatus Aktif dari server untuk membuka Creator Workspace."
            actionLabel="Cek Status Penyelenggara"
            onAction={() => router.replace('/creator/apply')}
          />
        </View>
      </View>
    );
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brandPrimary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 58 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: FONT_FAMILY.medium,
          fontSize: 12,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.creatorOverview,
          tabBarIcon: ({ color, focused }) => (
            <BarChart3 size={22} color={String(color)} strokeWidth={focused ? 2.2 : 1.85} />
          ),
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: t.tabs.creatorEvents,
          tabBarIcon: ({ color, focused }) => (
            <Calendar size={22} color={String(color)} strokeWidth={focused ? 2.2 : 1.85} />
          ),
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          title: t.tabs.creatorFinance,
          tabBarIcon: ({ color, focused }) => (
            <Wallet size={22} color={String(color)} strokeWidth={focused ? 2.2 : 1.85} />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t.tabs.account,
          tabBarIcon: ({ color, focused }) => (
            <User size={22} color={String(color)} strokeWidth={focused ? 2.2 : 1.85} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  guardScreen: { flex: 1 },
  guardPad: { padding: SPACING.base },
});
