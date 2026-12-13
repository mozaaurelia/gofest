import React from 'react';
import { Tabs } from 'expo-router';
import { useI18n } from '@/i18n';
import { useAppTheme } from '@/design/theme';
import { FloatingTabBar } from '@/components/ui/FloatingTabBar';

export default function CustomerTabsLayout() {
  const { t } = useI18n();
  const { reduceMotion } = useAppTheme();

  return (
    <Tabs
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? 'none' : 'shift',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabs.home,
          tabBarAccessibilityLabel: t.tabs.home,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: t.tabs.explore,
          tabBarAccessibilityLabel: t.tabs.explore,
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          title: t.tabs.tickets,
          tabBarAccessibilityLabel: t.tabs.tickets,
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: t.tabs.account,
          tabBarAccessibilityLabel: t.tabs.account,
        }}
      />
    </Tabs>
  );
}
